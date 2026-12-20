import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { engine } from '@/lib/engine';
import { readWorkbook } from '@/lib/workbook/read';
import { detect } from '@/lib/detect';
import { matchCheck } from '@/lib/match-check';

const dir = join(__dirname, '..', 'fixtures', 'workbooks', 'synthetic');
const files = readdirSync(dir).filter((f) => f.endsWith('.xlsx'));

describe('pipeline over the synthetic corpus', () => {
  const stats = { files: 0, inputHit: 0, inputSpec: 0, inputExtra: 0, outHit: 0, outSpec: 0, mainOk: 0, clean: 0 };
  for (const f of files) {
    it(f, async () => {
      const bytes = new Uint8Array(readFileSync(join(dir, f)));
      const wb = await readWorkbook(bytes);
      const m = await engine.load(bytes, { formulas: wb.formulas });
      const mc = matchCheck(wb, m);
      const det = detect(wb, f);
      const side = JSON.parse(readFileSync(join(dir, f.replace('.xlsx', '.cases.json')), 'utf8'));
      const gotIn = new Set(det.config.inputs.map((i) => i.cell));
      const gotOut = new Set(det.config.outputs.map((o) => o.cell));
      const specIn: string[] = side.detection.inputs;
      const specOut: string[] = side.detection.outputs;
      const inHit = specIn.filter((x) => gotIn.has(x)).length;
      const outHit = specOut.filter((x) => gotOut.has(x)).length;
      const extraIn = [...gotIn].filter((x) => !specIn.includes(x));
      stats.files++; stats.inputHit += inHit; stats.inputSpec += specIn.length; stats.inputExtra += extraIn.length;
      stats.outHit += outHit; stats.outSpec += specOut.length;
      if (det.config.outputs.find((o) => o.main)?.cell === side.detection.main) stats.mainOk++;
      if (inHit === specIn.length && extraIn.length === 0) stats.clean++;
      console.log(f.padEnd(34), `match ${mc.matched}/${mc.total}`, `in ${inHit}/${specIn.length} +${extraIn.length}`, `out ${outHit}/${specOut.length}`, `missedIn=[${specIn.filter((x) => !gotIn.has(x)).join(',')}] extraIn=[${extraIn.join(',')}]`);
      expect(mc.total).toBeGreaterThan(0);
    });
  }
  it('summary', () => console.log(JSON.stringify(stats)));
});
