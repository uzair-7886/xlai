# Private fidelity corpus

Real calculators from customers and contacts go here. **Everything in this folder except this README is git-ignored. Never commit these files or copy them to a public place.** Only add a file with the owner's permission. Remove or replace personal data first.

To include a file in the engine spike and, later, the fidelity tests:

1. Copy the `.xlsx` (or `.xlsm`) here. A short, lowercase file name works best, e.g. `smith-insurance-quote.xlsx`.
2. `cd spike && npm run corpus:cases`: writes `<name>.cases.json`. It picks the cells formulas read (preferring input-styled cells: unlocked, dropdowns, coloured) and makes 3 input cases. Open it and fix the input list if it picked the wrong cells.
3. `npm run corpus:expected`: Excel (Windows, over COM) records its own answers to `<name>.expected.tsv`. A file that uses Microsoft 365-only functions (TAKE, LAMBDA, VSTACK…) needs a machine with Excel 365 for this step.
4. `npm run spike`: re-scores every engine and rewrites `spike/spike-report.md`.
