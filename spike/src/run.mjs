// Engine spike (gate G0): score each formula engine against Excel's own answers.
//   npm run spike                 -> all workbooks with truth files
//   npm run spike -- <name> ...   -> only those workbooks
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';
import { paths, corpusDirs } from './paths.mjs';
import { loadTruth } from './lib/truth.mjs';
import { readWorkbook } from './lib/workbook.mjs';
import { same, near, show, TOLERANCES } from './lib/values.mjs';
import { PROBE_FUNCTIONS, PROBE_GROUPS, functionsIn, isOperator } from './lib/functions.mjs';
import { parseRef } from './lib/refs.mjs';
import { writeReport } from './report.mjs';
import ironcalc, { ironcalcPatched } from './engines/ironcalc.mjs';
import hyperformula from './engines/hyperformula.mjs';
import excelize from './engines/excelize.mjs';

const ENGINES = [ironcalc, ironcalcPatched, hyperformula, excelize];
const MAX_MISMATCH_CELLS = 60; // distinct cells kept per file/engine for the report
const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));

function discover() {
  const files = [];
  for (const dir of corpusDirs) {
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).sort()) {
      if (!/\.xls[xm]$/i.test(name) || name.startsWith('~$')) continue;
      const base = name.replace(/\.xls[xm]$/i, '');
      if (only.length && !only.includes(base)) continue;
      files.push({
        base,
        origin: dir === paths.private ? 'private' : 'synthetic',
        xlsx: join(dir, name),
        cases: join(dir, `${base}.cases.json`),
        expected: join(dir, `${base}.expected.tsv`),
      });
    }
  }
  return files;
}

const timed = (fn) => {
  const t0 = performance.now();
  const r = fn();
  return [r, performance.now() - t0];
};

function formulaFor(wbx, ref) {
  return wbx.formulas.get(ref) ?? wbx.formulas.get(wbx.spillAnchor.get(ref)) ?? '';
}

function classify({ exp, got, formula, unsupported, fileUnsupported }) {
  const fns = [...functionsIn(formula)];
  const direct = fns.filter((fn) => unsupported.has(fn));
  if (direct.length) return `unsupported: ${direct.join(', ')}`;
  const ops = fns.filter(isOperator);
  if (ops.length) return `operator: ${ops.join(', ')}`;
  if (got.t === 'e' && got.v === '#N/IMPL!') return 'engine: not implemented (#N/IMPL!)';
  if (near(exp, got)) return 'precision';
  // An unknown function surfaces as #NAME? and propagates to every cell that depends on it.
  if (fileUnsupported.length && got.t === 'e' && got.v === '#NAME?') return 'downstream of unsupported function';
  return 'wrong value';
}

function runEngine(eng, file, wbx, truth, sidecar, answerRefs, support) {
  const unsupported = new Set([...wbx.functions].filter((fn) => support.get(fn) === false));
  const r = {
    unsupported: [...unsupported].sort(),
    loadMs: null, evalMs: null, caseMs: [],
    total: 0, matched: 0, matchedPractical: 0, answersTotal: 0, answersMatched: 0, answersMatchedPractical: 0,
    mismatchCount: 0, causes: {}, mismatches: [], byCase: [],
  };

  let h;
  try {
    [h, r.loadMs] = timed(() => eng.load(file.xlsx, { workbook: wbx }));
    if (!eng.readsXlsx) r.loadMs += wbx.parseMs; // HyperFormula needs ExcelJS to parse first
    if (h.repaired) r.repaired = h.repaired;
    [, r.evalMs] = timed(() => eng.evaluate(h));
  } catch (e) {
    r.error = e.message.split('\n')[0];
    return r;
  }

  const compareCase = (ci) => {
    let total = 0;
    let matched = 0;
    let matchedPractical = 0;
    for (const c of truth.cases.get(ci) ?? []) {
      let got;
      try {
        got = eng.get(h, c.sheet, c.row, c.col);
      } catch (e) {
        got = { t: 'e', v: `#THROW ${e.message}` };
      }
      const ok = same(c.exp, got, TOLERANCES.strict);
      const okPractical = same(c.exp, got, TOLERANCES.practical);
      total++;
      if (ok) matched++;
      if (okPractical) {
        r.matchedPractical++;
        matchedPractical++;
      }
      if (answerRefs.has(c.ref)) {
        r.answersTotal++;
        if (ok) r.answersMatched++;
        if (okPractical) r.answersMatchedPractical++;
      }
      if (!ok) {
        const formula = formulaFor(wbx, c.ref);
        const cause = classify({ exp: c.exp, got, formula, unsupported, fileUnsupported: r.unsupported });
        r.mismatchCount++;
        r.causes[cause] = (r.causes[cause] ?? 0) + 1;
        const seen = r.mismatches.find((m) => m.ref === c.ref);
        if (seen) seen.cases.push(ci);
        else if (r.mismatches.length < MAX_MISMATCH_CELLS) {
          r.mismatches.push({ ref: c.ref, cases: [ci], spill: c.kind === 's', formula, excel: show(c.exp), engine: show(got), cause });
        }
      }
    }
    r.total += total;
    r.matched += matched;
    r.byCase.push({ case: ci, total, matched, matchedPractical });
  };

  compareCase(0);
  for (let ci = 1; ci < truth.cases.size; ci++) {
    const inputs = sidecar.cases[ci - 1];
    try {
      // A "calculate request": set every input, recalculate, read the answers.
      const [, ms] = timed(() => {
        for (const [ref, val] of Object.entries(inputs)) {
          const p = parseRef(ref);
          eng.set(h, p.sheet, p.row, p.col, val);
        }
        eng.evaluate(h);
        for (const ref of answerRefs) {
          const p = parseRef(ref);
          eng.get(h, p.sheet, p.row, p.col);
        }
      });
      r.caseMs.push(ms);
    } catch (e) {
      r.error = `case ${ci}: ${e.message.split('\n')[0]}`;
      return r;
    }
    compareCase(ci);
  }

  if (eng.serialize) {
    const [bytes, serializeMs] = timed(() => eng.serialize(h));
    const [, deserializeMs] = timed(() => eng.deserialize(bytes));
    Object.assign(r, { serializedBytes: bytes.length, serializeMs, deserializeMs });
  }
  r.pct = r.total ? (100 * r.matched) / r.total : 0;
  r.pctPractical = r.total ? (100 * r.matchedPractical) / r.total : 0;
  r.answersPct = r.answersTotal ? (100 * r.answersMatched) / r.answersTotal : null;
  return r;
}

async function main() {
  const files = discover();
  if (!files.length) throw new Error('No workbooks found. Run the corpus steps first (see README).');

  const engines = ENGINES.map((e) => ({ ...e, avail: e.available() }));
  const active = engines.filter((e) => e.avail.ok);

  // Read every workbook once (ExcelJS), collect the function inventory.
  const loaded = [];
  for (const f of files) {
    if (!existsSync(f.expected) || !existsSync(f.cases)) {
      loaded.push({ f, missing: !existsSync(f.cases) ? 'cases.json' : 'expected.tsv' });
      continue;
    }
    loaded.push({ f, wbx: await readWorkbook(f.xlsx) });
  }
  const corpusFunctions = new Set(loaded.flatMap((l) => (l.wbx ? [...l.wbx.functions] : [])));
  const probeList = [...new Set([...PROBE_FUNCTIONS, ...corpusFunctions])].filter((fn) => !isOperator(fn)).sort();

  const support = {};
  const probeCache = new Map(); // variants of one engine share a probe
  for (const eng of active) {
    if (!probeCache.has(eng.probe)) probeCache.set(eng.probe, new Map(probeList.map((fn) => [fn, eng.probe(fn)])));
    support[eng.id] = probeCache.get(eng.probe);
  }

  const results = [];
  for (const { f, wbx, missing } of loaded) {
    if (missing) {
      results.push({ file: f.base, origin: f.origin, status: `missing ${missing}` });
      console.log(`${f.base.padEnd(30)} skipped (missing ${missing})`);
      continue;
    }
    const sidecar = JSON.parse(readFileSync(f.cases, 'utf8'));
    const truth = loadTruth(f.expected);
    const base = truth.cases.get(0) ?? [];
    const answerRefs = new Set(sidecar.detection?.outputs ?? []);

    let readerOk = 0;
    const readerBad = [];
    for (const c of base) {
      const got = wbx.cached.get(c.ref) ?? { t: 'z', v: '' };
      if (same(c.exp, got)) readerOk++;
      else if (readerBad.length < 10) readerBad.push({ ref: c.ref, excel: show(c.exp), exceljs: show(got) });
    }

    const out = {
      file: f.base,
      origin: f.origin,
      title: sidecar.title ?? f.base,
      vertical: sidecar.vertical ?? '—',
      status: 'ok',
      excel: truth.meta.excel,
      formulaCells: base.length,
      cases: truth.cases.size - 1,
      checks: [...truth.cases.values()].reduce((a, rows) => a + rows.length, 0),
      // Would Match Check (saved values only) alone have caught every problem? Filled in below.
      matchCheckOnly: {},
      functions: [...wbx.functions].sort(),
      parseMs: wbx.parseMs,
      reader: { total: base.length, matched: readerOk, mismatches: readerBad },
      engines: {},
    };
    for (const eng of active) {
      const r = runEngine(eng, f, wbx, truth, sidecar, answerRefs, support[eng.id]);
      out.engines[eng.id] = r;
      const saved = r.byCase.find((c) => c.case === 0);
      const savedClean = saved && saved.matchedPractical === saved.total; // judged with the practical tolerance
      // "Hidden" = the saved-values Match Check is all green, yet other inputs give wrong answers.
      out.matchCheckOnly[eng.id] = { savedClean: !!savedClean, hidden: !!savedClean && r.matchedPractical < r.total };
    }
    results.push(out);

    const line = active.map((e) => {
      const r = out.engines[e.id];
      return `${e.name} ${r.error ? 'ERROR' : r.pct.toFixed(2) + '%'}`;
    });
    console.log(`${f.base.padEnd(30)} ${String(out.formulaCells).padStart(5)} cells x ${out.cases + 1}  ${line.join('   ')}`);
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    machine: { node: process.version, os: `${os.type()} ${os.release()}`, cpu: os.cpus()[0]?.model ?? '?' },
    engines: engines.map(({ id, name, version, license, readsXlsx, evaluatesOnLoad, avail }) => ({ id, name, version, license, readsXlsx, evaluatesOnLoad, available: avail })),
    probe: {
      groups: PROBE_GROUPS,
      corpusFunctions: [...corpusFunctions].sort(),
      support: Object.fromEntries(Object.entries(support).map(([id, m]) => [id, Object.fromEntries(m)])),
    },
    files: results,
  };
  mkdirSync(paths.results, { recursive: true });
  const jsonPath = join(paths.results, 'spike-results.json');
  writeFileSync(jsonPath, JSON.stringify(payload, null, 2));
  writeReport(payload, paths.report);
  console.log(`\nResults: ${jsonPath}\nReport:  ${paths.report}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
