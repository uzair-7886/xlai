import JSZip from 'jszip';
import type { CalcEngine } from '@/lib/engine';
import { functionsIn, type Workbook } from './read';

export type Severity = 'block' | 'warn' | 'info';
export type Finding = { code: string; severity: Severity; message: string; where?: string };
export type Preflight = { ok: boolean; findings: Finding[]; formulaCount: number; unsupportedFunctions: string[] };

const MAX_FORMULAS = 50_000;
// Functions the spike found IronCalc 0.9.1 gets wrong or cannot compute (see spike/README.md).
const KNOWN_WEAK: Record<string, string> = {
  GROUPBY: 'is not supported',
  PIVOTBY: 'is not supported',
};
const ARRAY_INTO_FUNCTION = /(TEXTJOIN|CONCAT)\([^)]*(FILTER|SORTBY|SORT|UNIQUE)\(/i;

export async function preflight(bytes: Uint8Array, wb: Workbook, engine: CalcEngine): Promise<Preflight> {
  const findings: Finding[] = [];
  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files);
  const has = (p: string) => names.some((n) => n.startsWith(p));

  if (has('xl/vbaProject.bin')) findings.push({ code: 'macros', severity: 'warn', message: "Buttons and macros won't run online. Your formulas will." });
  if (has('xl/externalLinks/'))
    findings.push({ code: 'external-links', severity: 'block', message: 'This file uses numbers from another file. Copy them into this file and upload it again.' });
  if (has('xl/pivotTables/') || has('xl/pivotCache/')) findings.push({ code: 'pivot', severity: 'warn', message: "Pivot tables won't work online." });
  if (has('xl/queryTables/') || has('xl/connections.xml')) findings.push({ code: 'power-query', severity: 'warn', message: "Data connections (Power Query) won't work online." });
  if (has('xl/charts/')) findings.push({ code: 'charts', severity: 'info', message: 'Charts are not shown yet.' });
  if (has('xl/media/') || has('xl/drawings/')) findings.push({ code: 'images', severity: 'info', message: 'Pictures are not shown yet.' });

  const wbXml = (await zip.file('xl/workbook.xml')?.async('string')) ?? '';
  if (/<calcPr[^>]*iterate="(1|true)"/.test(wbXml))
    findings.push({ code: 'iterative', severity: 'block', message: 'This file relies on circular (iterative) calculation, which is not supported yet.' });

  const used = new Map<string, string>(); // function -> first cell
  let formulaCount = 0;
  for (const sh of wb.sheets) {
    for (const c of sh.cells.values()) {
      if (!c.formula) continue;
      formulaCount++;
      const where = `Sheet ${sh.name}, cell ${c.address}`;
      for (const fn of functionsIn(c.formula)) if (!used.has(fn)) used.set(fn, where);
      if (/\bTABLE\(/i.test(c.formula)) findings.push({ code: 'data-table', severity: 'warn', message: "What-If data tables won't work online.", where });
      if (ARRAY_INTO_FUNCTION.test(c.formula) && !findings.some((f) => f.code === 'array-into-function'))
        findings.push({ code: 'array-into-function', severity: 'warn', message: 'This formula passes a list produced by FILTER/SORT/UNIQUE into another function, which may give a different result online. Check the Match Check.', where });
      if (!c.hasCached && !findings.some((f) => f.code === 'no-cached'))
        findings.push({ code: 'no-cached', severity: 'warn', message: 'Some results were never calculated in Excel. Open the file in Excel, press Save, and upload it again for a full check.', where });
    }
  }
  if (formulaCount > MAX_FORMULAS) findings.push({ code: 'too-large', severity: 'block', message: 'This file is too large for now. Contact us and we will help.' });
  if (formulaCount === 0) findings.push({ code: 'no-formulas', severity: 'block', message: 'We could not find any formulas in this file, so there is nothing to calculate.' });

  const unsupportedFunctions: string[] = [];
  for (const [fn, where] of used) {
    if (engine.supportsFunction(fn)) {
      if (KNOWN_WEAK[fn]) findings.push({ code: 'weak-function', severity: 'warn', message: `${fn} ${KNOWN_WEAK[fn]}.`, where });
      continue;
    }
    unsupportedFunctions.push(fn);
    findings.push({ code: 'unsupported-function', severity: 'warn', message: `The function ${fn} is not supported yet, so results that depend on it are marked unavailable.`, where });
  }

  return { ok: !findings.some((f) => f.severity === 'block'), findings, formulaCount, unsupportedFunctions };
}
