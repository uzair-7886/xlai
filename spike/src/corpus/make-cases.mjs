// Generates <name>.cases.json for workbooks that don't have one (i.e. real customer files dropped into
// fixtures/workbooks/private/). It picks likely input cells — constants that formulas read directly,
// preferring cells styled as inputs — and varies them to make 3 deterministic input cases.
// Excel then computes the truth for those cases (excel/compute-expected.ps1).
//
//   npm run corpus:cases            -> every workbook without a sidecar
//   npm run corpus:cases -- <name>  -> just that one (overwrites)
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { corpusDirs } from '../paths.mjs';
import { colNum } from '../lib/refs.mjs';

const MAX_INPUTS = 20;
const CASES = 3;
const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));

// Sheet-qualified or local cell/range reference, not followed by "(" (so LOG10( is not a cell).
// Groups: 1 quoted sheet, 2 plain sheet, 3 col, 4 row, 5 range-end col, 6 range-end row.
const REF = /(?<![\w.])(?:(?:'((?:[^']|'')+)'|([A-Za-z_][\w.]*))!)?\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?(?![\w(])/g;

function seeded(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const isDateFormat = (fmt) => !!fmt && /(^|[^"\\])[dmy]/i.test(fmt.replace(/"[^"]*"/g, '')) && !/0/.test(fmt);

function listOptions(wb, sheet, dv) {
  if (!dv || dv.type !== 'list' || !dv.formulae?.[0]) return null;
  const f = String(dv.formulae[0]);
  if (f.startsWith('"')) return f.slice(1, -1).split(',').map((s) => s.trim());
  const m = /^(?:'?([^'!]+)'?!)?\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)$/.exec(f.replace(/^=/, ''));
  if (!m) return null;
  const ws = m[1] ? wb.getWorksheet(m[1]) : sheet;
  if (!ws) return null;
  const out = [];
  for (let r = Number(m[3]); r <= Number(m[5]); r++)
    for (let c = colNum(m[2]); c <= colNum(m[4]); c++) {
      const v = ws.getCell(r, c).value;
      if (v !== null && v !== undefined && v !== '') out.push(v);
    }
  return out.length ? out : null;
}

function vary(cand, k, rnd) {
  const { value, options, dv, date } = cand;
  if (options) {
    const others = options.filter((o) => String(o) !== String(value));
    const pick = others.length ? others[(k - 1) % others.length] : value;
    // Literal lists like "10,20,30" come back as text; keep the cell's own type.
    return typeof value === 'number' && Number.isFinite(Number(pick)) ? Number(pick) : pick;
  }
  if (typeof value !== 'number') return value;
  if (dv && (dv.type === 'whole' || dv.type === 'decimal') && dv.formulae?.length >= 2) {
    const lo = Number(dv.formulae[0]);
    const hi = Number(dv.formulae[1]);
    if (Number.isFinite(lo) && Number.isFinite(hi)) {
      const x = lo + rnd() * (hi - lo);
      return dv.type === 'whole' ? Math.round(x) : Math.round(x * 100) / 100;
    }
  }
  if (date) return value + Math.round((rnd() - 0.5) * 120);
  const f = 0.5 + rnd(); // 0.5 .. 1.5
  if (value === 0) return k;
  if (Number.isInteger(value)) return Math.max(1, Math.round(value * f));
  if (value > 0 && value < 1) return Math.min(0.99, Math.round(value * f * 10000) / 10000);
  return Math.round(value * f * 100) / 100;
}

async function makeCases(xlsx, out, base) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(xlsx);

  // Which cells do formulas read directly?
  const referenced = new Map(); // "Sheet!A1" -> first formula location
  const names = new Map((wb.definedNames.model ?? []).map((n) => [n.name.toUpperCase(), n.ranges?.[0]]));
  wb.eachSheet((ws) => {
    ws.eachRow((row) =>
      row.eachCell((cell) => {
        if (cell.type !== ExcelJS.ValueType.Formula) return;
        const text = cell.formula.replace(/"(?:[^"]|"")*"/g, '""');
        for (const m of text.matchAll(REF)) {
          if (m[5]) continue; // a range: lookup tables are data, not inputs
          const sheet = m[1]?.replaceAll("''", "'") ?? m[2] ?? ws.name;
          const key = `${sheet}!${m[3]}${m[4]}`;
          if (!referenced.has(key)) referenced.set(key, `${ws.name}!${cell.address}`);
        }
        for (const token of text.match(/[A-Za-z_][\w.]*/g) ?? []) {
          const target = names.get(token.toUpperCase());
          if (target && !target.includes(':')) referenced.set(target.replaceAll('$', '').replaceAll("'", ''), `${ws.name}!${cell.address}`);
        }
      }),
    );
  });

  const candidates = [];
  for (const ref of referenced.keys()) {
    const k = ref.lastIndexOf('!');
    const ws = wb.getWorksheet(ref.slice(0, k));
    if (!ws) continue;
    const cell = ws.getCell(ref.slice(k + 1));
    const v = cell.value;
    const dv = cell.dataValidation;
    const options = listOptions(wb, ws, dv);
    const isNumber = typeof v === 'number' || v instanceof Date;
    const isChoice = typeof v === 'string' && options;
    if (!isNumber && !isChoice) continue;
    const fill = cell.fill?.fgColor?.argb;
    let score = 0;
    if (ws.sheetProtection?.sheet && cell.protection?.locked === false) score += 40;
    if (dv) score += 35;
    if (fill && fill !== 'FFFFFFFF') score += 25;
    if (ws.state !== 'visible') score -= 50;
    const value = v instanceof Date ? (v.getTime() - Date.UTC(1899, 11, 30)) / 86400000 : v;
    candidates.push({ ref, value, options, dv, date: v instanceof Date || isDateFormat(cell.numFmt), score });
  }
  candidates.sort((a, b) => b.score - a.score);
  const inputs = candidates.slice(0, MAX_INPUTS);
  const rnd = seeded(base);
  const cases = [];
  for (let k = 1; k <= CASES; k++) cases.push(Object.fromEntries(inputs.map((c) => [c.ref, vary(c, k, rnd)])));

  const sidecar = {
    id: base,
    title: base,
    vertical: 'real',
    source: 'auto',
    note: 'Generated by make-cases.mjs: constants read directly by formulas, ranked by input styling, varied ±50%.',
    inputs: inputs.map((c) => c.ref),
    cases,
  };
  writeFileSync(out, JSON.stringify(sidecar, null, 2) + '\n');
  return inputs.length;
}

let made = 0;
for (const dir of corpusDirs) {
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir).sort()) {
    if (!/\.xls[xm]$/i.test(name) || name.startsWith('~$')) continue;
    const base = name.replace(/\.xls[xm]$/i, '');
    const out = join(dir, `${base}.cases.json`);
    if (only.length ? !only.includes(base) : existsSync(out)) continue;
    const n = await makeCases(join(dir, name), out, base);
    console.log(`${base.padEnd(30)} ${n} input cell(s), ${CASES} cases -> ${out}`);
    made++;
  }
}
console.log(made ? `Wrote ${made} case file(s). Next: npm run corpus:expected` : 'Every workbook already has a .cases.json (pass a name to regenerate one).');
