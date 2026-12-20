import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { colLetters } from '@/lib/engine/ironcalc';
import type { CellValue } from '@/lib/engine/types';

export type Validation = { type: 'list' | 'whole' | 'decimal' | 'other'; list?: string[]; min?: number; max?: number; prompt?: string };

export type Cell = {
  row: number;
  col: number;
  address: string;
  formula?: string;
  /** Constant value, or the value Excel saved for a formula. */
  value: CellValue;
  /** For formulas: false if the file has no saved result. */
  hasCached: boolean;
  numFmt?: string;
  bold?: boolean;
  fontSize?: number;
  fill?: string;
  border?: boolean;
  unlocked?: boolean;
  validation?: Validation;
  note?: string;
  isDate?: boolean;
};

export type Sheet = {
  name: string;
  hidden: boolean;
  protected: boolean;
  cells: Map<string, Cell>;
  merges: string[];
  maxRow: number;
  maxCol: number;
};

export type Workbook = {
  sheets: Sheet[];
  names: Array<{ name: string; ref: string }>;
  /** "Sheet!A1" -> formula text (file syntax) */
  formulas: Map<string, string>;
  /** spill/array child cell -> anchor cell */
  arrayChildren: Set<string>;
};

function plain(v: ExcelJS.CellValue | undefined): { value: CellValue; hasCached: boolean } {
  if (v === null || v === undefined) return { value: null, hasCached: true };
  if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') return { value: v, hasCached: true };
  if (v instanceof Date) return { value: (v.getTime() - Date.UTC(1899, 11, 30)) / 86400000, hasCached: true };
  if (typeof v === 'object') {
    const o = v as unknown as Record<string, unknown>;
    if ('error' in o) return { value: { error: String(o.error) }, hasCached: true };
    if (Array.isArray(o.richText)) return { value: (o.richText as Array<{ text: string }>).map((r) => r.text).join(''), hasCached: true };
    if ('formula' in o || 'sharedFormula' in o) {
      if (!('result' in o) || o.result === undefined) return { value: null, hasCached: false };
      return plain(o.result as ExcelJS.CellValue);
    }
    if ('text' in o) return { value: String(o.text), hasCached: true };
  }
  return { value: String(v), hasCached: true };
}

function listValues(wb: ExcelJS.Workbook, ws: ExcelJS.Worksheet, f: string): string[] {
  if (f.startsWith('"')) return f.slice(1, -1).split(',').map((s) => s.trim());
  const m = /^=?(?:'?([^'!]+)'?!)?\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)$/.exec(f);
  if (!m) return [];
  const target = m[1] ? wb.getWorksheet(m[1]) : ws;
  const out: string[] = [];
  if (!target) return out;
  const c0 = colIndex(m[2]);
  const c1 = colIndex(m[4]);
  for (let r = Number(m[3]); r <= Number(m[5]); r++)
    for (let c = c0; c <= c1; c++) {
      const v = plain(target.getCell(r, c).value).value;
      if (v !== null && v !== '' && typeof v !== 'object') out.push(String(v));
    }
  return out;
}

type X14 = { sqref: string; formula: string };

/** Cross-sheet list validations live in an x14 extension that ExcelJS ignores; read them from the XML. */
async function readX14Lists(bytes: Uint8Array): Promise<Map<string, X14[]>> {
  const out = new Map<string, X14[]>();
  const zip = await JSZip.loadAsync(bytes);
  const wbXml = (await zip.file('xl/workbook.xml')?.async('string')) ?? '';
  const rels = (await zip.file('xl/_rels/workbook.xml.rels')?.async('string')) ?? '';
  const target = new Map<string, string>();
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /\bId="([^"]+)"/.exec(m[0])?.[1];
    const t = /\bTarget="([^"]+)"/.exec(m[0])?.[1];
    if (id && t) target.set(id, t.startsWith('/') ? t.slice(1) : t.startsWith('xl/') ? t : `xl/${t}`);
  }
  const unescape = (x: string) => x.replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'");
  for (const m of wbXml.matchAll(/<sheet\b[^>]*>/g)) {
    const name = /\bname="([^"]+)"/.exec(m[0])?.[1];
    const rid = /\br:id="([^"]+)"/.exec(m[0])?.[1];
    const path = rid ? target.get(rid) : undefined;
    if (!name || !path) continue;
    const xml = (await zip.file(path)?.async('string')) ?? '';
    const list: X14[] = [];
    for (const dv of xml.matchAll(/<x14:dataValidation\b[^>]*type="list"[^>]*>([\s\S]*?)<\/x14:dataValidation>/g)) {
      const f = /<xm:f>([^<]*)<\/xm:f>/.exec(dv[1])?.[1];
      const sq = /<xm:sqref>([^<]*)<\/xm:sqref>/.exec(dv[1])?.[1];
      if (f && sq) list.push({ sqref: sq, formula: unescape(f) });
    }
    if (list.length) out.set(unescape(name), list);
  }
  return out;
}

function parseValidation(wb: ExcelJS.Workbook, ws: ExcelJS.Worksheet, dv: ExcelJS.DataValidation | undefined): Validation | undefined {
  if (!dv?.type) return undefined;
  const prompt = dv.prompt ? String(dv.prompt) : undefined;
  if (dv.type === 'list') {
    const f = String(dv.formulae?.[0] ?? '');
    if (f.startsWith('"')) return { type: 'list', list: f.slice(1, -1).split(',').map((s) => s.trim()), prompt };
    const m = /^=?(?:'?([^'!]+)'?!)?\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)$/.exec(f);
    if (!m) return { type: 'list', list: [], prompt };
    const target = m[1] ? wb.getWorksheet(m[1]) : ws;
    const out: string[] = [];
    if (target) {
      const c0 = colIndex(m[2]);
      const c1 = colIndex(m[4]);
      for (let r = Number(m[3]); r <= Number(m[5]); r++)
        for (let c = c0; c <= c1; c++) {
          const v = plain(target.getCell(r, c).value).value;
          if (v !== null && v !== '' && typeof v !== 'object') out.push(String(v));
        }
    }
    return { type: 'list', list: out, prompt };
  }
  if (dv.type === 'whole' || dv.type === 'decimal') {
    const [a, b] = (dv.formulae ?? []).map(Number);
    return { type: dv.type, min: Number.isFinite(a) ? a : undefined, max: Number.isFinite(b) ? b : undefined, prompt };
  }
  return { type: 'other', prompt };
}

function colIndex(letters: string): number {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.codePointAt(0)! - 64);
  return n;
}

export async function readWorkbook(bytes: Uint8Array): Promise<Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes as unknown as ArrayBuffer);
  const formulas = new Map<string, string>();
  const arrayChildren = new Set<string>();
  const sheets: Sheet[] = [];

  wb.eachSheet((ws) => {
    const cells = new Map<string, Cell>();
    let maxRow = 0;
    let maxCol = 0;
    const prot = !!(ws as unknown as { sheetProtection?: { sheet?: boolean } }).sheetProtection?.sheet;
    ws.eachRow({ includeEmpty: false }, (row, r) => {
      row.eachCell({ includeEmpty: true }, (c, col) => {
        const raw = c.value as unknown;
        const isFormula = c.type === ExcelJS.ValueType.Formula;
        const { value, hasCached } = isFormula ? plain({ formula: '', result: (raw as { result?: ExcelJS.CellValue }).result } as ExcelJS.CellValue) : plain(c.value);
        const cell: Cell = { row: r, col, address: c.address, value, hasCached: isFormula ? hasCached && (raw as { result?: unknown }).result !== undefined : true };
        if (isFormula) {
          const fv = raw as { formula?: string; sharedFormula?: string; ref?: string; shareType?: string };
          cell.formula = c.formula || fv.formula;
          formulas.set(`${ws.name}!${c.address}`, cell.formula ?? '');
          if (fv.shareType === 'array' && fv.ref?.includes(':')) {
            const [a, b] = fv.ref.split(':');
            const m1 = /([A-Z]+)(\d+)/.exec(a)!;
            const m2 = /([A-Z]+)(\d+)/.exec(b)!;
            for (let rr = Number(m1[2]); rr <= Number(m2[2]); rr++)
              for (let cc = colIndex(m1[1]); cc <= colIndex(m2[1]); cc++)
                if (rr !== r || cc !== col) arrayChildren.add(`${ws.name}!${colLetters(cc)}${rr}`);
          }
        }
        const fmt = c.numFmt;
        if (fmt && fmt !== 'General') cell.numFmt = fmt;
        if (c.type === ExcelJS.ValueType.Date || (typeof value === 'number' && fmt && /[dy]/i.test(fmt.replace(/"[^"]*"|\[[^\]]*\]/g, '')) && !/[0#]/.test(fmt.replace(/"[^"]*"/g, '')))) cell.isDate = true;
        if (c.font?.bold) cell.bold = true;
        if (c.font?.size) cell.fontSize = c.font.size;
        const fill = c.fill as ExcelJS.FillPattern | undefined;
        const argb = fill?.type === 'pattern' ? fill.fgColor?.argb : undefined;
        if (argb && argb.toUpperCase() !== 'FFFFFFFF') cell.fill = argb.slice(-6).toUpperCase();
        if (c.border && (c.border.top || c.border.bottom || c.border.left || c.border.right)) cell.border = true;
        if (prot && c.protection?.locked === false) cell.unlocked = true;
        else if (!prot && c.protection?.locked === false) cell.unlocked = false; // not meaningful without protection
        const v = parseValidation(wb, ws, c.dataValidation);
        if (v) cell.validation = v;
        const note = c.note as unknown;
        if (note) {
          const t = typeof note === 'string' ? note : ((note as { texts?: Array<{ text: string }> }).texts ?? []).map((x) => x.text).join('');
          if (t) cell.note = t.trim();
        }
        const styledOnly = cell.value === null && !cell.formula;
        if (styledOnly && !cell.fill && !cell.unlocked && !cell.validation && !cell.note) return;
        cells.set(c.address, cell);
        maxRow = Math.max(maxRow, r);
        maxCol = Math.max(maxCol, col);
      });
    });
    sheets.push({ name: ws.name, hidden: ws.state !== 'visible', protected: prot, cells, merges: Object.keys((ws as unknown as { _merges: Record<string, unknown> })._merges ?? {}), maxRow, maxCol });
  });

  const x14 = await readX14Lists(bytes);
  for (const sh of sheets) {
    const ws = wb.getWorksheet(sh.name);
    for (const dv of x14.get(sh.name) ?? []) {
      if (!ws) continue;
      const list = listValues(wb, ws, dv.formula);
      for (const part of dv.sqref.split(' ')) {
        const [a, b = a] = part.split(':');
        const m1 = /^([A-Z]+)(\d+)$/.exec(a);
        const m2 = /^([A-Z]+)(\d+)$/.exec(b);
        if (!m1 || !m2) continue;
        for (let r = Number(m1[2]); r <= Number(m2[2]); r++)
          for (let c = colIndex(m1[1]); c <= colIndex(m2[1]); c++) {
            const addr = `${colLetters(c)}${r}`;
            let cell = sh.cells.get(addr);
            if (!cell) {
              cell = { row: r, col: c, address: addr, value: null, hasCached: true };
              sh.cells.set(addr, cell);
            }
            cell.validation = { type: 'list', list };
          }
      }
    }
  }

  const names = ((wb.definedNames as unknown as { model?: Array<{ name: string; ranges: string[] }> }).model ?? [])
    .filter((n) => n.ranges?.length === 1 && !n.name.startsWith('_xlnm'))
    .map((n) => ({ name: n.name, ref: n.ranges[0].replaceAll('$', '').replaceAll("'", '') }));

  return { sheets, names, formulas, arrayChildren };
}

/** Function names used in a formula in file syntax (prefixes removed, LET params ignored). */
export function functionsIn(formula: string): Set<string> {
  const noStrings = formula.replace(/"(?:[^"]|"")*"/g, '""');
  const out = new Set<string>();
  for (const m of noStrings.matchAll(/((?:_xlfn\.|_xlws\.|_xlpm\.)*)([A-Za-z][A-Za-z0-9_.]*)\s*\(/g)) {
    if (m[1].includes('_xlpm.')) continue;
    const name = m[2].toUpperCase();
    if (name === 'SINGLE' || name === 'ANCHORARRAY') continue;
    out.add(name);
  }
  return out;
}
