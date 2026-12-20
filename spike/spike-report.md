# Engine spike report: gate G0

Generated 2026-11-07 10:29 UTC by `npm run spike` (see [README](README.md)). Plan: [docs/04 §2](../docs/04-open-source.md), [docs/09 week 0](../docs/09-build-plan.md).

**Corpus:** 25 workbooks (25 synthetic), 2,430 formula cells, 75 input cases. 9,715 cell checks per engine.
**Ground truth:** values computed by Microsoft Excel 16.0 build 20326 (Office Professional Plus 2021) over COM, for the file as saved and after each input case.
**Machine:** Intel(R) Core(TM) i5-14500HX, Windows_NT 10.0.26200, Node v24.21.0.

## Verdict

G0 rule: an engine passes when **≥ 85% of files** have **≥ 99% of formula-cell checks** matching Excel. Text, true/false and errors must match exactly. Numbers are scored two ways:

- **strict**: the Match Check rule as written in docs/08 §5, `|a−b| ≤ max(1e-9, 1e-9·|b|)`.
- **practical**: the same relative 1e-9 with an absolute floor of 1e-7, so floating-point leftovers (a loan balance of 4e-9 vs 1e-10, both $0.00) and iterative-solver noise (XIRR) don't count as differences.

Each cell below reads strict / practical.

| Engine | Version | Licence | Files ≥ 99% | Files 100% | Cell checks matched | Answer cells matched | G0 |
|---|---|---|---|---|---|---|---|
| **IronCalc** | 0.9.1 | MIT OR Apache-2.0 | 18 / 20 of 25 | 18 / 20 | 95.33% / 98.48% | 95.52% / 95.99% | ❌ fail / ❌ fail |
| **IronCalc + @-fix** | 0.9.1 | MIT OR Apache-2.0 | 21 / 23 of 25 | 21 / 23 | 95.48% / 98.63% | 96.82% / 97.29% | ❌ fail / ✅ pass |
| **HyperFormula** | 3.5.0 | GPL-3.0 or commercial | 11 / 12 of 25 | 11 / 12 | 93.14% / 96.29% | 79.25% / 79.72% | ❌ fail / ❌ fail |
| Excelize | — | BSD-3-Clause | not run | — | — | — | Go toolchain not installed; the Excelize CLI was not built |

> **Caveat:** this corpus is self-built (written as code in `spike/src/corpus/specs/`, built and calculated by real Excel). It covers the formula styles the target customers use, but it is not their files. G0 is only formally met once the same run passes on the 25 real calculators collected in week 0. Drop them into `fixtures/workbooks/private/` and re-run (see the README).

## Speed

| Engine | Load (median) | First full evaluation (median) | Calculate request (median / max) |
|---|---|---|---|
| IronCalc | 2.88 ms | 0.25 ms | 0.20 ms / 2.62 ms |
| IronCalc + @-fix | 3.14 ms | 0.19 ms | 0.19 ms / 3.13 ms |
| HyperFormula | 32 ms (incl. ExcelJS parse) | 0.00 ms (done during load) | 1.76 ms / 74 ms |

"Calculate request" = set every input, recalculate, read the answers (what `POST /api/c/:slug/calculate` does). IronCalc's serialized model (for the per-version model cache) is at most 20.1 KB here and deserializes in a median 0.45 ms, so a cold calculator start costs about a millisecond on top of fetching the bytes. Target from docs/05 §5: < 300 ms warm, < 2 s cold.

## Per-file results

Percent of formula-cell checks matching Excel (saved file + every input case), strict rule; the practical score is in brackets where it differs. ✅ = 100%, ⚠ = ≥ 99%, ❌ = below.

| Workbook | Area | Formula cells | Cases | IronCalc | IronCalc + @-fix | HyperFormula |
|---|---|---|---|---|---|---|
| auto-insurance-premium | insurance | 11 | 3 | ✅ 100.00% | ✅ 100.00% | ✅ 100.00% |
| beam-deflection | engineering | 14 | 3 | ✅ 100.00% | ✅ 100.00% | ❌ 92.86% |
| bmi-calories | health | 9 | 3 | ✅ 100.00% | ✅ 100.00% | ❌ 44.44% |
| break-even | business | 13 | 3 | ✅ 100.00% | ✅ 100.00% | ✅ 100.00% |
| concrete-volume | construction | 11 | 3 | ✅ 100.00% | ✅ 100.00% | ❌ 27.27% |
| construction-estimate | construction | 21 | 3 | ✅ 100.00% | ✅ 100.00% | ✅ 100.00% |
| depreciation-schedule | accounting | 44 | 3 | ✅ 100.00% | ✅ 100.00% | ❌ 97.73% |
| employee-leave | hr | 13 | 3 | ❌ 92.31% | ✅ 100.00% | ❌ 46.15% |
| fx-transfer-quote | pricing | 17 | 3 | ✅ 100.00% | ✅ 100.00% | ❌ 91.18% |
| gpa-calculator | education | 23 | 3 | ✅ 100.00% | ✅ 100.00% | ✅ 100.00% |
| investment-npv-irr | finance | 52 | 3 | ❌ 98.08% (✅ 100.00%) | ❌ 98.08% (✅ 100.00%) | ❌ 94.23% (❌ 96.15%) |
| invoice-due-dates | accounting | 16 | 3 | ❌ 89.06% | ✅ 100.00% | ❌ 75.00% |
| loan-comparison-modern | finance | 19 | 3 | ❌ 85.53% | ❌ 85.53% | ❌ 21.05% |
| loan-emi | finance | 7 | 3 | ✅ 100.00% | ✅ 100.00% | ✅ 100.00% |
| mortgage-amortization | finance | 1,810 | 3 | ❌ 95.83% (✅ 100.00%) | ❌ 95.83% (✅ 100.00%) | ❌ 95.83% (✅ 100.00%) |
| payroll-take-home | accounting | 12 | 3 | ❌ 91.67% | ✅ 100.00% | ❌ 75.00% |
| pricing-quote | pricing | 27 | 3 | ✅ 100.00% | ✅ 100.00% | ❌ 81.48% |
| recipe-costing | food | 31 | 3 | ✅ 100.00% | ✅ 100.00% | ✅ 100.00% |
| rental-property-roi | real-estate | 14 | 3 | ✅ 100.00% | ✅ 100.00% | ✅ 100.00% |
| retirement-savings | finance | 12 | 3 | ✅ 100.00% | ✅ 100.00% | ✅ 100.00% |
| sales-commission | sales | 10 | 3 | ✅ 100.00% | ✅ 100.00% | ❌ 80.00% |
| sales-dashboard-dynamic | analytics | 90 | 3 | ❌ 65.63% | ❌ 65.63% | ❌ 60.00% |
| shipping-rate | logistics | 11 | 3 | ✅ 100.00% | ✅ 100.00% | ✅ 100.00% |
| solar-savings | energy | 136 | 3 | ✅ 100.00% | ✅ 100.00% | ✅ 100.00% |
| term-life-quote | insurance | 7 | 3 | ✅ 100.00% | ✅ 100.00% | ✅ 100.00% |

## Why cells differ

### IronCalc

454 of 9,715 checks differ.

| Cause | Checks |
|---|---|
| precision | 306 |
| wrong value | 117 |
| operator: # (spill reference) | 20 |
| engine: not implemented (#N/IMPL!) | 11 |

<details><summary>Differing cells (one row per cell; spilled cells after formula cells; up to 8 per file)</summary>

| Workbook | Cell | Cases | Formula | Excel (first case) | Engine | Cause |
|---|---|---|---|---|---|---|
| employee-leave | Service!B20 | 0,1,2,3 | `WORKDAY.INTL(B6,1,B13,Holidays!$A$2:$A$9)` | 46398 | #VALUE! | wrong value |
| investment-npv-irr | Project!B23 | 0,1,2,3 | `XIRR(C7:C17,B7:B17)` | 0.196787506342 | 0.196787507546 | precision |
| invoice-due-dates | Invoice!B12 | 2 | `IF(B8="Yes",WORKDAY(B3,B11,Holidays!$A$2:$A$12),B3+B11)` | 46394 | 46392 | wrong value |
| invoice-due-dates | Invoice!B13 | 2 | `TEXT(B12,"dddd")` | "Thursday" | "Tuesday" | wrong value |
| invoice-due-dates | Invoice!B14 | 2 | `MAX(0,B6-B12)` | 13 | 15 | wrong value |
| invoice-due-dates | Invoice!B22 | 2 | `YEARFRAC(B3,B12,1)` | 0.0630136986301 | 0.0575342465753 | wrong value |
| invoice-due-dates | Invoice!B23 | 2 | `DAY(B12)` | 7 | 5 | wrong value |
| invoice-due-dates | Invoice!B24 | 2 | `WEEKDAY(B12,2)` | 4 | 2 | wrong value |
| invoice-due-dates | Invoice!B26 | 2 | `EDATE(B12,3)` | 46484 | 46482 | wrong value |
| loan-comparison-modern | Compare!B11 | 0,1,2,3 | `_xlfn.TEXTJOIN(" > ",TRUE,_xlfn.SORTBY(B4:B6,I4:I6,1))` | "Online Lender > First Bank > Credit Union" | #N/IMPL! | engine: not implemented (#N/IMPL!) |
| loan-comparison-modern | Compare!B12 | 0,1,2 | `_xlfn.TEXTJOIN(", ",TRUE,_xlfn._xlws.FILTER(B4:B6,G4:G6<=B15,"None"))` | "First Bank, Credit Union" | #N/IMPL! | engine: not implemented (#N/IMPL!) |
| loan-comparison-modern | Compare!B16 | 0,1,2,3 | `_xlfn.XLOOKUP(MIN(D4:D6),{0,0.05,0.08,0.12},{"Excellent","Good","Fair…` | "Good" | #N/A | wrong value |
| mortgage-amortization | Schedule!E182 | 1 | `MAX(0,E181-D182)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E183 | 1 | `MAX(0,E182-D183)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E184 | 1 | `MAX(0,E183-D184)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E185 | 1 | `MAX(0,E184-D185)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E186 | 1 | `MAX(0,E185-D186)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E187 | 1 | `MAX(0,E186-D187)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E188 | 1 | `MAX(0,E187-D188)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E189 | 1 | `MAX(0,E188-D189)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| payroll-take-home | Paycheck!B22 | 0,1,2,3 | `LOOKUP(B13,IF(B4="Single",Brackets!$A$5:$A$11,Brackets!$B$5:$B$11),Br…` | 0.22 | #VALUE! | wrong value |
| sales-dashboard-dynamic | Dashboard!F4 | 0,1,2 | `IFERROR(_xlfn.LET(_xlpm.f,_xlfn._xlws.SORT(_xlfn._xlws.FILTER(Data!B2…` | "Emery" | "None" | wrong value |
| sales-dashboard-dynamic | Dashboard!B17 | 0,1,2,3 | `_xlfn.RANK.EQ(B7,_xlfn.ANCHORARRAY(C21))` | 3 | #N/A | operator: # (spill reference) |
| sales-dashboard-dynamic | Dashboard!C21 | 0,1,2,3 | `SUMIFS(Data!F2:F41,Data!A2:A41,_xlfn.ANCHORARRAY(A21))` | 76749 | 0 | operator: # (spill reference) |
| sales-dashboard-dynamic | Dashboard!B26 | 0,1,2,3 | `_xlfn.TEXTJOIN(", ",TRUE,_xlfn._xlws.SORT(_xlfn.UNIQUE(_xlfn._xlws.FI…` | "Avery, Blake, Casey, Emery, Finley, Jordan" | #N/IMPL! | engine: not implemented (#N/IMPL!) |
| sales-dashboard-dynamic | Dashboard!B29 | 0,1,2,3 | `_xlfn.LET(_xlpm.p,_xlfn._xlws.SORT(_xlfn.UNIQUE(Data!C2:C41)),_xlpm.r…` | "Pro" | #VALUE! | wrong value |
| sales-dashboard-dynamic | Dashboard!G4 (spill) | 0,1,2,3 | `IFERROR(_xlfn.LET(_xlpm.f,_xlfn._xlws.SORT(_xlfn._xlws.FILTER(Data!B2…` | "Pro" | (empty) | wrong value |
| sales-dashboard-dynamic | Dashboard!H4 (spill) | 0,1,2,3 | `IFERROR(_xlfn.LET(_xlpm.f,_xlfn._xlws.SORT(_xlfn._xlws.FILTER(Data!B2…` | 66 | (empty) | wrong value |
| sales-dashboard-dynamic | Dashboard!I4 (spill) | 0,1,2,3 | `IFERROR(_xlfn.LET(_xlpm.f,_xlfn._xlws.SORT(_xlfn._xlws.FILTER(Data!B2…` | 149 | (empty) | wrong value |

</details>

### IronCalc + @-fix

439 of 9,715 checks differ.

| Cause | Checks |
|---|---|
| precision | 306 |
| wrong value | 102 |
| operator: # (spill reference) | 20 |
| engine: not implemented (#N/IMPL!) | 11 |

Formulas re-entered by the @-fix (3): employee-leave: Service!B20; invoice-due-dates: Invoice!B12; payroll-take-home: Paycheck!B22.

<details><summary>Differing cells (one row per cell; spilled cells after formula cells; up to 8 per file)</summary>

| Workbook | Cell | Cases | Formula | Excel (first case) | Engine | Cause |
|---|---|---|---|---|---|---|
| investment-npv-irr | Project!B23 | 0,1,2,3 | `XIRR(C7:C17,B7:B17)` | 0.196787506342 | 0.196787507546 | precision |
| loan-comparison-modern | Compare!B11 | 0,1,2,3 | `_xlfn.TEXTJOIN(" > ",TRUE,_xlfn.SORTBY(B4:B6,I4:I6,1))` | "Online Lender > First Bank > Credit Union" | #N/IMPL! | engine: not implemented (#N/IMPL!) |
| loan-comparison-modern | Compare!B12 | 0,1,2 | `_xlfn.TEXTJOIN(", ",TRUE,_xlfn._xlws.FILTER(B4:B6,G4:G6<=B15,"None"))` | "First Bank, Credit Union" | #N/IMPL! | engine: not implemented (#N/IMPL!) |
| loan-comparison-modern | Compare!B16 | 0,1,2,3 | `_xlfn.XLOOKUP(MIN(D4:D6),{0,0.05,0.08,0.12},{"Excellent","Good","Fair…` | "Good" | #N/A | wrong value |
| mortgage-amortization | Schedule!E182 | 1 | `MAX(0,E181-D182)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E183 | 1 | `MAX(0,E182-D183)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E184 | 1 | `MAX(0,E183-D184)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E185 | 1 | `MAX(0,E184-D185)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E186 | 1 | `MAX(0,E185-D186)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E187 | 1 | `MAX(0,E186-D187)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E188 | 1 | `MAX(0,E187-D188)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| mortgage-amortization | Schedule!E189 | 1 | `MAX(0,E188-D189)` | 1.23691279441e-10 | 4.29145075032e-9 | precision |
| sales-dashboard-dynamic | Dashboard!F4 | 0,1,2 | `IFERROR(_xlfn.LET(_xlpm.f,_xlfn._xlws.SORT(_xlfn._xlws.FILTER(Data!B2…` | "Emery" | "None" | wrong value |
| sales-dashboard-dynamic | Dashboard!B17 | 0,1,2,3 | `_xlfn.RANK.EQ(B7,_xlfn.ANCHORARRAY(C21))` | 3 | #N/A | operator: # (spill reference) |
| sales-dashboard-dynamic | Dashboard!C21 | 0,1,2,3 | `SUMIFS(Data!F2:F41,Data!A2:A41,_xlfn.ANCHORARRAY(A21))` | 76749 | 0 | operator: # (spill reference) |
| sales-dashboard-dynamic | Dashboard!B26 | 0,1,2,3 | `_xlfn.TEXTJOIN(", ",TRUE,_xlfn._xlws.SORT(_xlfn.UNIQUE(_xlfn._xlws.FI…` | "Avery, Blake, Casey, Emery, Finley, Jordan" | #N/IMPL! | engine: not implemented (#N/IMPL!) |
| sales-dashboard-dynamic | Dashboard!B29 | 0,1,2,3 | `_xlfn.LET(_xlpm.p,_xlfn._xlws.SORT(_xlfn.UNIQUE(Data!C2:C41)),_xlpm.r…` | "Pro" | #VALUE! | wrong value |
| sales-dashboard-dynamic | Dashboard!G4 (spill) | 0,1,2,3 | `IFERROR(_xlfn.LET(_xlpm.f,_xlfn._xlws.SORT(_xlfn._xlws.FILTER(Data!B2…` | "Pro" | (empty) | wrong value |
| sales-dashboard-dynamic | Dashboard!H4 (spill) | 0,1,2,3 | `IFERROR(_xlfn.LET(_xlpm.f,_xlfn._xlws.SORT(_xlfn._xlws.FILTER(Data!B2…` | 66 | (empty) | wrong value |
| sales-dashboard-dynamic | Dashboard!I4 (spill) | 0,1,2,3 | `IFERROR(_xlfn.LET(_xlpm.f,_xlfn._xlws.SORT(_xlfn._xlws.FILTER(Data!B2…` | 149 | (empty) | wrong value |

</details>

### HyperFormula

666 of 9,715 checks differ.

| Cause | Checks |
|---|---|
| precision | 306 |
| wrong value | 115 |
| unsupported: LET | 85 |
| downstream of unsupported function | 82 |
| unsupported: CONVERT | 16 |
| unsupported: LOOKUP | 16 |
| operator: # (spill reference) | 16 |
| unsupported: LET, XMATCH | 8 |
| unsupported: XMATCH | 4 |
| unsupported: SORTBY | 4 |
| unsupported: DOLLAR | 4 |
| unsupported: AVERAGEIFS | 4 |
| unsupported: RANK.EQ | 4 |
| unsupported: FIXED | 2 |

Functions used by the corpus that HyperFormula does not recognise: **AVERAGEIFS, CONVERT, DOLLAR, FIXED, LET, LOOKUP, RANK.EQ, SORTBY, XMATCH**.

<details><summary>Differing cells (one row per cell; spilled cells after formula cells; up to 8 per file)</summary>

| Workbook | Cell | Cases | Formula | Excel (first case) | Engine | Cause |
|---|---|---|---|---|---|---|
| beam-deflection | Beam!B24 | 0,1,2,3 | `CONVERT(B5,"m","ft")` | 19.6850393701 | #NAME? | unsupported: CONVERT |
| bmi-calories | Health!B17 | 0,1,2,3 | `_xlfn.TEXTJOIN(" ",TRUE,"BMI",TEXT(B12,"0.0"),"("&LOWER(B13)&");","ab…` | "BMI 25.9 (overweight); about 2,660 kcal/day" | "BMI 25.9 (overweight); about 2660,##0 kcal/day" | wrong value |
| bmi-calories | Health!B10 | 1,3 | `IF(B3="Metric",B4,CONVERT(B4,"lbm","kg"))` | 69.85322498 | #NAME? | unsupported: CONVERT |
| bmi-calories | Health!B11 | 1,3 | `IF(B3="Metric",B5/100,CONVERT(B5,"in","m"))` | 1.6256 | #NAME? | unsupported: CONVERT |
| bmi-calories | Health!B12 | 1,3 | `ROUND(B10/B11^2,1)` | 26.4 | #NAME? | downstream of unsupported function |
| bmi-calories | Health!B13 | 1,3 | `_xlfn.IFS(B12<18.5,"Underweight",B12<25,"Healthy weight",B12<30,"Over…` | "Overweight" | #NAME? | downstream of unsupported function |
| bmi-calories | Health!B14 | 1,3 | `ROUND(10*B10+6.25*B11*100-5*B6+IF(B7="Male",5,-161),0)` | 1409 | #NAME? | downstream of unsupported function |
| bmi-calories | Health!B15 | 1,3 | `ROUND(B14*VLOOKUP(B8,Factors!$A$2:$B$6,2,FALSE),-1)` | 2430 | #NAME? | downstream of unsupported function |
| bmi-calories | Health!B16 | 1,3 | `TEXT(18.5*B11^2,"0.0")&" - "&TEXT(24.9*B11^2,"0.0")` | "48.9 - 65.8" | #NAME? | downstream of unsupported function |
| concrete-volume | Concrete!B15 | 0,1,2,3 | `CONVERT(B13,"ft3","m3")` | 2.0199350569 | #NAME? | unsupported: CONVERT |
| concrete-volume | Concrete!B16 | 0,1,2,3 | `LOOKUP(B8,{40,60,80},{0.3,0.45,0.6})` | 0.6 | #NAME? | unsupported: LOOKUP |
| concrete-volume | Concrete!B17 | 0,1,2,3 | `ROUNDUP(B13/B16,0)` | 119 | #NAME? | downstream of unsupported function |
| concrete-volume | Concrete!B18 | 0,1,2,3 | `B17*B9` | 771.12 | #NAME? | downstream of unsupported function |
| concrete-volume | Concrete!B20 | 0,1,2,3 | `IF(B18<=B19,"Bags","Ready-mix")` | "Ready-mix" | #NAME? | downstream of unsupported function |
| concrete-volume | Concrete!B21 | 0,1,2,3 | `MIN(B18,B19)` | 453.75 | #NAME? | downstream of unsupported function |
| concrete-volume | Concrete!B22 | 0,1,2,3 | `B17*B8` | 9520 | #NAME? | downstream of unsupported function |
| concrete-volume | Concrete!B23 | 0,1,2,3 | `CONVERT(B22,"lbm","kg")` | 4318.1993624 | #NAME? | unsupported: CONVERT |
| depreciation-schedule | Depreciation!B25 | 0,1,2,3 | `IFERROR(MATCH(TRUE,INDEX(D10:D19<B3/2,0),0),"-")` | 3 | "-" | wrong value |
| employee-leave | Service!B11 | 0,1,2,3 | `DATEDIF(B3,B4,"y")` | 8 | #NUM! | wrong value |
| employee-leave | Service!B12 | 0,1,2,3 | `DATEDIF(B3,B4,"y")&" years, "&DATEDIF(B3,B4,"ym")&" months"` | "8 years, 7 months" | #NUM! | wrong value |
| employee-leave | Service!B16 | 0,1,2,3 | `IF(B11>=10,5,IF(B11>=5,3,0))` | 3 | #NUM! | wrong value |
| employee-leave | Service!B17 | 0,1,2,3 | `B8+B16-B9` | 16 | #NUM! | wrong value |
| employee-leave | Service!B18 | 0,1,2,3 | `B17-B14` | 4 | #NUM! | wrong value |
| employee-leave | Service!B19 | 0,1,2,3 | `IF(B18>=0,"Within balance","Exceeds balance by "&ABS(B18)&" days")` | "Within balance" | #NUM! | wrong value |
| employee-leave | Service!B23 | 0,1,2,3 | `TEXT(B5,"dddd d mmmm yyyy")` | "Monday 21 December 2026" | "2121 21 1200 2026" | wrong value |
| fx-transfer-quote | Transfer!B20 | 0,1,2,3 | `"Send "&TEXT(B3,"#,##0.00")&" "&B4&" → "&TEXT(B12,"#,##0.00")&" "&B5&…` | "Send 2,500.00 USD → 1,912.57 GBP to Mary O'Brien" | "Send 2500,##0.00 USD → 1913,##0.00 GBP to Mary O'Brien" | wrong value |
| fx-transfer-quote | Transfer!B22 | 0,2 | `IF(B11>=10,"Fee: "&FIXED(B11,2),"Low fee")` | "Fee: 20.00" | #NAME? | unsupported: FIXED |
| investment-npv-irr | Project!B22 | 0,1,2,3 | `XNPV(B3,C7:C17,B7:B17)` | 144389.657511 | #VALUE! | wrong value |
| investment-npv-irr | Project!B23 | 0,1,2,3 | `XIRR(C7:C17,B7:B17)` | 0.196787506342 | 0.19678750755 | precision |
| investment-npv-irr | Project!B24 | 0,1,2,3 | `IFERROR(INDEX(A7:A17,MATCH(TRUE,INDEX(E7:E17>=0,0),0)),"Not within 10…` | 5 | "Not within 10 years" | wrong value |
| invoice-due-dates | Invoice!B13 | 0,1,2,3 | `TEXT(B12,"dddd")` | "Monday" | "1616" | wrong value |
| invoice-due-dates | Invoice!B16 | 0,1,2,3 | `IF(B14=0,0,DATEDIF(B12,B6,"m")+1)` | 1 | #NUM! | wrong value |
| invoice-due-dates | Invoice!B17 | 0,1,2,3 | `ROUND(B5*B7*B16,2)` | 192.75 | #NUM! | wrong value |
| invoice-due-dates | Invoice!B18 | 0,1,2,3 | `B5+B17` | 13042.75 | #NUM! | wrong value |
| loan-comparison-modern | Compare!G4 | 0,1,2,3 | `_xlfn.LET(_xlpm.r,D4/12,_xlpm.n,E4,_xlpm.p,C4,IF(_xlpm.r=0,_xlpm.p/_x…` | 622.605067412 | #NAME? | unsupported: LET |
| loan-comparison-modern | Compare!H4 | 0,1,2,3 | `G4*E4+F4` | 37806.3040447 | #NAME? | downstream of unsupported function |
| loan-comparison-modern | Compare!I4 | 0,1,2,3 | `H4-C4` | 7806.30404472 | #NAME? | downstream of unsupported function |
| loan-comparison-modern | Compare!G5 | 0,1,2,3 | `_xlfn.LET(_xlpm.r,D5/12,_xlpm.n,E5,_xlpm.p,C5,IF(_xlpm.r=0,_xlpm.p/_x…` | 533.203860813 | #NAME? | unsupported: LET |
| loan-comparison-modern | Compare!H5 | 0,1,2,3 | `G5*E5+F5` | 38390.6779785 | #NAME? | downstream of unsupported function |
| loan-comparison-modern | Compare!I5 | 0,1,2,3 | `H5-C5` | 8390.67797855 | #NAME? | downstream of unsupported function |
| loan-comparison-modern | Compare!G6 | 0,1,2,3 | `_xlfn.LET(_xlpm.r,D6/12,_xlpm.n,E6,_xlpm.p,C6,IF(_xlpm.r=0,_xlpm.p/_x…` | 732.246857726 | #NAME? | unsupported: LET |
| loan-comparison-modern | Compare!H6 | 0,1,2,3 | `G6*E6+F6` | 36142.8491708 | #NAME? | downstream of unsupported function |
| mortgage-amortization | Schedule!E182 | 1 | `MAX(0,E181-D182)` | 1.23691279441e-10 | 4.2914507503e-9 | precision |
| mortgage-amortization | Schedule!E183 | 1 | `MAX(0,E182-D183)` | 1.23691279441e-10 | 4.2914507503e-9 | precision |
| mortgage-amortization | Schedule!E184 | 1 | `MAX(0,E183-D184)` | 1.23691279441e-10 | 4.2914507503e-9 | precision |
| mortgage-amortization | Schedule!E185 | 1 | `MAX(0,E184-D185)` | 1.23691279441e-10 | 4.2914507503e-9 | precision |
| mortgage-amortization | Schedule!E186 | 1 | `MAX(0,E185-D186)` | 1.23691279441e-10 | 4.2914507503e-9 | precision |
| mortgage-amortization | Schedule!E187 | 1 | `MAX(0,E186-D187)` | 1.23691279441e-10 | 4.2914507503e-9 | precision |
| mortgage-amortization | Schedule!E188 | 1 | `MAX(0,E187-D188)` | 1.23691279441e-10 | 4.2914507503e-9 | precision |
| mortgage-amortization | Schedule!E189 | 1 | `MAX(0,E188-D189)` | 1.23691279441e-10 | 4.2914507503e-9 | precision |
| payroll-take-home | Paycheck!B22 | 0,1,2,3 | `LOOKUP(B13,IF(B4="Single",Brackets!$A$5:$A$11,Brackets!$B$5:$B$11),Br…` | 0.22 | #NAME? | unsupported: LOOKUP |
| payroll-take-home | Paycheck!B12 | 2 | `INDEX(Brackets!$B$2:$C$2,MATCH(B4,Brackets!$B$1:$C$1,0))` | 30000 | #NUM! | wrong value |
| payroll-take-home | Paycheck!B13 | 2 | `MAX(0,B3-B11-B6*12-B12)` | 201180 | #NUM! | wrong value |
| payroll-take-home | Paycheck!B14 | 2 | `IF(B4="Single",SUMPRODUCT((B13>Brackets!$A$5:$A$11)*(B13-Brackets!$A$…` | 34087.6 | #NUM! | wrong value |
| payroll-take-home | Paycheck!B17 | 2 | `B13*B8` | 11567.85 | #NUM! | wrong value |
| payroll-take-home | Paycheck!B18 | 2 | `SUM(B14:B17)` | 60379.13 | #NUM! | wrong value |
| payroll-take-home | Paycheck!B19 | 2 | `B3-B11-B6*12-B18` | 170800.87 | #NUM! | wrong value |
| payroll-take-home | Paycheck!B20 | 2 | `ROUND(B19/B7,2)` | 14233.41 | #NUM! | wrong value |
| pricing-quote | Quote!B15 | 0,1,2,3 | `LOOKUP(B14,Lists!$A$2:$A$5,Lists!$B$2:$B$5)` | 0.03 | #NAME? | unsupported: LOOKUP |
| pricing-quote | Quote!B16 | 0,1,2,3 | `ROUND(B14*B15,2)` | 35.09 | #NAME? | downstream of unsupported function |
| pricing-quote | Quote!B17 | 0,1,2,3 | `IF(B14-B16>=500,0,ROUND(SUM(E7:E12)*1.5+15,2))` | 0 | #NAME? | downstream of unsupported function |
| pricing-quote | Quote!B18 | 0,1,2,3 | `ROUND((B14-B16)*IFERROR(VLOOKUP(B3,Lists!$D$2:$E$8,2,FALSE),0),2)` | 93.61 | #NAME? | downstream of unsupported function |
| pricing-quote | Quote!B19 | 0,1,2,3 | `B14-B16+B17+B18` | 1228.27 | #NAME? | downstream of unsupported function |
| sales-commission | Commission!B16 | 0,1,2,3 | `LOOKUP(B4,Tiers!$A$2:$A$5,Tiers!$D$2:$D$5)` | "Gold" | #NAME? | unsupported: LOOKUP |
| sales-commission | Commission!B17 | 0,1,2,3 | `PROPER(B3)&" earned "&DOLLAR(B14,0)&" ("&TEXT(B15,"0.0%")&")"` | "Jordan Lee earned $11,600 (6.2%)" | #NAME? | unsupported: DOLLAR |
| sales-dashboard-dynamic | Dashboard!F4 | 0,1,2 | `IFERROR(_xlfn.LET(_xlpm.f,_xlfn._xlws.SORT(_xlfn._xlws.FILTER(Data!B2…` | "Emery" | "None" | unsupported: LET |
| sales-dashboard-dynamic | Dashboard!B9 | 0,1,2,3 | `AVERAGEIFS(Data!F2:F41,Data!A2:A41,B3)` | 3765.375 | #NAME? | unsupported: AVERAGEIFS |
| sales-dashboard-dynamic | Dashboard!B17 | 0,1,2,3 | `_xlfn.RANK.EQ(B7,_xlfn.ANCHORARRAY(C21))` | 3 | #NAME? | unsupported: RANK.EQ |
| sales-dashboard-dynamic | Dashboard!B19 | 0,1,2,3 | `_xlfn.LET(_xlpm.r,B3,_xlpm.t,SUMIFS(Data!F2:F41,Data!A2:A41,_xlpm.r),…` | "West: $30,123 from 8 orders" | #NAME? | unsupported: LET |
| sales-dashboard-dynamic | Dashboard!A21 | 0,1,2,3 | `_xlfn._xlws.SORT(_xlfn.UNIQUE(Data!A2:A41))` | "East" | #SPILL! | wrong value |
| sales-dashboard-dynamic | Dashboard!C21 | 0,1,2,3 | `SUMIFS(Data!F2:F41,Data!A2:A41,_xlfn.ANCHORARRAY(A21))` | 76749 | #NAME? | operator: # (spill reference) |
| sales-dashboard-dynamic | Dashboard!B29 | 0,1,2,3 | `_xlfn.LET(_xlpm.p,_xlfn._xlws.SORT(_xlfn.UNIQUE(Data!C2:C41)),_xlpm.r…` | "Pro" | #NAME? | unsupported: LET, XMATCH |
| sales-dashboard-dynamic | Dashboard!G4 (spill) | 0,1,2,3 | `IFERROR(_xlfn.LET(_xlpm.f,_xlfn._xlws.SORT(_xlfn._xlws.FILTER(Data!B2…` | "Pro" | (empty) | unsupported: LET |

</details>

## Match Check blind spots

Match Check (docs/08 §5) only recalculates the file with the values it was saved with. These are files where that check comes back all green (practical tolerance), yet other inputs give answers that differ from Excel. The owner would see "✔ all results match" and publish a calculator that is wrong for some visitors:

- **IronCalc:** invoice-due-dates (89.1% of all checks)

## Function coverage probe

Whether each engine *recognises* a function name (a `=NAME()` probe). This is wider than the corpus and says nothing about correctness. The corpus results above do.

| Group | IronCalc | IronCalc + @-fix | HyperFormula |
|---|---|---|---|
| Maths (44) | 43/44; missing: AGGREGATE | 43/44; missing: AGGREGATE | 43/44; missing: AGGREGATE |
| Statistics (50) | 50/50 | 50/50 | 38/50; missing: AVERAGEIFS, MODE, MODE.SNGL, RANK, RANK.EQ, RANK.AVG, PERCENTRANK, FORECAST, FORECAST.LINEAR, TREND, GROWTH, INTERCEPT |
| Logical (11) | 11/11 | 11/11 | 11/11 |
| Lookup (17) | 17/17 | 17/17 | 14/17; missing: LOOKUP, XMATCH, INDIRECT |
| Text (29) | 29/29 | 29/29 | 25/29; missing: CONCAT, NUMBERVALUE, FIXED, DOLLAR |
| Dates (25) | 25/25 | 25/25 | 25/25 |
| Financial (25) | 25/25 | 25/25 | 24/25; missing: VDB |
| Information (16) | 16/16 | 16/16 | 13/16; missing: TYPE, CELL, ERROR.TYPE |
| Engineering (5) | 5/5 | 5/5 | 4/5; missing: CONVERT |
| Dynamic arrays (Excel 2021) (9) | 9/9 | 9/9 | 5/9; missing: SORTBY, RANDARRAY, LET, XMATCH |
| Microsoft 365 / Excel 2024 only (26) | 24/26; missing: GROUPBY, PIVOTBY | 24/26; missing: GROUPBY, PIVOTBY | 2/26; missing: TAKE, DROP, CHOOSECOLS, CHOOSEROWS, TOCOL, TOROW, WRAPROWS, EXPAND, TEXTBEFORE, TEXTAFTER, TEXTSPLIT, VALUETOTEXT, LAMBDA, MAP, REDUCE, SCAN, BYROW, BYCOL, MAKEARRAY, GROUPBY, PIVOTBY, REGEXTEST, REGEXEXTRACT, REGEXREPLACE |

## ExcelJS cached-value reader

Match Check compares the engine with the values Excel saved in the file, read by ExcelJS. ExcelJS read **2,430 of 2,430** saved formula values exactly as Excel reports them, so it is fit for Match Check.

## Method

1. Each calculator is written as a spec (`spike/src/corpus/specs/*.mjs`): labels, owner-style input boxes, formulas, dropdown lists, names, protected and hidden sheets, plus 3 input cases.
2. `excel/build-workbooks.ps1` has real Excel build every file, so the .xlsx carries Excel's own XML, shared formulas, dynamic-array metadata and cached values.
3. `excel/compute-expected.ps1` makes Excel recalculate the saved file and each input case and records every formula cell (plus spilled cells) to `<name>.expected.tsv`.
4. `src/run.mjs` loads each file into each engine, compares every recorded cell, applies the same input cases as a "calculate request", and times each step.

Excel here is Office 2021: functions added later (TAKE, LAMBDA, VSTACK, REGEX…) cannot be in the synthetic corpus, but the coverage probe lists them.
