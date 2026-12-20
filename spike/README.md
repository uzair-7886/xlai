# Engine spike: week 0, gate G0

Throwaway code that answers one question from [docs/04 §2](../docs/04-open-source.md): **which formula engine gives the same answers as Excel?** It is not product code. The product's `CalcEngine` adapter ([docs/08 §3](../docs/08-architecture.md)) gets written in week 2, using what this spike found.

Full numbers: **[spike-report.md](spike-report.md)** (regenerated on every run).

## Findings from the first run (7 Nov 2026)

Corpus: 25 calculators written as code (insurance quotes, mortgage, payroll tax, construction estimates, NPV/IRR, invoicing dates, shipping rate tables, and two deliberately "modern Excel" files). Real Excel (Office 2021, over COM) built each file and recorded its answers for the saved file plus 3 input cases each: 9,715 cell checks per engine.

1. **IronCalc is the clear pick, pending real files.** With one small import workaround (point 2), it matches Excel on 23 of 25 files (92%; G0 needs 85%), on 98.6% of all cell checks, and on 97.3% of the answer cells visitors would see. The two misses are the two files built to exercise newer Excel array features (point 3). HyperFormula matches only 12 of 25.
2. **IronCalc import bug, with a 30-line workaround.** When IronCalc 0.9.1 reads an .xlsx, it inserts Excel's implicit-intersection `@` in front of some range arguments, e.g. `WORKDAY(B3,B11,@Holidays!A2:A12)`. That silently drops the holidays (an invoice due date came out 2 days early), breaks `WORKDAY.INTL`, and breaks `LOOKUP(x, IF(cond, range1, range2), …)`. Typed formulas are fine. The `IronCalc + @-fix` variant re-enters those formulas without the inserted `@`. It fixed 3 files and changed nothing else. This should be reported upstream (MIT project).
3. **IronCalc's remaining gap is newer array features** (Excel 2021+): an array passed into another function (`TEXTJOIN(", ", TRUE, FILTER(…))` gives `#N/IMPL!`), spill references (`A21#`), `XLOOKUP` over inline arrays like `{0,0.05,0.08}` (`#N/A`), and FILTER inside LET. Plain `SORT(UNIQUE(…))` spills correctly. These are rare in the calculators older owners build, but preflight should name them.
4. **HyperFormula is weaker and costs a licence.** Missing: LOOKUP, CONVERT, LET, XMATCH, SORTBY, DOLLAR, FIXED, AVERAGEIFS, RANK.EQ. Wrong on the corpus: `TEXT(x,"#,##0.00")` (gives `2500,##0.00`), `TEXT(date,"dddd")`, `DATEDIF` with lowercase units (`#NUM!`), `INDEX` on a single-row range, `XNPV` (`#VALUE!`), and the common `MATCH(TRUE, INDEX(range>=x,0), 0)` idiom (no match). It also has no boolean literals (the adapter rewrites `TRUE` as `TRUE()`), and loading takes about 10× longer because ExcelJS must parse the file first.
5. **The Match Check tolerance in docs/08 §5 is too strict.** `abs 1e-9` flags floating-point leftovers as differences: a loan balance of 4e-9 vs Excel's 1e-10 after 360 payments (both $0.00), and XIRR solver noise at the 9th digit. That alone accounts for 306 of 9,715 checks (302 balance cells, 4 XIRR) in every engine. Proposal: keep relative 1e-9 and use an **absolute floor of 1e-7** (the report's "practical" rule).
6. **Match Check alone can miss real errors.** Before the @-fix, the invoice file passed Match Check (no holiday fell inside the saved dates) but gave a wrong due date for other inputs. Match Check is necessary but not sufficient. Preflight should also warn on functions and patterns the engine is known to get wrong, maintained from this corpus. The fidelity corpus with input cases belongs in CI (it already is the plan in docs/08 §9).
7. **Speed is a non-issue.** IronCalc loads a workbook in ~3 ms. A calculate request (set inputs, recalculate, read answers) takes 0.2 ms median and 3 ms worst case, against targets of < 300 ms warm and < 2 s cold. The serialized model is ≤ 20 KB and reloads in ~0.5 ms, so the per-version model cache is cheap.
8. **ExcelJS reads Excel's saved values correctly**: 2,430 of 2,430. It is fit for the Match Check side.

Excelize (fallback A) was not run: Go isn't installed here, and IronCalc makes it unnecessary unless the real files say otherwise.

## Run it

Needs Node 20+ and, for the two Excel steps, Windows with desktop Excel.

```sh
cd spike
npm install
npm run corpus:specs      # specs -> build/specs/*.json and fixtures/workbooks/synthetic/*.cases.json
npm run corpus:build      # Excel builds fixtures/workbooks/synthetic/*.xlsx
npm run corpus:expected   # Excel records its answers -> *.expected.tsv (skips files already up to date)
npm run spike             # engines vs Excel -> spike-report.md and results/spike-results.json
npm run spike -- loan-emi mortgage-amortization   # just some files
```

The built workbooks and Excel's answers are committed under `fixtures/workbooks/synthetic/`, so `npm install && npm run spike` works on any machine, including Mac, Linux and CI, without Excel.

## Adding the 25 real calculators (the actual G0)

See [fixtures/workbooks/private/README.md](../fixtures/workbooks/private/README.md). In short: drop the files into `fixtures/workbooks/private/` (git-ignored), then run `npm run corpus:cases`, `npm run corpus:expected` and `npm run spike`. `corpus:cases` finds the input cells automatically. On two copies of corpus files it found every intended input (6/6 and 13/13).

## Layout

| Path | What |
|---|---|
| `src/corpus/specs/*.mjs` | The 25 calculators as code (labels, input boxes, formulas, dropdowns, names, protection, 3 input cases) |
| `src/corpus/write-specs.mjs` | Specs → JSON for Excel, plus `<name>.cases.json` sidecars |
| `src/corpus/make-cases.mjs` | Auto-generates `<name>.cases.json` for real files |
| `excel/build-workbooks.ps1` | Excel (COM) builds each workbook from its JSON |
| `excel/compute-expected.ps1` | Excel (COM) records every formula/spilled cell for the saved file and each case |
| `src/engines/*.mjs` | IronCalc (plain and with the @-fix), HyperFormula (fed by ExcelJS), Excelize stub |
| `src/run.mjs`, `src/report.mjs` | Scoring, timing, cause analysis, report |

## Next steps

- [ ] Collect the 25 real calculators and re-run. That run is G0.
- [ ] Open IronCalc issues: (a) xlsx import inserts `@` before range arguments; (b) `XLOOKUP` over inline arrays returns `#N/A`; (c) arrays passed into functions return `#N/IMPL!`; (d) spill references `A1#`.
- [ ] Decide the Match Check tolerance (finding 5) and update docs/08 §5.
- [ ] Week 2: port `src/engines/ironcalc.mjs` (+ the @-fix) into `lib/engine/` behind `CalcEngine`, and move the corpus runner into the vitest fidelity suite.
