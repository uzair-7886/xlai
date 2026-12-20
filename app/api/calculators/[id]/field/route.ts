import { handle, ownedCalculator, readJson } from '@/lib/api';
import { files, store } from '@/lib/store';
import { readWorkbook } from '@/lib/workbook/read';
import { makeField } from '@/lib/detect';
import { UserError } from '@/lib/service';

type Ctx = { params: Promise<{ id: string }> };

/** Click-to-fix: build a field for a cell the owner tapped. The wizard adds it to its (unsaved) config. */
export const POST = handle<Ctx>(async (req, { params }) => {
  const { calc } = await ownedCalculator((await params).id);
  const { versionId, cell, kind, fieldId } = await readJson<{ versionId: string; cell: string; kind: 'input' | 'output'; fieldId: string }>(req);
  const version = await store.getVersion(versionId);
  if (!version || version.calculatorId !== calc.id) throw new UserError('Version not found.', 404);
  const src = await files.get(`src/${version.id}.xlsx`);
  if (!src) throw new UserError('Original file not found.', 404);
  const wb = await readWorkbook(src);
  const field = makeField(wb, cell, kind === 'output' ? 'output' : 'input', String(fieldId).slice(0, 40));
  if (!field) throw new UserError('That spot has nothing in it.', 422);
  if (kind === 'input' && wb.formulas.has(cell)) throw new UserError('That one is worked out by a formula, so it can only be a result.', 422);
  return Response.json({ field });
});
