// Normalised cell values shared by Excel truth, ExcelJS cached values and every engine:
//   { t: 'n' | 's' | 'b' | 'e' | 'z', v }   (z = empty)

export const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);

export function dateToSerial(d) {
  return (d.getTime() - EXCEL_EPOCH_MS) / 86400000;
}

/** Normalise a raw JS value as returned by ExcelJS (cached result or constant). */
export function fromExcelJs(v) {
  if (v === null || v === undefined) return { t: 'z', v: '' };
  if (typeof v === 'number') return { t: 'n', v };
  if (typeof v === 'string') return { t: 's', v };
  if (typeof v === 'boolean') return { t: 'b', v };
  if (v instanceof Date) return { t: 'n', v: dateToSerial(v) };
  if (typeof v === 'object') {
    if ('error' in v) return { t: 'e', v: v.error };
    if (Array.isArray(v.richText)) return { t: 's', v: v.richText.map((r) => r.text).join('') };
    if ('result' in v) return fromExcelJs(v.result);
    if ('formula' in v || 'sharedFormula' in v) return { t: 'z', v: '' }; // formula without cached value
    if ('text' in v) return { t: 's', v: String(v.text) };
  }
  return { t: 's', v: String(v) };
}

const canon = (x) => (x.t === 'z' ? { t: 's', v: '' } : x);

/**
 * Numeric tolerance profiles.
 *  strict    = Match Check rule as written in docs/08 §5: |a-b| <= max(1e-9, 1e-9*|b|).
 *  practical = proposed rule: same relative 1e-9, but an absolute floor of 1e-7, so floating-point
 *              residue (e.g. a loan balance of 4e-9 vs 1e-10 after 360 subtractions, both $0.00) and
 *              iterative-solver noise (XIRR) are not reported as differences.
 */
export const TOLERANCES = {
  strict: { abs: 1e-9, rel: 1e-9 },
  practical: { abs: 1e-7, rel: 1e-9 },
};

/** Match Check equality. Text, booleans and errors compare exactly. */
export function same(expected, actual, tol = TOLERANCES.strict) {
  const a = canon(expected);
  const b = canon(actual);
  if (a.t === 'n' && b.t === 'n') return Math.abs(a.v - b.v) <= Math.max(tol.abs, tol.rel * Math.abs(a.v));
  return a.t === b.t && a.v === b.v;
}

/** Looser check, only used to label a mismatch as "precision" rather than "wrong value". */
export function near(expected, actual, rel = 1e-6) {
  return expected.t === 'n' && actual.t === 'n' && Math.abs(expected.v - actual.v) <= Math.max(rel, rel * Math.abs(expected.v));
}

export function show(x) {
  if (!x) return '∅';
  switch (x.t) {
    case 'n': return String(Number.isInteger(x.v) ? x.v : Number(x.v.toPrecision(12)));
    case 's': return JSON.stringify(x.v);
    case 'b': return x.v ? 'TRUE' : 'FALSE';
    case 'e': return x.v;
    default: return '(empty)';
  }
}
