// Normalise the JS calculator specs into flat JSON that excel/build-workbooks.ps1 can consume,
// and write a <id>.cases.json sidecar next to where each workbook will be built.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { paths } from '../paths.mjs';
import finance from './specs/finance.mjs';
import insurancePricing from './specs/insurance-pricing.mjs';
import operations from './specs/operations.mjs';

const specs = [...finance, ...insurancePricing, ...operations];

const kindOf = (v) => {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return 'n';
  if (typeof v === 'boolean') return 'b';
  if (typeof v === 'string') return v.startsWith('=') ? 'f' : 's';
  throw new Error(`Unsupported cell value ${JSON.stringify(v)}`);
};

function normaliseSheet(sheet) {
  const ops = Object.entries(sheet.cells ?? {}).map(([r, raw]) => {
    const [v, style] = Array.isArray(raw) ? raw : [raw, undefined];
    return { r, k: kindOf(v), v: v ?? null, st: style ?? null };
  });
  const fills = (sheet.fills ?? []).map(([r, f, style]) => ({ r, f, st: style ?? null }));
  const validations = Object.entries(sheet.validations ?? {}).map(([r, v]) => {
    if (v.list) return { r, type: 'list', formula1: v.list.join(','), prompt: v.prompt ?? null };
    if (v.source) return { r, type: 'list', formula1: v.source, prompt: v.prompt ?? null };
    if (v.whole) return { r, type: 'whole', min: v.whole[0], max: v.whole[1], prompt: v.prompt ?? null };
    if (v.decimal) return { r, type: 'decimal', min: v.decimal[0], max: v.decimal[1], prompt: v.prompt ?? null };
    throw new Error(`Unknown validation on ${sheet.name}!${r}`);
  });
  const notes = Object.entries(sheet.notes ?? {}).map(([r, text]) => ({ r, text }));
  return {
    name: sheet.name,
    hidden: !!sheet.hidden,
    protect: !!sheet.protect,
    widths: sheet.widths ?? {},
    merges: sheet.merges ?? [],
    ops,
    fills,
    validations,
    notes,
  };
}

const ids = new Set();
rmSync(paths.buildSpecs, { recursive: true, force: true });
mkdirSync(paths.buildSpecs, { recursive: true });
mkdirSync(paths.synthetic, { recursive: true });

for (const spec of specs) {
  if (ids.has(spec.id)) throw new Error(`Duplicate spec id ${spec.id}`);
  ids.add(spec.id);
  const sheetNames = new Set(spec.sheets.map((s) => s.name));
  const inputRefs = Object.keys(spec.cases[0] ?? {});
  for (const c of spec.cases) {
    const keys = Object.keys(c);
    if (keys.join('|') !== inputRefs.join('|')) throw new Error(`${spec.id}: every case must set the same inputs`);
  }
  for (const ref of [...inputRefs, ...(spec.outputs ?? []), spec.main].filter(Boolean)) {
    const sheet = ref.slice(0, ref.lastIndexOf('!'));
    if (!sheetNames.has(sheet)) throw new Error(`${spec.id}: ref ${ref} names unknown sheet`);
  }

  const build = {
    id: spec.id,
    file: `${spec.id}.xlsx`,
    sheets: spec.sheets.map(normaliseSheet),
    names: Object.entries(spec.names ?? {}).map(([name, ref]) => ({ name, ref: `=${ref}` })),
  };
  writeFileSync(join(paths.buildSpecs, `${spec.id}.json`), JSON.stringify(build, null, 1));

  const sidecar = {
    id: spec.id,
    title: spec.title,
    vertical: spec.vertical,
    source: 'spec',
    inputs: inputRefs,
    cases: spec.cases,
    // Expected detection result, for the week-3 detection tests (not used by the engine spike).
    detection: { inputs: inputRefs, outputs: spec.outputs ?? [], main: spec.main ?? null },
  };
  writeFileSync(join(paths.synthetic, `${spec.id}.cases.json`), JSON.stringify(sidecar, null, 2) + '\n');
}

console.log(`Wrote ${specs.length} specs to ${paths.buildSpecs} and case sidecars to ${paths.synthetic}`);
