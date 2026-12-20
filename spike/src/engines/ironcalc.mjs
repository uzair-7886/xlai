// IronCalc (Rust, MIT/Apache-2.0) via its Node.js binding. Reads .xlsx natively.
import { createRequire } from 'node:module';
import { Model } from '@ironcalc/nodejs';

const pkg = createRequire(import.meta.url)('@ironcalc/nodejs/package.json');
const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone; // Excel truth used this machine's clock
const ERROR_TYPE = 16; // matches Excel's TYPE() code for errors
const MISSING = new Set(['#NAME?', '#N/IMPL!']);

// IronCalc 0.9.1's xlsx import inserts the implicit-intersection operator '@' in front of range
// arguments it wrongly treats as scalar, e.g. WORKDAY(B3,B11,@Holidays!$A$2:$A$12), which silently
// drops the holidays. Typed formulas are not affected. The workaround re-enters such formulas
// without the inserted '@' in front of a range. INDEX(...) results are left alone (harmless).
const RANGE = String.raw`(?:(?:'[^']+'|[A-Za-z_][A-Za-z0-9_.]*)!)?\$?[A-Z]{1,3}\$?\d+:\$?[A-Z]{1,3}\$?\d+`;
const AT_BEFORE_RANGE = new RegExp(String.raw`@(${RANGE})`, 'g');

function stripInsertedIntersections(model, original) {
  const sheets = model.getWorksheetsProperties();
  const fixed = [];
  for (const [s, row, col] of model.getAllCells()) {
    const f = model.getCellFormula(s, row, col);
    if (!f || !f.includes('@')) continue;
    const ref = `${sheets[s].name}!${colLetters(col)}${row}`;
    if ((original.get(ref) ?? '').includes('_xlfn.SINGLE')) continue; // '@' really was in the file
    const repaired = f.replace(AT_BEFORE_RANGE, '$1');
    if (repaired !== f) {
      model.updateCellWithFormula(s, row, col, repaired);
      fixed.push(ref);
    }
  }
  return fixed;
}

function colLetters(n) {
  let out = '';
  for (; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCodePoint(65 + ((n - 1) % 26)) + out;
  return out;
}

const ironcalc = {
  id: 'ironcalc',
  name: 'IronCalc',
  version: pkg.version,
  license: 'MIT OR Apache-2.0',
  readsXlsx: true,
  evaluatesOnLoad: false,

  available() {
    return { ok: true };
  },

  load(file) {
    const model = Model.fromXlsx(file, 'en', TIMEZONE);
    const sheets = new Map(model.getWorksheetsProperties().map((p, i) => [p.name, i]));
    return { model, sheets };
  },

  evaluate(h) {
    h.model.evaluate();
  },

  get(h, sheet, row, col) {
    const i = h.sheets.get(sheet);
    if (i === undefined) return { t: 'e', v: '#NO-SHEET' };
    const v = h.model.getCellValue(i, row, col);
    if (h.model.getCellType(i, row, col) === ERROR_TYPE) return { t: 'e', v: String(v) };
    if (v === null || v === undefined) return { t: 'z', v: '' };
    if (typeof v === 'boolean') return { t: 'b', v };
    if (typeof v === 'number') return { t: 'n', v };
    return { t: 's', v: String(v) };
  },

  set(h, sheet, row, col, value) {
    const i = h.sheets.get(sheet);
    if (value === null) h.model.clearCellContents(i, row, col);
    else if (typeof value === 'number') h.model.updateCellWithNumber(i, row, col, value);
    else if (typeof value === 'boolean') h.model.updateCellWithBool(i, row, col, value);
    else h.model.updateCellWithText(i, row, col, String(value));
  },

  /** Serialized model, as the product would cache it per calculator version. */
  serialize(h) {
    return h.model.toBytes();
  },

  deserialize(bytes) {
    const model = Model.fromBytes(bytes);
    const sheets = new Map(model.getWorksheetsProperties().map((p, i) => [p.name, i]));
    return { model, sheets };
  },

  /** true if the engine recognises the function name. */
  probe(name) {
    const m = new Model('probe', 'en', 'UTC');
    try {
      m.updateCellWithFormula(0, 1, 1, `=${name}()`);
    } catch {
      return false;
    }
    m.evaluate();
    return !(m.getCellType(0, 1, 1) === ERROR_TYPE && MISSING.has(String(m.getCellValue(0, 1, 1))));
  },
};

/** Same engine plus the import workaround above (ctx.workbook = ExcelJS read, for the original formulas). */
export const ironcalcPatched = {
  ...ironcalc,
  id: 'ironcalc-patched',
  name: 'IronCalc + @-fix',
  load(file, ctx) {
    const h = ironcalc.load(file);
    h.repaired = stripInsertedIntersections(h.model, ctx.workbook.formulas);
    return h;
  },
};

export default ironcalc;
