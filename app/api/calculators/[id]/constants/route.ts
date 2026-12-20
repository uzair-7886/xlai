import { z } from 'zod';
import { handle, ownedCalculator, readJson } from '@/lib/api';
import { files, store } from '@/lib/store';
import { readWorkbook } from '@/lib/workbook/read';
import { UserError, dropModel } from '@/lib/service';
import { cleanOverrides, findConstants, overrideImpact } from '@/lib/trace';

type Ctx = { params: Promise<{ id: string }> };

async function load(id: string, versionId: string) {
  const { calc } = await ownedCalculator(id);
  const version = await store.getVersion(versionId);
  if (!version || version.calculatorId !== calc.id || version.status !== 'ready' || !version.config) throw new UserError('Version not found.', 404);
  const src = await files.get(`src/${version.id}.xlsx`);
  if (!src) throw new UserError('Original file not found.', 404);
  return { calc, version, cfg: version.config, src, wb: await readWorkbook(src) };
}

/** Fixed values that feed the shown results, with any overrides already set. */
export const GET = handle<Ctx>(async (req, { params }) => {
  const { cfg, wb } = await load((await params).id, new URL(req.url).searchParams.get('version') ?? '');
  return Response.json({ constants: findConstants(wb, cfg), overrides: cleanOverrides(wb, cfg, cfg.overrides) ?? {}, overridesAt: cfg.overridesAt ?? null });
});

const Body = z.object({ versionId: z.string(), overrides: z.record(z.string().max(120), z.union([z.number(), z.boolean()])) });

/** Replace the overrides. Excel stays the source of truth: the file is never edited, and results are compared before vs after. */
export const PUT = handle<Ctx>(async (req, { params }) => {
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) throw new UserError('Those values could not be read.');
  const { version, cfg, src, wb } = await load((await params).id, parsed.data.versionId);
  const allowed = new Set(findConstants(wb, cfg).map((c) => c.cell));
  const asked = Object.entries(parsed.data.overrides);
  if (asked.some(([k]) => !allowed.has(k))) throw new UserError('One of those cells is not a fixed value used by your results.', 422);
  const clean = cleanOverrides(wb, cfg, parsed.data.overrides);
  if (asked.length !== Object.keys(clean ?? {}).length) throw new UserError('One of those values is not the right kind (use a number).', 422);
  const next = { ...cfg, overrides: clean, overridesAt: clean ? new Date().toISOString() : undefined };
  await store.updateVersion(version.id, { config: next });
  dropModel(version.id);
  const impact = clean ? await overrideImpact(src, wb, next, clean) : [];
  return Response.json({ ok: true, overrides: clean ?? {}, overridesAt: next.overridesAt ?? null, impact });
});
