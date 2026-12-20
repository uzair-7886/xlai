export function colNum(letters) {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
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

/** "Sheet Name!B12" -> { sheet, address, row: 12, col: 2 } (1-based). */
export function parseRef(ref) {
  const k = ref.lastIndexOf('!');
  const sheet = ref.slice(0, k);
  const address = ref.slice(k + 1).replaceAll('$', '');
  const m = /^([A-Z]+)(\d+)$/i.exec(address);
  if (!m) throw new Error(`Bad cell ref ${ref}`);
  return { sheet, address, row: Number(m[2]), col: colNum(m[1]) };
}

/** Expand "A1:C3" into [{row, col}]. */
export function expandRange(range) {
  const [a, b = a] = range.replaceAll('$', '').split(':');
  const p = (x) => {
    const m = /^([A-Z]+)(\d+)$/i.exec(x);
    return { row: Number(m[2]), col: colNum(m[1]) };
  };
  const s = p(a);
  const e = p(b);
  const out = [];
  for (let r = Math.min(s.row, e.row); r <= Math.max(s.row, e.row); r++)
    for (let c = Math.min(s.col, e.col); c <= Math.max(s.col, e.col); c++) out.push({ row: r, col: c });
  return out;
}
