import { Model } from '@ironcalc/nodejs';
import type { CalcEngine, CellValue, EngineModel } from './types';

// IronCalc 0.9.1's xlsx import inserts '@' (implicit intersection) before some range arguments,
// e.g. WORKDAY(B3,B11,@Holidays!$A$2:$A$12). That silently drops data (see spike/README finding 2).
// Re-enter those formulas without the inserted '@'. Genuine '@' from the file is left alone.
const RANGE = String.raw`(?:(?:'[^']+'|[A-Za-z_][A-Za-z0-9_.]*)!)?\$?[A-Z]{1,3}\$?\d+:\$?[A-Z]{1,3}\$?\d+`;
const AT_BEFORE_RANGE = new RegExp(String.raw`@(${RANGE})`, 'g');
const ERROR_TYPE = 16;

export function colLetters(n: number): string {
  let out = '';
  for (; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCodePoint(65 + ((n - 1) % 26)) + out;
  return out;
}

export function colNumber(letters: string): number {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.codePointAt(0)! - 64);
  return n;
}

export function parseAddress(address: string): { row: number; col: number } {
  const m = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(address);
  if (!m) throw new Error(`Bad cell address ${address}`);
  return { row: Number(m[2]), col: colNumber(m[1]) };
}

export class IronCalcModel implements EngineModel {
  readonly sheets: Map<string, number>;
  constructor(readonly model: Model) {
    this.sheets = new Map(model.getWorksheetsProperties().map((p, i) => [p.name, i]));
  }
  private idx(sheet: string): number {
    const i = this.sheets.get(sheet);
    if (i === undefined) throw new Error(`Unknown sheet "${sheet}"`);
    return i;
  }
  evaluate(): void {
    this.model.evaluate();
  }
  getValue(sheet: string, address: string): CellValue {
    const { row, col } = parseAddress(address);
    const i = this.idx(sheet);
    const v = this.model.getCellValue(i, row, col);
    if (this.model.getCellType(i, row, col) === ERROR_TYPE) return { error: String(v) };
    return v ?? null;
  }
  setValue(sheet: string, address: string, value: CellValue): void {
    const { row, col } = parseAddress(address);
    const i = this.idx(sheet);
    if (value === null) this.model.clearCellContents(i, row, col);
    else if (typeof value === 'number') this.model.updateCellWithNumber(i, row, col, value);
    else if (typeof value === 'boolean') this.model.updateCellWithBool(i, row, col, value);
    else if (typeof value === 'string') this.model.updateCellWithText(i, row, col, value);
    else throw new Error('Cannot set an error value');
  }
  serialize(): Uint8Array {
    return this.model.toBytes();
  }
}

function repairImport(model: Model, originalFormulas: ReadonlyMap<string, string>): string[] {
  const sheets = model.getWorksheetsProperties();
  const fixed: string[] = [];
  for (const [s, row, col] of model.getAllCells()) {
    const f = model.getCellFormula(s, row, col);
    if (!f?.includes('@')) continue;
    const ref = `${sheets[s].name}!${colLetters(col)}${row}`;
    if ((originalFormulas.get(ref) ?? '').includes('_xlfn.SINGLE')) continue;
    const repaired = f.replace(AT_BEFORE_RANGE, '$1');
    if (repaired !== f) {
      model.updateCellWithFormula(s, row, col, repaired);
      fixed.push(ref);
    }
  }
  return fixed;
}

const probeCache = new Map<string, boolean>();

export const ironcalcEngine: CalcEngine = {
  name: 'ironcalc',
  version: '0.9.1',
  supportsFunction(name) {
    const key = name.toUpperCase();
    const hit = probeCache.get(key);
    if (hit !== undefined) return hit;
    const m = new Model('probe', 'en', 'UTC');
    let ok = true;
    try {
      m.updateCellWithFormula(0, 1, 1, `=${key}()`);
      m.evaluate();
      const v = String(m.getCellValue(0, 1, 1));
      ok = !(m.getCellType(0, 1, 1) === ERROR_TYPE && v === '#NAME?');
    } catch {
      ok = false;
    }
    probeCache.set(key, ok);
    return ok;
  },
  async load(file, ctx) {
    const { writeFile, rm, mkdtemp } = await import('node:fs/promises');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    // The binding reads from a path; use a private temp dir and remove it straight away.
    const dir = await mkdtemp(join(tmpdir(), 'xlai-'));
    const path = join(dir, 'in.xlsx');
    try {
      await writeFile(path, file);
      const model = Model.fromXlsx(path, 'en', ctx.timezone ?? 'UTC');
      const repaired = repairImport(model, ctx.formulas);
      model.evaluate();
      return Object.assign(new IronCalcModel(model), { repaired });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
  deserialize(bytes) {
    const model = Model.fromBytes(bytes);
    model.evaluate();
    return new IronCalcModel(model);
  },
};
