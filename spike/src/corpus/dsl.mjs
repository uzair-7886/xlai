// Tiny DSL for describing synthetic calculator workbooks.
// Specs are turned into JSON (write-specs.mjs) and built by real Excel over COM
// (excel/build-workbooks.ps1), so the .xlsx files and their cached values are genuine Excel output.

export const F = {
  usd: '$#,##0',
  usd2: '$#,##0.00',
  pct: '0.00%',
  pct1: '0.0%',
  int: '#,##0',
  dec1: '#,##0.0',
  dec2: '#,##0.00',
  date: 'dd-mmm-yyyy',
};

export const st = {
  title: { b: true, sz: 16 },
  section: { b: true, fill: 'D9E1F2' },
  head: { b: true, fill: 'BDD7EE', border: true },
  out: { b: true },
};

/** Owner-style input box: yellow fill, unlocked, thin border. */
export const inp = (fmt, extra = {}) => ({ fill: 'FFF2CC', unlocked: true, border: true, ...(fmt ? { fmt } : {}), ...extra });
/** Plain result cell (optionally formatted). */
export const res = (fmt, extra = {}) => ({ ...(fmt ? { fmt } : {}), ...extra });
/** The headline answer: bold, bigger, green box. */
export const main = (fmt) => ({ b: true, sz: 14, fill: 'E2EFDA', border: true, ...(fmt ? { fmt } : {}) });

/** Excel 1900-system serial for an ISO date (no time part). */
export const serial = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000 + 25569;
};

export function colNum(letters) {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

export function colName(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function splitAddr(a) {
  const m = /^([A-Z]+)(\d+)$/.exec(a);
  if (!m) throw new Error(`Bad address ${a}`);
  return [colNum(m[1]), Number(m[2])];
}

/**
 * Lay out a 2D block of values starting at topLeft.
 * style: a style object, or (colIndex, rowIndex) => style.
 * null/undefined entries are skipped.
 */
export function table(topLeft, rows, style) {
  const [c0, r0] = splitAddr(topLeft);
  const out = {};
  rows.forEach((row, i) =>
    row.forEach((v, j) => {
      if (v === undefined || v === null) return;
      const s = typeof style === 'function' ? style(j, i) : style;
      out[colName(c0 + j) + (r0 + i)] = s ? [v, s] : v;
    }),
  );
  return out;
}

/** Sheet-qualify a list of addresses. */
export const q = (sheet, addrs) => addrs.map((a) => `${sheet}!${a}`);

/** Build case objects: every case sets every input ref (the product sets all inputs on each request). */
export const cases = (refs, rows) =>
  rows.map((row) => {
    if (row.length !== refs.length) throw new Error(`case has ${row.length} values for ${refs.length} inputs`);
    return Object.fromEntries(refs.map((r, i) => [r, row[i]]));
  });
