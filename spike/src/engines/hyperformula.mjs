// HyperFormula (TypeScript, GPLv3 or commercial). Has no .xlsx reader, so it is fed from ExcelJS,
// which is exactly how the product would have to use it. 'gpl-v3' key = evaluation only.
import { HyperFormula, DetailedCellError } from 'hyperformula';
import { expandRange } from '../lib/refs.mjs';
import { dateToSerial } from '../lib/values.mjs';

// Options from HyperFormula's "compatibility with Microsoft Excel" guide.
const CONFIG = {
  licenseKey: 'gpl-v3',
  // Excel's 1900 date system: serial 1 = 1900-01-01 and the fictional 1900-02-29 exists.
  // (nullDate 1899-12-30 together with leapYear1900 shifts every date after Feb 1900 by a day.)
  leapYear1900: true,
  nullDate: { year: 1899, month: 12, day: 31 },
  evaluateNullToZero: true,
  useArrayArithmetic: true,
  caseSensitive: false,
  accentSensitive: false,
  useWildcards: true,
  useRegularExpressions: false,
  matchWholeCell: true,
  functionArgSeparator: ',',
  localeLang: 'en-US',
  currencySymbol: ['$', 'USD'],
  dateFormats: ['MM/DD/YYYY', 'MM/DD/YY', 'YYYY-MM-DD'],
  ignoreWhiteSpace: 'any',
};

/** Excel file syntax -> HyperFormula syntax. */
export function translateFormula(f) {
  const body = f
    .replaceAll('_xlfn.SINGLE(', '(') // '@' implicit intersection: harmless for single-cell results
    .replaceAll('_xlfn._xlws.', '')
    .replaceAll('_xlfn.', '')
    .replaceAll('_xlws.', '')
    .replaceAll('_xlpm.', '');
  // HyperFormula has no boolean literals: bare TRUE/FALSE parse as undefined names (#NAME?).
  // Rewrite them as TRUE()/FALSE() outside string literals.
  const parts = body.split(/("(?:[^"]|"")*")/);
  return '=' + parts.map((p, i) => (i % 2 ? p : p.replace(/(?<![A-Za-z0-9_.!$'])(TRUE|FALSE)(?![A-Za-z0-9_.(!])/gi, '$1()'))).join('');
}

function constantFor(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  if (v instanceof Date) return dateToSerial(v);
  if (typeof v === 'string') return `'${v}`; // force text, never re-parse
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return `'${v.richText.map((r) => r.text).join('')}`;
    if ('error' in v) return v.error;
    if ('text' in v) return `'${v.text}`;
  }
  return `'${String(v)}`;
}

let probeHf;

export default {
  id: 'hyperformula',
  name: 'HyperFormula',
  version: HyperFormula.version,
  license: 'GPL-3.0 or commercial',
  readsXlsx: false,
  evaluatesOnLoad: true,

  available() {
    return { ok: true };
  },

  /** ctx.workbook is the ExcelJS read of the same file (lib/workbook.mjs). */
  load(_file, ctx) {
    const sheets = {};
    for (const sh of ctx.workbook.sheets) {
      const grid = [];
      const put = (r, c, val) => {
        while (grid.length < r) grid.push([]);
        const row = grid[r - 1];
        while (row.length < c) row.push(null);
        row[c - 1] = val;
      };
      const spillChildren = new Set();
      for (const cell of sh.cells) {
        if (cell.arrayRef) for (const p of expandRange(cell.arrayRef)) if (p.row !== cell.row || p.col !== cell.col) spillChildren.add(`${p.row},${p.col}`);
      }
      for (const cell of sh.cells) {
        if (spillChildren.has(`${cell.row},${cell.col}`)) continue; // the anchor formula re-spills here
        put(cell.row, cell.col, cell.formula !== undefined ? translateFormula(cell.formula) : constantFor(cell.value));
      }
      sheets[sh.name] = grid;
    }
    const named = ctx.workbook.names.map((n) => ({ name: n.name, expression: `=${n.ranges[0]}` }));
    const hf = HyperFormula.buildFromSheets(sheets, CONFIG, named);
    const ids = new Map(ctx.workbook.sheets.map((s) => [s.name, hf.getSheetId(s.name)]));
    return { hf, ids };
  },

  evaluate() {
    // HyperFormula recalculates on build and on every change.
  },

  get(h, sheet, row, col) {
    const id = h.ids.get(sheet);
    if (id === undefined) return { t: 'e', v: '#NO-SHEET' };
    const v = h.hf.getCellValue({ sheet: id, row: row - 1, col: col - 1 });
    if (v instanceof DetailedCellError) return { t: 'e', v: v.value };
    if (v === null || v === undefined) return { t: 'z', v: '' };
    if (typeof v === 'boolean') return { t: 'b', v };
    if (typeof v === 'number') return { t: 'n', v };
    return { t: 's', v: String(v) };
  },

  set(h, sheet, row, col, value) {
    const content = value === null ? null : typeof value === 'string' ? `'${value}` : value;
    h.hf.setCellContents({ sheet: h.ids.get(sheet), row: row - 1, col: col - 1 }, [[content]]);
  },

  probe(name) {
    probeHf ??= HyperFormula.buildFromSheets({ P: [[null]] }, CONFIG);
    try {
      probeHf.setCellContents({ sheet: 0, row: 0, col: 0 }, [[`=${name}()`]]);
    } catch {
      // The parser special-cases some names (e.g. OFFSET) and can throw on an empty call.
      probeHf = undefined;
      return name === 'OFFSET' || HyperFormula.getRegisteredFunctionNames('enGB').includes(name);
    }
    const v = probeHf.getCellValue({ sheet: 0, row: 0, col: 0 });
    return !(v instanceof DetailedCellError && v.type === 'NAME');
  },
};
