import { handle, ownedCalculator } from '@/lib/api';
import { files, store } from '@/lib/store';
import { readWorkbook } from '@/lib/workbook/read';
import { formatValue } from '@/lib/format';
import { UserError } from '@/lib/service';
import { colLetters } from '@/lib/engine/ironcalc';

type Ctx = { params: Promise<{ id: string }> };
const MAX_ROWS = 150;
const MAX_COLS = 26;

/** Read-only grid of one sheet for the click-to-fix view: shown values and light styles, never formulas. */
export const GET = handle<Ctx>(async (req, { params }) => {
  const { calc } = await ownedCalculator((await params).id);
  const url = new URL(req.url);
  const version = await store.getVersion(url.searchParams.get('version') ?? '');
  if (!version || version.calculatorId !== calc.id) throw new UserError('Version not found.', 404);
  const src = await files.get(`src/${version.id}.xlsx`);
  if (!src) throw new UserError('Original file not found.', 404);
  const wb = await readWorkbook(src);
  const sheets = wb.sheets.map((s) => ({ name: s.name, hidden: s.hidden }));
  const sheet = wb.sheets.find((s) => s.name === url.searchParams.get('name')) ?? wb.sheets.find((s) => !s.hidden) ?? wb.sheets[0];
  const rows = Math.min(sheet.maxRow, MAX_ROWS);
  const cols = Math.min(sheet.maxCol, MAX_COLS);
  const cells: Record<string, { v: string; b?: 1; f?: string; k?: 'f' }> = {};
  for (const c of sheet.cells.values()) {
    if (c.row > rows || c.col > cols) continue;
    const v = c.value === null ? '' : formatValue(c.value, c.numFmt);
    if (!v && !c.fill) continue;
    cells[c.address] = { v, ...(c.bold ? { b: 1 as const } : {}), ...(c.fill ? { f: c.fill } : {}), ...(c.formula ? { k: 'f' as const } : {}) };
  }
  return Response.json({ sheets, sheet: sheet.name, rows, cols, colNames: Array.from({ length: cols }, (_, i) => colLetters(i + 1)), truncated: sheet.maxRow > rows || sheet.maxCol > cols, cells });
});
