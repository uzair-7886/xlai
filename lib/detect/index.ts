// Deterministic input/output/label detection (docs/08 §4). Pure functions over the workbook; no AI.
import { colLetters, colNumber } from '@/lib/engine/ironcalc';
import type { Cell, Sheet, Workbook } from '@/lib/workbook/read';
import type { CalcConfig, Detection, FieldType, InputField, OutputField } from '@/lib/types';

export const WEIGHTS = {
  input: { unlocked: 40, validation: 35, fill: 25, label: 20, definedName: 15, direct: 10, inTable: -40, labelLike: -30, hidden: -50, take: 40, maybe: 25 },
  output: { sink: 40, emphasis: 20, resultWord: 20, label: 15, sameSheet: 10, hasDependents: -20, hidden: -30, take: 50, maybe: 30, cap: 15 },
};
const RESULT_WORDS = /total|result|net|payable|premium|amount|instal+ment|emi|monthly|annual|grand|final|due|tax|profit|yield|balance|maturity|value|cost|price|quote|payment|savings|roi|answer|estimate|bmi|gpa|fee|rate/i;
const LOOKUP_FNS = ['VLOOKUP', 'HLOOKUP', 'XLOOKUP', 'LOOKUP', 'INDEX', 'MATCH', 'XMATCH', 'SUMIFS', 'SUMIF', 'COUNTIFS', 'COUNTIF', 'AVERAGEIFS', 'AVERAGEIF', 'MAXIFS', 'MINIFS'];
const REF = /(?<![\w.])(?:(?:'((?:[^']|'')+)'|([A-Za-z_][\w.]*))!)?\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?(?![\w(])/g;
const MAX_RANGE_CELLS = 5000;

export type Ref = { sheet: string; r0: number; c0: number; r1: number; c1: number; isRange: boolean };

function stripStrings(f: string): string {
  return f.replace(/"(?:[^"]|"")*"/g, '""').replace(/_xlfn\.|_xlws\.|_xlpm\./g, '');
}

export function refsIn(formula: string, here: string, names: Map<string, string>): Ref[] {
  const text = stripStrings(formula);
  const out: Ref[] = [];
  for (const m of text.matchAll(REF)) {
    const sheet = m[1]?.replaceAll("''", "'") ?? m[2] ?? here;
    const c0 = colNumber(m[3]);
    const r0 = Number(m[4]);
    const c1 = m[5] ? colNumber(m[5]) : c0;
    const r1 = m[6] ? Number(m[6]) : r0;
    out.push({ sheet, r0: Math.min(r0, r1), c0: Math.min(c0, c1), r1: Math.max(r0, r1), c1: Math.max(c0, c1), isRange: !!m[5] });
  }
  for (const tok of text.match(/[A-Za-z_][\w.]*/g) ?? []) {
    const target = names.get(tok.toUpperCase());
    if (target) {
      const m = /^(.*)!([A-Z]+)(\d+)$/.exec(target);
      if (m) out.push({ sheet: m[1], r0: Number(m[3]), c0: colNumber(m[2]), r1: Number(m[3]), c1: colNumber(m[2]), isRange: false });
    }
  }
  return out;
}

/** Ranges that appear inside lookup-style function calls: their cells are data tables, not inputs. */
function tableRefs(formula: string, here: string, names: Map<string, string>): Ref[] {
  const text = stripStrings(formula);
  const out: Ref[] = [];
  const re = new RegExp(`\\b(${LOOKUP_FNS.join('|')})\\(`, 'gi');
  for (const m of text.matchAll(re)) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    for (; i < text.length && depth > 0; i++) {
      if (text[i] === '(') depth++;
      else if (text[i] === ')') depth--;
    }
    for (const r of refsIn(text.slice(start, i - 1), here, names)) if (r.isRange && (r.c1 > r.c0 || r.r1 > r.r0)) out.push(r);
  }
  return out;
}

export function humanise(s: string): string {
  const t = s.replace(/[_.]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}
const cleanLabel = (s: string) => s.trim().replace(/[:*]+$/, '').replace(/\s+/g, ' ').trim();

function formatDecimals(fmt?: string): number | undefined {
  if (!fmt) return undefined;
  const m = /\.([0#]+)/.exec(fmt.replace(/"[^"]*"/g, ''));
  return m ? m[1].length : 0;
}

function fieldType(c: Cell): FieldType {
  const v = c.validation;
  if (v?.type === 'list' && v.list?.length) {
    const low = v.list.map((x) => x.toLowerCase()).sort((a, b) => a.localeCompare(b));
    if (low.length === 2 && ['no,yes', 'false,true'].includes(low.join(','))) return 'yesno';
    return 'choice';
  }
  if (typeof c.value === 'boolean') return 'yesno';
  if (typeof c.value === 'string') return 'text';
  const f = (c.numFmt ?? '').replace(/"[^"]*"/g, '');
  if (c.isDate) return 'date';
  if (f.includes('%')) return 'percent';
  if (/[$€£¥]|\[\$/.test(c.numFmt ?? '')) return 'currency';
  return 'number';
}

type Ctx = {
  wb: Workbook;
  sheetByName: Map<string, Sheet>;
  dependents: Map<string, number>; // number of formulas reading this cell
  tableCells: Set<string>;
  nameOf: Map<string, string>; // "Sheet!A1" -> defined name
};

function buildGraph(wb: Workbook): Ctx {
  const sheetByName = new Map(wb.sheets.map((s) => [s.name, s]));
  const names = new Map(wb.names.map((n) => [n.name.toUpperCase(), n.ref]));
  const nameOf = new Map(wb.names.map((n) => [n.ref, n.name]));
  const dependents = new Map<string, number>();
  const tableCells = new Set<string>();

  const eachCellIn = (r: Ref, fn: (key: string) => void) => {
    const sh = sheetByName.get(r.sheet);
    if (!sh) return;
    const area = (r.r1 - r.r0 + 1) * (r.c1 - r.c0 + 1);
    if (area <= MAX_RANGE_CELLS) {
      for (let row = r.r0; row <= r.r1; row++) for (let col = r.c0; col <= r.c1; col++) fn(`${r.sheet}!${colLetters(col)}${row}`);
    } else {
      for (const c of sh.cells.values()) if (c.row >= r.r0 && c.row <= r.r1 && c.col >= r.c0 && c.col <= r.c1) fn(`${r.sheet}!${c.address}`);
    }
  };

  for (const sh of wb.sheets) {
    for (const c of sh.cells.values()) {
      if (!c.formula) continue;
      const seen = new Set<string>();
      for (const r of refsIn(c.formula, sh.name, names)) eachCellIn(r, (k) => seen.add(k));
      for (const k of seen) dependents.set(k, (dependents.get(k) ?? 0) + 1);
      for (const r of tableRefs(c.formula, sh.name, names)) eachCellIn(r, (k) => tableCells.add(k));
    }
  }
  return { wb, sheetByName, dependents, tableCells, nameOf };
}

type Labelled = { label: string; flagged: boolean; text?: string };

function textAt(sh: Sheet, row: number, col: number): string | null {
  if (row < 1 || col < 1) return null;
  const c = sh.cells.get(`${colLetters(col)}${row}`);
  if (c && !c.formula && typeof c.value === 'string' && c.value.trim()) return c.value;
  return null;
}

function findLabel(ctx: Ctx, sh: Sheet, c: Cell): Labelled {
  for (let d = 1; d <= 3; d++) {
    const t = textAt(sh, c.row, c.col - d);
    if (t) return { label: cleanLabel(t), flagged: false, text: t };
    if (sh.cells.get(`${colLetters(c.col - d)}${c.row}`)) break; // another value in between: not our label
  }
  for (let d = 1; d <= 2; d++) {
    const t = textAt(sh, c.row - d, c.col);
    if (t) return { label: cleanLabel(t), flagged: false, text: t };
  }
  const n = ctx.nameOf.get(`${sh.name}!${c.address}`);
  if (n) return { label: humanise(n), flagged: false };
  // Table-like layouts: column header above (up to 15 rows), plus the row's number if there is one.
  for (let d = 3; d <= 15; d++) {
    const h = textAt(sh, c.row - d, c.col);
    if (h) {
      const left = sh.cells.get(`${colLetters(c.col - 1)}${c.row}`);
      const rowNo = left && typeof left.value === 'number' && !left.isDate ? ` ${left.value}` : '';
      return { label: cleanLabel(h) + rowNo, flagged: false };
    }
    if (sh.cells.get(`${colLetters(c.col)}${c.row - d}`)?.formula) break;
  }
  return { label: `${sh.name}!${c.address}`, flagged: true };
}

function unitRight(sh: Sheet, c: Cell): string | undefined {
  const t = textAt(sh, c.row, c.col + 1);
  return t && t.trim().length <= 6 ? t.trim() : undefined;
}

type Scored<T> = { item: T; score: number };

export function detect(wb: Workbook, title: string): Detection {
  const ctx = buildGraph(wb);
  const W = WEIGHTS;
  const cellRef = (sh: Sheet, c: Cell) => `${sh.name}!${c.address}`;

  // ---------- inputs ----------
  const fillCounts = new Map<string, number>();
  for (const sh of wb.sheets) {
    const candFills = [...sh.cells.values()].filter((c) => !c.formula && c.fill && (ctx.dependents.get(cellRef(sh, c)) ?? 0) > 0);
    for (const c of candFills) fillCounts.set(`${sh.name}|${c.fill}`, (fillCounts.get(`${sh.name}|${c.fill}`) ?? 0) + 1);
  }

  const inputs: Scored<InputField>[] = [];
  for (const sh of wb.sheets) {
    const protectedUnlocked = sh.protected
      ? [...sh.cells.values()].filter((c) => c.unlocked && !c.formula && (ctx.dependents.get(cellRef(sh, c)) ?? 0) > 0)
      : [];
    for (const c of sh.cells.values()) {
      if (c.formula || wb.arrayChildren.has(cellRef(sh, c))) continue;
      const ref = cellRef(sh, c);
      const deps = ctx.dependents.get(ref) ?? 0;
      const isNum = typeof c.value === 'number' || typeof c.value === 'boolean';
      const isListText = typeof c.value === 'string' && c.validation?.type === 'list';
      const isBlankInput = c.value === null && (c.unlocked || c.validation || c.fill);
      if (!(isNum || isListText || isBlankInput || (typeof c.value === 'string' && deps > 0 && (c.unlocked || c.fill)))) continue;
      if (typeof c.value === 'object' && c.value) continue;
      if (deps === 0 && !c.unlocked) continue;

      const lab = findLabel(ctx, sh, c);
      let score = 0;
      if (c.unlocked) score += W.input.unlocked;
      if (c.validation && c.validation.type !== 'other') score += W.input.validation;
      if (c.fill && (fillCounts.get(`${sh.name}|${c.fill}`) ?? 0) >= 2) score += W.input.fill;
      if (!lab.flagged) score += W.input.label;
      if (ctx.nameOf.has(ref)) score += W.input.definedName;
      if (deps > 0) score += W.input.direct;
      if (ctx.tableCells.has(ref)) {
        const styled = c.unlocked || c.validation || (c.fill && (fillCounts.get(`${sh.name}|${c.fill}`) ?? 0) >= 2);
        score += styled ? -10 : W.input.inTable;
      }
      if (sh.hidden) score += W.input.hidden;
      if (deps === 0 && !c.validation && !c.unlocked) continue; // "required unless validation/unlocked"
      if (sh.protected && protectedUnlocked.length > 0 && !c.unlocked) continue; // the owner's intent is explicit

      const type = fieldType(c);
      const options = c.validation?.type === 'list' ? c.validation.list : undefined;
      const def = typeof c.value === 'object' ? null : c.value;
      const valueType: InputField['valueType'] = typeof c.value === 'number' ? 'number' : typeof c.value === 'boolean' ? 'boolean' : typeof c.value === 'string' ? 'string' : options?.every((o) => o.trim() !== '' && !Number.isNaN(Number(o))) ? 'number' : 'string';
      inputs.push({
        score,
        item: {
          id: '',
          cell: ref,
          label: lab.label,
          unit: unitRight(sh, c),
          type,
          valueType,
          min: c.validation?.min,
          max: c.validation?.max,
          decimals: formatDecimals(c.numFmt),
          default: def,
          required: def !== null && def !== '',
          section: '',
          help: c.note ?? c.validation?.prompt,
          options,
          format: c.numFmt,
          enabled: score >= W.input.take,
          needsReview: lab.flagged,
          score,
        },
      });
    }
  }
  inputs.sort((a, b) => a.item.cell.localeCompare(b.item.cell, undefined, { numeric: true }));

  // ---------- outputs ----------
  const inputSheetCount = new Map<string, number>();
  for (const i of inputs.filter((x) => x.score >= W.input.take)) {
    const s = i.item.cell.slice(0, i.item.cell.lastIndexOf('!'));
    inputSheetCount.set(s, (inputSheetCount.get(s) ?? 0) + 1);
  }
  const mainSheet = [...inputSheetCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const sheetFontMax = new Map<string, number>();
  for (const sh of wb.sheets) sheetFontMax.set(sh.name, Math.max(11, ...[...sh.cells.values()].map((c) => c.fontSize ?? 11)));

  const outputs: Scored<OutputField & { _size: number; _row: number }>[] = [];
  for (const sh of wb.sheets) {
    for (const c of sh.cells.values()) {
      if (!c.formula || wb.arrayChildren.has(cellRef(sh, c))) continue;
      const ref = cellRef(sh, c);
      const deps = ctx.dependents.get(ref) ?? 0;
      const lab = findLabel(ctx, sh, c);
      let score = 0;
      if (deps === 0 && !sh.hidden) score += W.output.sink;
      if (c.bold || (c.fontSize ?? 11) > 11 || c.border || c.fill) score += W.output.emphasis;
      if (!lab.flagged && lab.text && RESULT_WORDS.test(lab.text)) score += W.output.resultWord;
      if (!lab.flagged) score += W.output.label;
      if (sh.name === mainSheet) score += W.output.sameSheet;
      if (deps > 0 && (c.fontSize ?? 11) <= 11) score += W.output.hasDependents; // a big headline cell may feed others
      if (sh.hidden) score += W.output.hidden;
      outputs.push({
        score,
        item: { id: '', cell: ref, label: lab.label, format: c.numFmt, enabled: false, needsReview: lab.flagged, score, _size: c.fontSize ?? 11, _row: c.row },
      });
    }
  }
  outputs.sort((a, b) => b.score - a.score || b.item._size - a.item._size || b.item._row - a.item._row);
  let ticked = 0;
  for (const o of outputs) {
    if (o.score >= W.output.take && ticked < W.output.cap) {
      o.item.enabled = true;
      ticked++;
    }
  }
  const mainOut = outputs
    .filter((o) => o.item.enabled)
    .sort((a, b) => b.item._size - a.item._size || b.score - a.score || b.item._row - a.item._row)[0];
  if (mainOut) mainOut.item.main = true;

  // ---------- assemble ----------
  const byPos = (a: { cell: string }, b: { cell: string }) => a.cell.localeCompare(b.cell, undefined, { numeric: true });
  const sheetOrder = new Map(wb.sheets.map((s, i) => [s.name, i]));
  const pos = (cell: string) => {
    const k = cell.lastIndexOf('!');
    const m = /([A-Z]+)(\d+)/.exec(cell.slice(k + 1))!;
    return [sheetOrder.get(cell.slice(0, k)) ?? 0, Number(m[2]), colNumber(m[1])] as const;
  };
  const byLayout = (a: { cell: string }, b: { cell: string }) => {
    const [a0, a1, a2] = pos(a.cell);
    const [b0, b1, b2] = pos(b.cell);
    return a0 - b0 || a1 - b1 || a2 - b2 || byPos(a, b);
  };

  const keepIn = inputs.filter((i) => i.score >= W.input.maybe).map((i) => i.item).sort(byLayout);
  const keepOut = outputs.filter((o) => o.score >= W.output.maybe).map((o) => o.item).sort(byLayout);
  const sections = new Map<string, string>();
  const sectionId = (sheet: string) => {
    if (!sections.has(sheet)) sections.set(sheet, `s${sections.size + 1}`);
    return sections.get(sheet)!;
  };
  keepIn.forEach((f, i) => {
    f.id = `in_${i + 1}`;
    f.section = sectionId(f.cell.slice(0, f.cell.lastIndexOf('!')));
  });
  keepOut.forEach((f, i) => {
    f.id = `out_${i + 1}`;
    delete (f as Partial<{ _size: number; _row: number }>)._size;
    delete (f as Partial<{ _size: number; _row: number }>)._row;
  });

  const config: CalcConfig = {
    title: title || 'My calculator',
    description: '',
    sections: [...sections.entries()].map(([sheet, id]) => ({ id, title: humanise(sheet), sheet })),
    inputs: keepIn.filter((f) => f.enabled),
    outputs: keepOut.filter((f) => f.enabled),
  };
  const maybeInputs = keepIn.filter((f) => !f.enabled);
  const maybeOutputs = keepOut.filter((f) => !f.enabled);

  const reasons: string[] = [];
  if (config.inputs.length === 0) reasons.push('no input boxes found');
  if (config.inputs.length > 40) reasons.push('more than 40 input boxes');
  const flagged = [...config.inputs, ...config.outputs].filter((f) => f.needsReview).length;
  const all = config.inputs.length + config.outputs.length;
  if (all && flagged / all > 0.3) reasons.push('many labels need a check');
  if (config.outputs.length === 0) reasons.push('no results found');
  const confidence = all ? Math.max(0, 1 - flagged / all) * (reasons.length ? 0.5 : 1) : 0;

  return { config, maybeInputs, maybeOutputs, confidence, lowConfidence: reasons.length > 0, lowConfidenceReasons: reasons };
}

/** Build a field for one specific cell the owner picked in the sheet view (click-to-fix). */
export function makeField(wb: Workbook, ref: string, kind: 'input' | 'output', id: string): InputField | OutputField | null {
  const k = ref.lastIndexOf('!');
  const sh = wb.sheets.find((s) => s.name === ref.slice(0, k));
  const c = sh?.cells.get(ref.slice(k + 1));
  if (!sh || !c) return null;
  const ctx = buildGraph(wb);
  const lab = findLabel(ctx, sh, c);
  if (kind === 'output') return { id, cell: ref, label: lab.label, format: c.numFmt, enabled: true, needsReview: lab.flagged };
  const options = c.validation?.type === 'list' ? c.validation.list : undefined;
  const value = typeof c.value === 'object' ? null : c.value;
  const valueType: InputField['valueType'] = typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string';
  return {
    id,
    cell: ref,
    label: lab.label,
    unit: unitRight(sh, c),
    type: fieldType(c),
    valueType,
    min: c.validation?.min,
    max: c.validation?.max,
    decimals: formatDecimals(c.numFmt),
    default: value,
    required: value !== null && value !== '',
    section: '',
    help: c.note ?? c.validation?.prompt,
    options,
    format: c.numFmt,
    enabled: true,
    needsReview: lab.flagged,
  };
}
