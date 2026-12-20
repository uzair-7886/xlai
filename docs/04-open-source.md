# 04 — Open-source building blocks

Goal: write as little novel code as possible. This is what exists, what we can use, and what we must write ourselves.

**Licence rule for xlai:** the product is closed-source SaaS, so prefer **MIT / Apache-2.0 / BSD**. Avoid **AGPL / EUPL** (they reach SaaS use). **GPL** is legally usable *server-side only* (running it on our server isn't "distribution"), but some vendors, like HyperFormula, position their GPL key for non-commercial use. Treat GPL as "needs a lawyer's or vendor's OK".

Licences and numbers below come from project pages as of Nov 2026. Re-check each one when you add the dependency.

## 1. Is there a whole open-source "Excel → web calculator" project to fork?

**No mature, maintained one.** The closest options:

| Project | What it is | Verdict |
|---|---|---|
| [Keikai](https://keikai.io/) (open-source edition, **GPL3**, Java) | Spreadsheet component aimed at "Excel to web apps", ~500 formulas | GPL + Java + a spreadsheet UI, where we want a simple form. Don't fork |
| [SpreadsheetWeb samples](https://github.com/SpreadsheetWeb/samples-web-services) | Sample code for their API | Needs their commercial server |
| [Molnify app-builder skill](https://cdn.jsdelivr.net/gh/molnify/molnify-app-builder-skill@main/SKILL.md) (Apache-2.0) | An AI-agent skill for building on Molnify | Tied to their hosted service |
| Hobby "Excel clones" on GitHub | Browser spreadsheets | Not calculators, unmaintained |

**Conclusion:** compose the product from libraries. The pieces exist; only the "glue" (detection rules, Match Check, form renderer, billing gates) is ours.

## 2. Formula engine (the critical choice)

| Engine | Language / runs in | Licence | Excel coverage | Reads .xlsx itself | Notes |
|---|---|---|---|---|---|
| **[IronCalc](https://github.com/ironcalc/IronCalc)** | Rust → WASM (`@ironcalc/wasm`), Node.js, Python | **MIT / Apache-2.0** ✅ | "Hundreds" of functions (192 at v0.5; later claims 300+). Self-described work in progress | ✅ (built-in xlsx reader/writer) | ~4.3k stars, active. Best licence-plus-architecture fit for a TypeScript stack |
| **[Excelize](https://xuri.me/excelize/en/cell.html#CalcCellValue)** | Go | **BSD-3-Clause** ✅ | ~465 functions listed for `CalcCellValue`, incl. VLOOKUP, XLOOKUP, INDEX/MATCH, SUMIFS, IFS, PMT, IRR, NPV, TEXT, DATE, EDATE | ✅ plus styles, validation, protection, names | Not supported: iterative calc, array formulas, table formulas, intersections. Needs a small Go service |
| **[HyperFormula](https://github.com/handsontable/hyperformula)** | TypeScript (browser/Node) | **GPLv3 or commercial** ⚠️ | 408 functions, ~74% of Excel's list ([features](https://handsontable.com/hyperformula/features/)) | ❌ (feed it ExcelJS/SheetJS output) | Most mature JS engine, with a dependency-graph API. Licence key needed for closed-source ([licensing](https://hyperformula.handsontable.com/docs/guide/licensing.md)) |
| [Apache POI](https://poi.apache.org/components/spreadsheet/eval-devguide.html) | Java | Apache-2.0 ✅ | 202 functions (v5.2.0) | ✅ incl. legacy `.xls` | Mature but lower coverage. Java |
| [xlsx-calc](https://github.com/fabiooshiro/xlsx-calc) + [formulajs](https://github.com/formulajs/formulajs) | JS on SheetJS objects | MIT ✅ | Depends on formulajs | via SheetJS | Lightweight. Last update Aug 2024 |
| [fast-formula-parser](https://www.github.com/LesterLyu/fast-formula-parser) | JS | MIT ✅ | ~280 functions + `DepParser` for dependency graphs | ❌ | Being folded into SheetXL (`@sheetxl/formulas`). Last push Jun 2024 |
| [formulas](https://github.com/vinci1it2000/formulas) (Python) | Python | **EUPL-1.1+** ❌ | Good. `ExcelModel.compile(inputs, outputs)` fits our use case well | ✅ | EUPL reaches SaaS use, so avoid for closed source |
| pycel (Python) | Python | GPLv3 ⚠️ | Moderate | ✅ | Copyleft |
| [xlcalculator](https://github.com/bradbase/xlcalculator) (Python) | Python | listed as MIT/"other", verify | Narrower (e.g. exact-match VLOOKUP only) | ✅ | Not enough coverage |
| LibreOffice headless + [unoserver](https://pypi.org/project/unoserver/) | Native + Python | MPL-2.0 / MIT ✅ | Highest open-source coverage | ✅ incl. `.xls` | Too heavy for per-click calculation. Ideal for **.xls → .xlsx conversion** and as an offline second-opinion checker |

**Recommendation**
1. **Week-0 spike** across **IronCalc, Excelize and HyperFormula** on 25 real calculators (see [09-build-plan](09-build-plan.md)). For each file, measure: % of formula cells matching Excel's cached values, unsupported functions hit, load time, recalc time.
2. **Default pick: IronCalc**, if it passes gate G0 (≥ 85% of files with ≥ 99% matching cells). It's one language (TypeScript + WASM), permissively licensed, and reads xlsx natively.
3. **Fallback A: Excelize** in a small Go service. It has the highest permissive-licence coverage, and Vercel can run Go functions.
4. **Fallback B: HyperFormula commercial licence**, if both free options fall short.
5. Wrap whichever wins behind a `CalcEngine` interface ([08 §3](08-architecture.md)), so it can be swapped or two engines combined (e.g. a second engine for the functions the first lacks).

## 3. Workbook reading and metadata

| Library | Licence | Use it for |
|---|---|---|
| **[ExcelJS](https://github.com/exceljs/exceljs)** | MIT ✅ | **Primary metadata reader:** cached formula results (for Match Check), fills, fonts (bold), number formats, `protection.locked`, sheet protection, **data-validation lists** (become dropdowns), defined names, merged cells, notes. Read-side behaviour needs testing per version |
| [SheetJS Community Edition](https://github.com/SheetJS/sheetjs) | Apache-2.0 ✅ | Reading legacy **.xls** (formulas and values; the community edition doesn't keep styles). Phase-2 fallback for `.xls` |
| LibreOffice (unoserver) | MPL-2.0 ✅ | Phase 2: `.xls → .xlsx` with formatting kept |

## 4. Input/output detection and dependency graph

- **No maintained library detects "which cells are a calculator's inputs and outputs."** We write it, about 500–800 lines of deterministic rules ([08 §4](08-architecture.md)).
- Building blocks: the engine's own dependency API where it has one (HyperFormula exposes precedents and dependents; check IronCalc and Excelize in the spike), or **fast-formula-parser's `DepParser`** (MIT) to pull references out of formula text.
- Prior art for the rules: "graph sources = input candidates, graph sinks = output candidates" ([patent text](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10387558)). Python tools [excel-dependency-graph](https://pypi.org/project/excel-dependency-graph) and [excel-grapher](https://pypi.org/project/excel-grapher/) are useful references for the algorithm, not as dependencies.

## 5. App scaffold: start from the Paddle starter kit

**[PaddleHQ/paddle-nextjs-starter-kit](https://github.com/PaddleHQ/paddle-nextjs-starter-kit)**, **Apache-2.0** ✅, about 360 stars, Paddle's official kit.

- Already includes: **Next.js + Supabase auth + shadcn/ui + Tailwind + Paddle Billing**, a 3-tier pricing page, Paddle checkout (card, Apple Pay, Google Pay, PayPal), **webhook sync of customers and subscriptions into Supabase**, subscription and payment management screens, and Vercel deploy.
- This is exactly our stack, and **it saves about a week** (auth, pricing, checkout, webhooks).
- We add: the calculator domain (upload, convert, review, public page, records), plan limits and quotas, the done-for-you one-time product, and larger-text theming.
- Keep the Apache-2.0 `LICENSE`/`NOTICE` attribution in the repo.

## 6. Everything else (all permissive)

| Need | Pick | Licence |
|---|---|---|
| UI components | shadcn/ui + Radix (accessible primitives) | MIT |
| Styling | Tailwind CSS | MIT |
| Forms and validation | react-hook-form + zod | MIT |
| Config-driven forms (optional) | JSON Forms or react-jsonschema-form, *only if* our renderer grows complex | MIT / Apache-2.0 |
| DB access | Drizzle ORM (or supabase-js) | Apache-2.0 / MIT |
| Emails | React Email (+ Resend service) | MIT |
| Printable results | Print CSS (MVP) → Playwright or @react-pdf/renderer (later) | Apache-2.0 / MIT |
| Tests | Vitest + Playwright | MIT / Apache-2.0 |
| Product analytics | PostHog (self-host option) | MIT |
| Error tracking | Sentry SDK | MIT (SDK) |
| Optional "see original sheet" viewer (post-MVP) | IronCalc web app, FortuneSheet, Jspreadsheet CE. *Univer is Apache-2.0, but its xlsx import/export is a paid Pro feature* | MIT / Apache-2.0 |

## 7. What we must build ourselves (the actual product)

1. **Preflight**: detect macros, external links, pivots, data tables, unsupported functions; explain them in plain language.
2. **Deterministic input/output detection** and label finding.
3. **Match Check** (engine result vs Excel's cached value for every formula cell).
4. **Review wizard + click-to-fix sheet view** (a simple HTML table rendering of the sheet).
5. **Public calculator page + calculate API** (server-side, metered by plan).
6. **Records** (save, list, search, print, CSV).
7. **Plan gating and quotas** on top of the starter kit's Paddle subscription sync, and a small **admin page** (failed conversions, support files, trial extensions).
