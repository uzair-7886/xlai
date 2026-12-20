// Loads Excel's ground truth (<name>.expected.tsv, written by excel/compute-expected.ps1).
import { readFileSync } from 'node:fs';
import { parseRef } from './refs.mjs';

const unescape = (s) => s.replace(/\\(.)/g, (_, c) => ({ t: '\t', n: '\n', r: '\r', '\\': '\\' })[c] ?? c);

function parseValue(type, raw) {
  switch (type) {
    case 'n': return { t: 'n', v: Number(raw) };
    case 's': return { t: 's', v: unescape(raw) };
    case 'b': return { t: 'b', v: raw === '1' };
    case 'e': return { t: 'e', v: raw };
    default: return { t: 'z', v: '' };
  }
}

/** Returns { meta: {excel}, cases: Map<caseIndex, Array<{ref, sheet, row, col, kind, exp}>> } */
export function loadTruth(path) {
  const cases = new Map();
  const meta = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (!line) continue;
    if (line.startsWith('#')) {
      const m = /^# excel (.*)$/.exec(line);
      if (m) meta.excel = m[1];
      continue;
    }
    const [c, ref, kind, type, raw = ''] = line.split('\t');
    const ci = Number(c);
    if (!cases.has(ci)) cases.set(ci, []);
    cases.get(ci).push({ ref, ...parseRef(ref), kind, exp: parseValue(type, raw) });
  }
  return { meta, cases };
}
