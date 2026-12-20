import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { engine } from '@/lib/engine';
import { readWorkbook } from '@/lib/workbook/read';
import { detect } from '@/lib/detect';
import { runModel } from '@/lib/service';
import { cleanOverrides, describe as desc, directDependents, directPrecedents, findConstants, overrideImpact } from '@/lib/trace';

const dir = join(__dirname, '..', 'fixtures', 'workbooks', 'synthetic');

async function setup(name: string) {
  const bytes = new Uint8Array(readFileSync(join(dir, `${name}.xlsx`)));
  const wb = await readWorkbook(bytes);
  const cfg = detect(wb, name).config;
  return { bytes, wb, cfg };
}

describe('formula trace and fixed values', () => {
  it('traces a result back to its inputs and finds hidden fixed values', async () => {
    const { wb, cfg } = await setup('auto-insurance-premium');
    const main = cfg.outputs.find((o) => o.main) ?? cfg.outputs[0];
    const d = desc(wb, cfg, main.cell);
    expect(d.formula).toMatch(/^=/);
    const pre = directPrecedents(wb, main.cell);
    expect(pre.length).toBeGreaterThan(0);
    // Every precedent lists this cell as a dependent.
    for (const p of pre.slice(0, 3)) expect(directDependents(wb, p.key)).toContain(main.cell);
    const consts = findConstants(wb, cfg);
    expect(consts.length).toBeGreaterThan(0);
    for (const c of consts) {
      expect(cfg.inputs.some((i) => i.enabled && i.cell === c.cell)).toBe(false);
      expect(c.usedBy.length).toBeGreaterThan(0);
    }
  });

  it('overrides change results, never touch inputs, and are validated', async () => {
    const { bytes, wb, cfg } = await setup('auto-insurance-premium');
    const consts = findConstants(wb, cfg);
    const c = consts.find((x) => typeof x.raw === 'number')!;
    const body = Object.fromEntries(cfg.inputs.filter((i) => i.enabled).map((i) => [i.id, i.default]));
    const model = await engine.load(bytes, { formulas: wb.formulas });
    const base = runModel(model, cfg, body);
    const ov = { [c.cell]: (c.raw as number) * 2 };
    const over = runModel(model, { ...cfg, overrides: ov }, body);
    expect(over.outputs.map((o) => o.display)).not.toEqual(base.outputs.map((o) => o.display));
    const clean = cleanOverrides(wb, cfg, { ...ov, 'Nope!A1': 5, [cfg.inputs[0].cell]: 1 });
    expect(Object.keys(clean ?? {})).toEqual([c.cell]);
    const impact = await overrideImpact(bytes, wb, cfg, ov);
    expect(impact.some((i) => i.changed)).toBe(true);
  });
});
