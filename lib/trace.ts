// Read-only formula tracing and "fixed values" (assumptions) discovery over the owner's workbook.
import { colLetters } from '@/lib/engine/ironcalc';
import { engine } from '@/lib/engine';
import { refsIn, type Ref } from '@/lib/detect';
import { formatValue } from '@/lib/format';
import type { Cell, Sheet, Workbook } from '@/lib/workbook/read';
import type { CalcConfig } from '@/lib/types';

export type Role = 'input' | 'output' | 'constant' | 'formula' | 'empty';
export type TraceRef = { cell: string; label: string; role: Role; display: string; formula?: string };

const MAX_EXPAND = 60;
const MAX_LIST = 200;

const split = (key: string) => { const k = key.lastIndexOf('!'); return { sheet: key.slice(0, k), addr: key.slice(k + 1) }; };
const sheetOf = (wb: Workbook, name: string): Sheet | undefined => wb.sheets.find((s) => s.name === name);
export const cellAt = (wb: Workbook, key: string): Cell | undefined => { const { sheet, addr } = split(key); return sheetOf(wb, sheet)?.cells.get(addr); };
const nameMap = (wb: Workbook) => new Map(wb.names.map((n) => [n.name.toUpperCase(), n.ref]));

/** Direct references of a formula cell. isRange = a multi-cell range (a table), not a single parameter. */
function refsOfCell(wb: Workbook, key: string): Ref[] {
  const c = cellAt(wb, key);
  if (!c?.formula) return [];
  return refsIn(c.formula, split(key).sheet, nameMap(wb));
}

function expand(wb: Workbook, r: Ref): string[] {
  const sh = sheetOf(wb, r.sheet);
  if (!sh) return [];
  if (!r.isRange || (r.r0 === r.r1 && r.c0 === r.c1)) return [`${r.sheet}!${colLetters(r.c0)}${r.r0}`];
  const out: string[] = [];
  for (const c of sh.cells.values()) {
    if (c.row >= r.r0 && c.row <= r.r1 && c.col >= r.c0 && c.col <= r.c1 && (c.formula || c.value !== null)) {
      out.push(`${r.sheet}!${c.address}`);
      if (out.length >= MAX_EXPAND) break;
    }
  }
  return out;
}

export function directPrecedents(wb: Workbook, key: string): Array<{ key: string; isRange: boolean }> {
  const seen = new Map<string, boolean>();
  for (const r of refsOfCell(wb, key)) {
    const multi = r.isRange && (r.r0 !== r.r1 || r.c0 !== r.c1);
    for (const k of expand(wb, r)) if (k !== key && !seen.has(k)) seen.set(k, multi);
  }
  return [...seen].map(([k, isRange]) => ({ key: k, isRange }));
}

export function directDependents(wb: Workbook, key: string): string[] {
  const { sheet, addr } = split(key);
  const here = sheetOf(wb, sheet)?.cells.get(addr);
  if (!here) return [];
  const out: string[] = [];
  for (const sh of wb.sheets) {
    for (const c of sh.cells.values()) {
      if (!c.formula) continue;
      const k = `${sh.name}!${c.address}`;
      if (k === key) continue;
      if (refsOfCell(wb, k).some((r) => r.sheet === sheet && here.row >= r.r0 && here.row <= r.r1 && here.col >= r.c0 && here.col <= r.c1)) out.push(k);
      if (out.length >= 40) return out;
    }
  }
  return out;
}

/** A human label from the nearest text cell to the left (or above). */
export function labelFor(wb: Workbook, key: string): string {
  const { sheet, addr } = split(key);
  const sh = sheetOf(wb, sheet);
  const c = sh?.cells.get(addr);
  if (!sh || !c) return addr;
  const text = (r: number, col: number) => { const x = sh.cells.get(`${colLetters(col)}${r}`); return x && !x.formula && typeof x.value === 'string' && x.value.trim() ? x.value.trim().replace(/[:*]+$/, '') : undefined; };
  for (let col = c.col - 1; col >= Math.max(1, c.col - 3); col--) { const t = text(c.row, col); if (t) return t.slice(0, 60); }
  const up = c.row > 1 ? text(c.row - 1, c.col) : undefined;
  return up ? up.slice(0, 60) : addr;
}

export function roleOf(wb: Workbook, cfg: CalcConfig | undefined, key: string): Role {
  if (cfg?.inputs.some((i) => i.enabled && i.cell === key)) return 'input';
  if (cfg?.outputs.some((o) => o.enabled && o.cell === key)) return 'output';
  const c = cellAt(wb, key);
  if (!c) return 'empty';
  if (c.formula) return 'formula';
  return c.value === null || c.value === '' ? 'empty' : 'constant';
}

export function describe(wb: Workbook, cfg: CalcConfig | undefined, key: string): TraceRef {
  const c = cellAt(wb, key);
  const fieldLabel = cfg?.inputs.find((i) => i.cell === key)?.label ?? cfg?.outputs.find((o) => o.cell === key)?.label;
  return {
    cell: key,
    label: fieldLabel ?? labelFor(wb, key),
    role: roleOf(wb, cfg, key),
    display: c && c.value !== null ? formatValue(c.value, c.numFmt) : '',
    ...(c?.formula ? { formula: `=${c.formula}` } : {}),
  };
}

// ---------- fixed values (assumptions) ----------
export type Constant = { cell: string; label: string; raw: number | string | boolean; display: string; percent: boolean; usedBy: string[] };

/** Fixed cells that feed a shown result but are not shown inputs, e.g. a rate or a base fee. Tables (ranges) are left to Excel. */
export function findConstants(wb: Workbook, cfg: CalcConfig): Constant[] {
  const enabledIn = new Set(cfg.inputs.filter((i) => i.enabled).map((i) => i.cell));
  const leaves = new Map<string, Set<string>>();
  for (const o of cfg.outputs.filter((x) => x.enabled)) {
    const seen = new Set<string>([o.cell]);
    const stack = [o.cell];
    while (stack.length && seen.size < 5000) {
      const k = stack.pop()!;
      for (const p of directPrecedents(wb, k)) {
        if (seen.has(p.key)) continue;
        const c = cellAt(wb, p.key);
        if (c?.formula) { seen.add(p.key); stack.push(p.key); continue; }
        if (p.isRange || enabledIn.has(p.key)) continue;
        if (!c || (typeof c.value !== 'number' && typeof c.value !== 'boolean')) continue;
        seen.add(p.key);
        if (!leaves.has(p.key)) leaves.set(p.key, new Set());
        leaves.get(p.key)!.add(o.label);
      }
    }
  }
  const out: Constant[] = [];
  for (const [key, used] of leaves) {
    const c = cellAt(wb, key)!;
    out.push({ cell: key, label: labelFor(wb, key), raw: c.value as number | boolean, display: formatValue(c.value, c.numFmt), percent: !!c.numFmt && c.numFmt.includes('%'), usedBy: [...used] });
  }
  return out.sort((a, b) => b.usedBy.length - a.usedBy.length || a.cell.localeCompare(b.cell)).slice(0, MAX_LIST);
}

/** Keep only overrides that still point at a fixed (non-formula, non-input) cell with a matching value type. */
export function cleanOverrides(wb: Workbook, cfg: CalcConfig, ov: Record<string, unknown> | undefined): Record<string, number | string | boolean> | undefined {
  if (!ov) return undefined;
  const enabledIn = new Set(cfg.inputs.filter((i) => i.enabled).map((i) => i.cell));
  const out: Record<string, number | string | boolean> = {};
  for (const [k, v] of Object.entries(ov)) {
    const c = cellAt(wb, k);
    if (!c || c.formula || enabledIn.has(k)) continue;
    if (typeof c.value === 'number' && typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof c.value === 'boolean' && typeof v === 'boolean') out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

export type Impact = Array<{ label: string; before: string; after: string; changed: boolean }>;

/** Shown results with the file's own values vs. with the overrides, at the file's saved input values. */
export async function overrideImpact(src: Uint8Array, wb: Workbook, cfg: CalcConfig, overrides: Record<string, number | string | boolean>): Promise<Impact> {
  const outs = cfg.outputs.filter((o) => o.enabled);
  const model = await engine.load(src, { formulas: wb.formulas });
  const read = () => outs.map((o) => { const { sheet, addr } = split(o.cell); return formatValue(model.getValue(sheet, addr), o.format); });
  model.evaluate();
  const before = read();
  for (const [k, v] of Object.entries(overrides)) { const { sheet, addr } = split(k); model.setValue(sheet, addr, v); }
  model.evaluate();
  const after = read();
  return outs.map((o, i) => ({ label: o.label, before: before[i], after: after[i], changed: before[i] !== after[i] }));
}
