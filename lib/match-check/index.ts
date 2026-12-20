import type { EngineModel, CellValue } from '@/lib/engine/types';
import type { Workbook } from '@/lib/workbook/read';
import type { MatchReport } from '@/lib/types';

// Relative 1e-9 with an absolute floor of 1e-7 (spike finding 5: abs 1e-9 flags $0.00 vs $0.00).
export const ABS_TOL = 1e-7;
export const REL_TOL = 1e-9;
const MAX_LISTED = 50;

export function show(v: CellValue): string {
  if (v === null) return '(empty)';
  if (typeof v === 'object') return v.error;
  if (typeof v === 'number') return String(Number(v.toPrecision(12)));
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return JSON.stringify(v);
}

export function sameValue(a: CellValue, b: CellValue): boolean {
  const na = a === null || a === '' ? '' : a;
  const nb = b === null || b === '' ? '' : b;
  if (typeof na === 'number' && typeof nb === 'number') return Math.abs(na - nb) <= Math.max(ABS_TOL, REL_TOL * Math.abs(na));
  if (typeof na === 'object' && typeof nb === 'object' && na && nb) return na.error === nb.error;
  return na === nb;
}

/** Recompute with the file's own values and compare every formula cell (and spilled cell) with what Excel saved. */
export function matchCheck(wb: Workbook, model: EngineModel): MatchReport {
  const r: MatchReport = { total: 0, matched: 0, noCachedValue: 0, mismatched: [], mismatchedTruncated: false, answersTotal: 0, answersMatched: 0 };
  for (const sh of wb.sheets) {
    for (const c of sh.cells.values()) {
      const ref = `${sh.name}!${c.address}`;
      if (!c.formula && !wb.arrayChildren.has(ref)) continue;
      if (c.formula && !c.hasCached) {
        r.noCachedValue++;
        continue;
      }
      r.total++;
      let ours: CellValue;
      try {
        ours = model.getValue(sh.name, c.address);
      } catch (e) {
        ours = { error: `#THROW ${(e as Error).message}` };
      }
      if (sameValue(c.value, ours)) r.matched++;
      else if (r.mismatched.length < MAX_LISTED) r.mismatched.push({ cell: ref, excel: show(c.value), ours: show(ours) });
      else r.mismatchedTruncated = true;
    }
  }
  return r;
}

/** Fill in the answers-only counts once the owner-approved outputs are known. */
export function scoreAnswers(report: MatchReport, wb: Workbook, model: EngineModel, outputCells: string[]): MatchReport {
  let total = 0;
  let matched = 0;
  for (const ref of outputCells) {
    const k = ref.lastIndexOf('!');
    const sheet = ref.slice(0, k);
    const addr = ref.slice(k + 1);
    const cell = wb.sheets.find((s) => s.name === sheet)?.cells.get(addr);
    if (!cell?.formula || !cell.hasCached) continue;
    total++;
    if (sameValue(cell.value, model.getValue(sheet, addr))) matched++;
  }
  return { ...report, answersTotal: total, answersMatched: matched };
}
