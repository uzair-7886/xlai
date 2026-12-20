// Renders spike-results.json as spike-report.md.
import { writeFileSync } from 'node:fs';

const G0_FILE_PCT = 99; // a file passes when >= 99% of its formula-cell checks match Excel
const G0_CORPUS_PCT = 85; // the engine passes G0 when >= 85% of files pass

const median = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const ms = (v) => (v === null || v === undefined ? '—' : v < 10 ? `${v.toFixed(2)} ms` : `${Math.round(v)} ms`);
const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(2)}%` : '—');
const esc = (s) => String(s).replaceAll('|', '\\|').replaceAll('\n', ' ');
const clip = (s, n = 90) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function engineSummary(eng, files) {
  const runs = files.filter((f) => f.status === 'ok').map((f) => ({ f, r: f.engines[eng.id] })).filter((x) => x.r);
  const passed = runs.filter((x) => !x.r.error && x.r.pct >= G0_FILE_PCT);
  const passedP = runs.filter((x) => !x.r.error && x.r.pctPractical >= G0_FILE_PCT);
  const total = runs.reduce((a, x) => a + x.r.total, 0);
  const matched = runs.reduce((a, x) => a + x.r.matched, 0);
  const matchedP = runs.reduce((a, x) => a + x.r.matchedPractical, 0);
  const aTotal = runs.reduce((a, x) => a + x.r.answersTotal, 0);
  const aMatched = runs.reduce((a, x) => a + x.r.answersMatched, 0);
  const aMatchedP = runs.reduce((a, x) => a + x.r.answersMatchedPractical, 0);
  const perfect = runs.filter((x) => !x.r.error && x.r.matched === x.r.total);
  const perfectP = runs.filter((x) => !x.r.error && x.r.matchedPractical === x.r.total);
  const caseMs = runs.flatMap((x) => x.r.caseMs);
  const unsupported = new Set(runs.flatMap((x) => x.r.unsupported));
  const causes = {};
  for (const x of runs) for (const [k, v] of Object.entries(x.r.causes ?? {})) causes[k] = (causes[k] ?? 0) + v;
  const share = (n) => (runs.length ? (100 * n) / runs.length : 0);
  return {
    runs, passed, passedP, perfect, perfectP, total, matched, matchedP, aTotal, aMatched, aMatchedP, causes,
    filePassPct: share(passed.length),
    filePassPctP: share(passedP.length),
    g0: runs.length > 0 && share(passed.length) >= G0_CORPUS_PCT,
    g0P: runs.length > 0 && share(passedP.length) >= G0_CORPUS_PCT,
    loadMed: median(runs.map((x) => x.r.loadMs).filter((v) => v !== null)),
    evalMed: median(runs.map((x) => x.r.evalMs).filter((v) => v !== null)),
    caseMed: median(caseMs),
    caseMax: caseMs.length ? Math.max(...caseMs) : null,
    errors: runs.filter((x) => x.r.error),
    unsupported: [...unsupported].sort(),
  };
}

export function writeReport(data, path) {
  const files = data.files;
  const ok = files.filter((f) => f.status === 'ok');
  const engines = data.engines.filter((e) => e.available.ok);
  const skipped = data.engines.filter((e) => !e.available.ok);
  const sum = Object.fromEntries(engines.map((e) => [e.id, engineSummary(e, files)]));
  const checks = ok.reduce((a, f) => a + f.checks, 0);
  const origins = ok.reduce((a, f) => ((a[f.origin] = (a[f.origin] ?? 0) + 1), a), {});
  const excel = ok.find((f) => f.excel)?.excel ?? 'unknown';
  const L = [];
  const p = (...lines) => L.push(...lines);

  p(
    '# Engine spike report: gate G0',
    '',
    `Generated ${data.generatedAt.slice(0, 16).replace('T', ' ')} UTC by \`npm run spike\` (see [README](README.md)). Plan: [docs/04 §2](../docs/04-open-source.md), [docs/09 week 0](../docs/09-build-plan.md).`,
    '',
    `**Corpus:** ${ok.length} workbooks (${Object.entries(origins).map(([k, v]) => `${v} ${k}`).join(', ')}), ` +
      `${ok.reduce((a, f) => a + f.formulaCells, 0).toLocaleString('en-US')} formula cells, ${ok.reduce((a, f) => a + f.cases, 0)} input cases. ` +
      `${checks.toLocaleString('en-US')} cell checks per engine.`,
    `**Ground truth:** values computed by Microsoft Excel ${excel} (Office Professional Plus 2021) over COM, for the file as saved and after each input case.`,
    `**Machine:** ${data.machine.cpu}, ${data.machine.os}, Node ${data.machine.node}.`,
    '',
    '## Verdict',
    '',
    `G0 rule: an engine passes when **≥ ${G0_CORPUS_PCT}% of files** have **≥ ${G0_FILE_PCT}% of formula-cell checks** matching Excel. Text, true/false and errors must match exactly. Numbers are scored two ways:`,
    '',
    '- **strict**: the Match Check rule as written in docs/08 §5, `|a−b| ≤ max(1e-9, 1e-9·|b|)`.',
    '- **practical**: the same relative 1e-9 with an absolute floor of 1e-7, so floating-point leftovers (a loan balance of 4e-9 vs 1e-10, both $0.00) and iterative-solver noise (XIRR) don\'t count as differences.',
    '',
    'Each cell below reads strict / practical.',
    '',
    '| Engine | Version | Licence | Files ≥ 99% | Files 100% | Cell checks matched | Answer cells matched | G0 |',
    '|---|---|---|---|---|---|---|---|',
  );
  const mark = (b) => (b ? '✅ pass' : '❌ fail');
  for (const e of engines) {
    const s = sum[e.id];
    p(
      `| **${e.name}** | ${e.version} | ${e.license} | ${s.passed.length} / ${s.passedP.length} of ${s.runs.length} | ${s.perfect.length} / ${s.perfectP.length} | ` +
        `${pct(s.matched, s.total)} / ${pct(s.matchedP, s.total)} | ${pct(s.aMatched, s.aTotal)} / ${pct(s.aMatchedP, s.aTotal)} | ${mark(s.g0)} / ${mark(s.g0P)} |`,
    );
  }
  for (const e of skipped) p(`| ${e.name} | — | ${e.license} | not run | — | — | — | ${esc(e.available.reason)} |`);
  p(
    '',
    '> **Caveat:** this corpus is self-built (written as code in `spike/src/corpus/specs/`, built and calculated by real Excel). It covers the formula styles the target customers use, but it is not their files. ' +
      'G0 is only formally met once the same run passes on the 25 real calculators collected in week 0. Drop them into `fixtures/workbooks/private/` and re-run (see the README).',
    '',
  );

  p('## Speed', '', '| Engine | Load (median) | First full evaluation (median) | Calculate request (median / max) |', '|---|---|---|---|');
  for (const e of engines) {
    const s = sum[e.id];
    const loadNote = e.readsXlsx ? '' : ' (incl. ExcelJS parse)';
    const evalNote = e.evaluatesOnLoad ? ' (done during load)' : '';
    p(`| ${e.name} | ${ms(s.loadMed)}${loadNote} | ${ms(s.evalMed)}${evalNote} | ${ms(s.caseMed)} / ${ms(s.caseMax)} |`);
  }
  const ic = ok.map((f) => f.engines.ironcalc).filter((r) => r && r.serializedBytes);
  if (ic.length) {
    const maxBytes = Math.max(...ic.map((r) => r.serializedBytes));
    p('', `"Calculate request" = set every input, recalculate, read the answers (what \`POST /api/c/:slug/calculate\` does). IronCalc's serialized model (for the per-version model cache) is at most ${(maxBytes / 1024).toFixed(1)} KB here and deserializes in a median ${ms(median(ic.map((r) => r.deserializeMs)))}, so a cold calculator start costs about a millisecond on top of fetching the bytes. Target from docs/05 §5: < 300 ms warm, < 2 s cold.`);
  }
  p('');

  p(
    '## Per-file results',
    '',
    `Percent of formula-cell checks matching Excel (saved file + every input case), strict rule; the practical score is in brackets where it differs. ✅ = 100%, ⚠ = ≥ ${G0_FILE_PCT}%, ❌ = below.`,
    '',
  );
  p(`| Workbook | Area | Formula cells | Cases | ${engines.map((e) => e.name).join(' | ')} |`, `|---|---|---|---|${engines.map(() => '---|').join('')}`);
  const symbol = (v, all) => {
    if (all) return '✅';
    return v >= G0_FILE_PCT ? '⚠' : '❌';
  };
  for (const f of ok) {
    const cols = engines.map((e) => {
      const r = f.engines[e.id];
      if (!r) return '—';
      if (r.error) return `❌ error: ${esc(clip(r.error, 50))}`;
      const strict = `${symbol(r.pct, r.matched === r.total)} ${r.pct.toFixed(2)}%`;
      if (r.matchedPractical === r.matched) return strict;
      return `${strict} (${symbol(r.pctPractical, r.matchedPractical === r.total)} ${r.pctPractical.toFixed(2)}%)`;
    });
    p(`| ${f.file} | ${f.vertical} | ${f.formulaCells.toLocaleString('en-US')} | ${f.cases} | ${cols.join(' | ')} |`);
  }
  for (const f of files.filter((x) => x.status !== 'ok')) p(`| ${f.file} | — | — | — | ${engines.map(() => esc(f.status)).join(' | ')} |`);
  p('');

  p('## Why cells differ', '');
  for (const e of engines) {
    const s = sum[e.id];
    p(`### ${e.name}`, '');
    if (!s.total || s.matched === s.total) {
      p('Every checked cell matched Excel.', '');
      continue;
    }
    p(`${(s.total - s.matched).toLocaleString('en-US')} of ${s.total.toLocaleString('en-US')} checks differ.`, '', '| Cause | Checks |', '|---|---|');
    for (const [k, v] of Object.entries(s.causes).sort((a, b) => b[1] - a[1])) p(`| ${esc(k)} | ${v.toLocaleString('en-US')} |`);
    if (s.unsupported.length) p('', `Functions used by the corpus that ${e.name} does not recognise: **${s.unsupported.join(', ')}**.`);
    const repaired = s.runs.flatMap((x) => (x.r.repaired ?? []).map((ref) => `${x.f.file}: ${ref}`));
    if (repaired.length) p('', `Formulas re-entered by the @-fix (${repaired.length}): ${repaired.join('; ')}.`);
    p(
      '',
      '<details><summary>Differing cells (one row per cell; spilled cells after formula cells; up to 8 per file)</summary>',
      '',
      '| Workbook | Cell | Cases | Formula | Excel (first case) | Engine | Cause |',
      '|---|---|---|---|---|---|---|',
    );
    for (const x of s.runs) {
      const rows = [...(x.r.mismatches ?? [])].sort((a, b) => Number(a.spill) - Number(b.spill)).slice(0, 8);
      for (const m of rows) {
        p(`| ${x.f.file} | ${esc(m.ref)}${m.spill ? ' (spill)' : ''} | ${m.cases.join(',')} | \`${esc(clip(m.formula, 70))}\` | ${esc(m.excel)} | ${esc(m.engine)} | ${esc(m.cause)} |`);
      }
    }
    p('', '</details>', '');
  }

  p(
    '## Match Check blind spots',
    '',
    'Match Check (docs/08 §5) only recalculates the file with the values it was saved with. These are files where that check comes back all green (practical tolerance), yet other inputs give answers that differ from Excel. The owner would see "✔ all results match" and publish a calculator that is wrong for some visitors:',
    '',
  );
  let blind = 0;
  for (const e of engines) {
    const hidden = ok.filter((f) => f.matchCheckOnly?.[e.id]?.hidden);
    blind += hidden.length;
    if (hidden.length) p(`- **${e.name}:** ${hidden.map((f) => `${f.file} (${f.engines[e.id].pctPractical.toFixed(1)}% of all checks)`).join(', ')}`);
  }
  if (!blind) p('None in this corpus.');
  p('');

  p('## Function coverage probe', '', 'Whether each engine *recognises* a function name (a `=NAME()` probe). This is wider than the corpus and says nothing about correctness. The corpus results above do.', '');
  const support = data.probe.support;
  p(`| Group | ${engines.map((e) => e.name).join(' | ')} |`, `|---|${engines.map(() => '---|').join('')}`);
  for (const [group, list] of Object.entries(data.probe.groups)) {
    const fns = list.split(' ');
    p(`| ${group} (${fns.length}) | ${engines.map((e) => {
      const miss = fns.filter((fn) => support[e.id]?.[fn] === false);
      return miss.length ? `${fns.length - miss.length}/${fns.length}; missing: ${miss.join(', ')}` : `${fns.length}/${fns.length}`;
    }).join(' | ')} |`);
  }
  p('');

  const rTotal = ok.reduce((a, f) => a + f.reader.total, 0);
  const rOk = ok.reduce((a, f) => a + f.reader.matched, 0);
  p('## ExcelJS cached-value reader', '', `Match Check compares the engine with the values Excel saved in the file, read by ExcelJS. ExcelJS read **${rOk.toLocaleString('en-US')} of ${rTotal.toLocaleString('en-US')}** saved formula values exactly as Excel reports them${rOk === rTotal ? ', so it is fit for Match Check' : ''}.`);
  const bad = ok.flatMap((f) => f.reader.mismatches.map((m) => ({ file: f.file, ...m })));
  if (bad.length) {
    p('', '| Workbook | Cell | Excel | ExcelJS |', '|---|---|---|---|');
    for (const m of bad.slice(0, 20)) p(`| ${m.file} | ${esc(m.ref)} | ${esc(m.excel)} | ${esc(m.exceljs)} |`);
  }
  p('');

  p(
    '## Method',
    '',
    '1. Each calculator is written as a spec (`spike/src/corpus/specs/*.mjs`): labels, owner-style input boxes, formulas, dropdown lists, names, protected and hidden sheets, plus 3 input cases.',
    '2. `excel/build-workbooks.ps1` has real Excel build every file, so the .xlsx carries Excel\'s own XML, shared formulas, dynamic-array metadata and cached values.',
    '3. `excel/compute-expected.ps1` makes Excel recalculate the saved file and each input case and records every formula cell (plus spilled cells) to `<name>.expected.tsv`.',
    '4. `src/run.mjs` loads each file into each engine, compares every recorded cell, applies the same input cases as a "calculate request", and times each step.',
    '',
    'Excel here is Office 2021: functions added later (TAKE, LAMBDA, VSTACK, REGEX…) cannot be in the synthetic corpus, but the coverage probe lists them.',
    '',
  );

  writeFileSync(path, L.join('\n'));
}
