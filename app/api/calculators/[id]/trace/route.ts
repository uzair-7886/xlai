import { handle, ownedCalculator } from '@/lib/api';
import { files, store } from '@/lib/store';
import { readWorkbook } from '@/lib/workbook/read';
import { UserError } from '@/lib/service';
import { cellAt, describe, directDependents, directPrecedents } from '@/lib/trace';

type Ctx = { params: Promise<{ id: string }> };

/** Read-only: one cell's formula, what it uses (precedents) and what uses it (dependents). */
export const GET = handle<Ctx>(async (req, { params }) => {
  const { calc } = await ownedCalculator((await params).id);
  const url = new URL(req.url);
  const version = await store.getVersion(url.searchParams.get('version') ?? '');
  if (!version || version.calculatorId !== calc.id) throw new UserError('Version not found.', 404);
  const cell = url.searchParams.get('cell') ?? '';
  const src = await files.get(`src/${version.id}.xlsx`);
  if (!src) throw new UserError('Original file not found.', 404);
  const wb = await readWorkbook(src);
  if (!cell.includes('!') || cell.length > 120) throw new UserError('Pick a cell first.');
  if (!cellAt(wb, cell)) return Response.json({ cell: describe(wb, version.config, cell), precedents: [], dependents: [] });
  return Response.json({
    cell: describe(wb, version.config, cell),
    precedents: directPrecedents(wb, cell).map((p) => ({ ...describe(wb, version.config, p.key), isRange: p.isRange })),
    dependents: directDependents(wb, cell).map((k) => describe(wb, version.config, k)),
  });
});
