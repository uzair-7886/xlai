// Reads a workbook with ExcelJS: the same reader the product will use for metadata and cached values.
import ExcelJS from 'exceljs';
import { fromExcelJs } from './values.mjs';
import { expandRange, colName as colLetters } from './refs.mjs';
import { functionsIn } from './functions.mjs';

/**
 * Returns {
 *   parseMs, sheets: [{name, state, cells: [{row, col, formula?, arrayRef?, value?}]}],
 *   names: [{name, ranges}], formulas: Map<ref, formula>, cached: Map<ref, value>,
 *   spillAnchor: Map<ref, anchorRef>, functions: Set<string>
 * }
 */
export async function readWorkbook(file) {
  const t0 = performance.now();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const parseMs = performance.now() - t0;

  const sheets = [];
  const formulas = new Map();
  const cached = new Map();
  const spillAnchor = new Map();
  const functions = new Set();

  wb.eachSheet((ws) => {
    const cells = [];
    ws.eachRow({ includeEmpty: false }, (row, r) => {
      row.eachCell({ includeEmpty: false }, (cell, c) => {
        const ref = `${ws.name}!${cell.address}`;
        const v = cell.value;
        if (cell.type === ExcelJS.ValueType.Formula) {
          const formula = cell.formula;
          const arrayRef = v && v.shareType === 'array' ? v.ref : null;
          cells.push({ row: r, col: c, formula, arrayRef });
          formulas.set(ref, formula);
          cached.set(ref, fromExcelJs(cell.result));
          for (const fn of functionsIn(formula)) functions.add(fn);
          if (arrayRef) for (const p of expandRange(arrayRef)) spillAnchor.set(`${ws.name}!${colLetters(p.col)}${p.row}`, ref);
        } else {
          cells.push({ row: r, col: c, value: v });
          cached.set(ref, fromExcelJs(v));
        }
      });
    });
    sheets.push({ name: ws.name, state: ws.state, cells });
  });

  return { parseMs, sheets, names: wb.definedNames.model ?? [], formulas, cached, spillAnchor, functions };
}
