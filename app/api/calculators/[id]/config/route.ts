import { z } from 'zod';
import { handle, ownedCalculator, readJson } from '@/lib/api';
import { files, store } from '@/lib/store';
import { engine } from '@/lib/engine';
import { readWorkbook } from '@/lib/workbook/read';
import { matchCheck, scoreAnswers } from '@/lib/match-check';
import { UserError, dropModel, validateConfig } from '@/lib/service';
import { cleanOverrides } from '@/lib/trace';
import type { CalcConfig } from '@/lib/types';

type Ctx = { params: Promise<{ id: string }> };

const Field = z.object({ id: z.string().max(40), cell: z.string().max(120), label: z.string().max(120), enabled: z.boolean() }).passthrough();
const Body = z.object({
  versionId: z.string(),
  config: z.object({
    title: z.string().max(120),
    description: z.string().max(500),
    sections: z.array(z.object({ id: z.string(), title: z.string(), sheet: z.string() })),
    inputs: z.array(Field).max(200),
    outputs: z.array(Field).max(200),
    overrides: z.record(z.string().max(120), z.union([z.number(), z.boolean()])).optional(),
    overridesAt: z.string().max(40).optional(),
  }),
});

/** Save wizard edits. Cells must exist in the version's workbook; the field list is otherwise owner-controlled. */
export const PATCH = handle<Ctx>(async (req, { params }) => {
  const { calc } = await ownedCalculator((await params).id);
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) throw new UserError('Those changes could not be saved.');
  const version = await store.getVersion(parsed.data.versionId);
  if (!version || version.calculatorId !== calc.id || version.status !== 'ready') throw new UserError('Version not found.', 404);
  const cfg = parsed.data.config as unknown as CalcConfig;
  const problem = validateConfig(cfg);
  if (problem) throw new UserError(problem, 422);

  // Re-score the answers-only Match Check with the approved outputs.
  const src = await files.get(`src/${version.id}.xlsx`);
  let matchReport = version.matchReport;
  if (src && matchReport) {
    const wb = await readWorkbook(src);
    const known = new Set(wb.sheets.flatMap((s) => [...s.cells.keys()].map((a) => `${s.name}!${a}`)));
    cfg.overrides = cleanOverrides(wb, cfg, cfg.overrides);
    if (!cfg.overrides) cfg.overridesAt = undefined;
    const bad = [...cfg.inputs, ...cfg.outputs].find((f) => !known.has(f.cell));
    if (bad) throw new UserError(`The cell ${bad.cell} is not in your file.`, 422);
    const model = await engine.load(src, { formulas: wb.formulas });
    matchReport = scoreAnswers(matchReport, wb, model, cfg.outputs.filter((o) => o.enabled).map((o) => o.cell));
  }
  await store.updateVersion(version.id, { config: cfg, matchReport });
  dropModel(version.id);
  if (cfg.title !== calc.title || cfg.description !== calc.description) await store.updateCalculator(calc.id, { title: cfg.title, description: cfg.description });
  return Response.json({ ok: true });
});
