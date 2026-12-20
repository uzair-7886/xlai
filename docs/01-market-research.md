# 01 — Market research and competitive analysis

Research date: 7 Nov 2026. Most competitor prices come from vendor pages or software directories and change often. Treat them as ranges and re-check before quoting them publicly.

## 1. The problem

Millions of small firms and professionals run their business on an Excel "calculator" someone built years ago: a premium quote, a loan EMI, a BOQ estimate, a fee schedule, a retirement plan. These files are trusted, but they are a pain to use:

- **Sharing is clumsy.** Emailing an .xlsx means clients see or break the formulas, can't open it on a phone, and end up with versions everywhere.
- **No record-keeping.** Each quote is "Save As → client name.xlsx", so there's no searchable history.
- **Risk.** A 2022 academic study found most organisations have no spreadsheet risk-management strategy and listed wrong decisions, no version control and data loss as key risks ([Inderscience/RePEc](https://ideas.repec.org/a/ids/ijbisy/v41y2022i1p1-19.html)). Advisors note that a typical SME has hundreds of spreadsheets built into planning and reporting ([Weaver](https://weaver.com/?p=5504)).
- **Rebuilding is expensive.** Getting it turned into a website costs a freelancer gig ($200–400 per conversion in one sampled Fiverr listing) plus ongoing hosting and change requests ([Fiverr example](https://fiverr.com/ihaxxan/convert-excel-to-web-calculator-or-create-a-custom-web-calculator), [another](https://fiverr.com/ch_waqas_ali/convert-your-excel-into-a-responsive-online-web-calculator)).

How big is it? Excel's user base is usually quoted at 400M+ (Microsoft figure cited by Forrester, older) to 750M+ (vendor claim) ([BetaNews](https://betanews.com/2015/11/23/as-excel-turns-30-its-time-to-take-spreadsheets-to-the-next-level), [TechRadar](https://techradar.com/pro/almost-all-firms-are-still-reliant-on-spreadsheets-is-it-time-for-change)). No credible public figure exists for the narrow "Excel calculator → web app" niche. Rather than a made-up TAM, this plan uses bottom-up targets (see [03-feasibility](03-feasibility.md)).

## 2. Target audience: older owners of legacy calculators

The owner who built or inherited the calculator is usually 45–70, highly competent in their field, comfortable in Excel, and uncomfortable with "app builders". They want the result, not a tool to learn.

**Market: global.** Primary: US, UK, Canada, Australia, Ireland/EU. Secondary: Gulf and other English-speaking markets.

| Segment | Typical calculator | Why they'd pay |
|---|---|---|
| Independent insurance agents | Premium, benefit and annuity illustrations | Send a link by email or text, keep a record of every quote |
| Financial advisors, loan / mortgage brokers | Mortgage, retirement, affordability | Put it on their website, look professional, capture leads |
| Accountants, bookkeepers, tax preparers | Payroll, tax estimates, pricing of services | Clients self-serve; the accountant keeps records |
| Engineers (civil / MEP / structural) | Load calcs, sizing, cost estimates | Juniors and clients use it without breaking formulas |
| Contractors, estimators, realtors | Job quotes, rental yield, closing costs | Quick quotes from a phone; branded link for clients |
| Consultants, coaches, small B2B firms | ROI, savings and pricing calculators | Website lead magnet built from the sheet they already use |
| Schools, clinics, non-profits | Fee calculators, donation impact, eligibility, dosage* tables | Public-facing, simple, trustworthy |

\*Medical dosage calculators carry liability. Exclude them from marketing in the MVP.

**Personas used in the spec**

- **P1 — Independent insurance agent, Ohio, 58.** Has a 6-sheet premium illustration workbook and emails PDFs today. Wants a link to send clients and a record of every quote. Prefers a phone call to a help article.
- **P2 — Financial advisor, Manchester (UK), 62.** Has a retirement planner in Excel, wants it on their website with their logo, pays by card, has no time for "setup".
- **P3 — Engineering consultant, Sydney, 52.** Has calc sheets for the team, wants formulas locked and hidden, and a history of every calculation for audit.

**Design implications** (detail in [07-mvp-spec](07-mvp-spec.md)): NN/g-reported research found users 65+ were 43% slower on websites than users aged 21–55. Font size, organisation and colour/contrast significantly predict accessibility for older adults ([PMC study](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7741326/)). This group also prefers human help and explicit actions, like a "Calculate" button over live-updating fields.

## 3. Competitive landscape

### 3.1 Direct: upload Excel → web app/calculator

| Product | Model & price (2026) | Strengths | Gaps vs our target user |
|---|---|---|---|
| **SpreadsheetWeb** (Pagos) | Free (1 app, 300 sessions/mo, branding); Basic **$30/mo** annual ($36 monthly), 5 apps; Pro **$100/mo** annual, 10 apps; Enterprise on request. DB 100 MB–10 GB. Workbook 0.5–5 MB ([pricing](https://spreadsheetweb.com/pricing)) | Market leader. Claims 505 Excel functions on every plan. Database included. Google Sheets add-on | You map named ranges, inputs and outputs in a designer ([their guide](https://spreadsheetweb.com/project/roi-calculator-demo/)). Built for analysts. Email-only support on lower tiers |
| **EASA** | Quote-based, enterprise ([Capterra](https://www.capterra.com/p/200515/EASA-CPQ/)) | Claims VBA/macro support | Enterprise sales cycle and pricing. Not for individuals |
| **Molnify** | 2023 doc showed **€99/mo per app** (Essential). Current pricing not public ([Molnify](https://www.molnify.com/)) | Excel stays the logic layer. AI builder. Server-side calc. Open-source agent skill | Per-app price is high for small owners. Designer-style setup |
| **Open as App** | From **~$90/mo** per directories. Free tier ([Capterra](https://www.capterra.com/p/186358/Open-as-App)) | Mobile apps from spreadsheets | Data-app focus, pricing aimed at business teams |
| **SpreadsheetConverter** | Windows Excel add-in. One-time **$254 / $494** (older vendor page). Microsoft Marketplace listing now monthly ([tour](https://wp4.spreadsheetconverter.com/news/take-the-tour/)) | Runs inside Excel. Generates HTML/JS | Desktop install, Windows only, you host it yourself, no built-in database |
| **Keikai** | Open source (GPL3) + commercial ([keikai.io](https://keikai.io/)) | ~500 formulas. Java spreadsheet component | Developer tool, not a self-serve product |

### 3.2 Calculator builders (no Excel import, so you rebuild the logic)

| Product | Price | Note |
|---|---|---|
| Calconic | From ~$6/mo (annual) ([Capterra](https://www.capterra.com/p/184774/Calconic/pricing/)) | Drag-and-drop, marketing calculators |
| ConvertCalculator | ~$15–60/mo ([comparison](https://convertcalculator.com/blog/convert-vs-calconic)) | Strong for pricing/quote forms |
| Calculoid | Free basic plan (500 views/mo), paid tiers ([comparison](https://convertcalculator.com/blog/convert-vs-calculoid-which-is-best-for-marketing-calculators)) | Marketing widgets |

These are cheap but **useless to someone whose logic already lives in a 6-sheet workbook**. Rebuilding 200 formulas by hand is exactly what our users won't do.

### 3.3 AI app builders and Microsoft (the long-term threat)

| Product | What it does | Why it doesn't serve our user (yet) |
|---|---|---|
| LlamaPress, Five, Teable, Casagbic, Knack ([roundup](https://llamapress.ai/the-best-excel-to-web-app-converters-in-2026-compared-honestly), [Five](https://five.co/blog/excel-to-web-app/), [Teable](https://teable.ai/spreadsheet-to-app), [Casagbic](https://casagbic.com/blog/turn-excel-spreadsheet-into-app/), [Knack](https://www.knack.com/blog/top-ai-spreadsheet-tools/)) | Import a sheet, and AI generates a database-backed app | Mostly CRUD/data apps. When AI *rewrites* formulas into code, the numbers can drift from Excel, and nothing proves they match |
| **Power Apps "Excel to App"** (Copilot) | Builds browse/edit/create screens from an Excel table. Requires Dataverse ([Microsoft Learn](https://learn.microsoft.com/en-us/training/modules/get-started-with-powerapps/create-app-copilot)) | Data entry apps, not calculators. Needs M365/Power Platform licensing and admin |
| **M365 Copilot App Builder** | Prompt-built lightweight apps, Lists backend, Frontier preview ([Windows Report](https://windowsreport.com/new-app-builder-copilot-agent-lets-you-build-apps-using-simple-prompts/), [Microsoft](https://support.microsoft.com/en-us/topic/a50c7eb7-ed36-45b5-baa4-b24e70f3b550)) | Needs Copilot licensing. Internal apps, no public link with payments/branding. Prompting is a skill our users don't have |
| **Fiverr/Upwork freelancers** | Hand-rebuild in JS, $200–400 per job in sampled listings | Slow, one-off, no hosting or maintenance. Every change costs again. The volume of such gigs shows global buyers already pay for this |

## 4. Gaps we can own

1. **Zero-setup for non-technical owners.** Leaders (SpreadsheetWeb, Molnify) still expect you to map inputs and outputs in a designer. Nobody offers "upload → answer 3 plain questions → done" for this audience.
2. **Proof of identical results.** None of the competitor material reviewed shows the user a per-file "your web calculator matches Excel on N of N results" report. AI builders can't, because they rewrite logic.
3. **Older-user experience and human help.** Big text, a "Calculate" button, plain language, chat/email/bookable calls, done-for-you setup. No competitor positions on this.
4. **Records built in for small owners.** Every calculation saved with a client name, searchable, printable, exportable. SpreadsheetWeb has a DB, but it's framed for app builders.
5. **Cheaper than a freelancer, and maintained.** From $12/mo (annual) vs $200–400 one-off plus hosting hassle.

## Sources

- Competitors: [SpreadsheetWeb pricing](https://spreadsheetweb.com/pricing) · [SpreadsheetWeb ROI demo](https://spreadsheetweb.com/project/roi-calculator-demo/) · [EASA on Capterra](https://www.capterra.com/p/200515/EASA-CPQ/) · [Molnify](https://www.molnify.com/) · [Molnify AI builder](https://www.molnify.com/news/build-web-app-from-excel-with-ai/) · [Open as App on Capterra](https://www.capterra.com/p/186358/Open-as-App) · [SpreadsheetConverter tour](https://wp4.spreadsheetconverter.com/news/take-the-tour/) · [SpreadsheetConverter price list](https://spreadsheetconverter.com/buy/pricelist) · [Keikai](https://keikai.io/) · [Calconic pricing](https://www.capterra.com/p/184774/Calconic/pricing/) · [Convert vs Calconic](https://convertcalculator.com/blog/convert-vs-calconic) · [Convert vs Calculoid](https://convertcalculator.com/blog/convert-vs-calculoid-which-is-best-for-marketing-calculators)
- AI / Microsoft: [LlamaPress comparison](https://llamapress.ai/the-best-excel-to-web-app-converters-in-2026-compared-honestly) · [Five](https://five.co/blog/excel-to-web-app/) · [Teable](https://teable.ai/spreadsheet-to-app) · [Casagbic](https://casagbic.com/blog/turn-excel-spreadsheet-into-app/) · [Knack](https://www.knack.com/blog/top-ai-spreadsheet-tools/) · [Power Apps Excel to App](https://learn.microsoft.com/en-us/training/modules/get-started-with-powerapps/create-app-copilot) · [Copilot App Builder](https://windowsreport.com/new-app-builder-copilot-agent-lets-you-build-apps-using-simple-prompts/) · [Build apps with M365 Copilot](https://support.microsoft.com/en-us/topic/a50c7eb7-ed36-45b5-baa4-b24e70f3b550)
- Freelance market: [Fiverr 1](https://fiverr.com/ihaxxan/convert-excel-to-web-calculator-or-create-a-custom-web-calculator) · [Fiverr 2](https://fiverr.com/ch_waqas_ali/convert-your-excel-into-a-responsive-online-web-calculator) · [Fiverr 3](https://www.fiverr.com/preciousfavourx/turn-your-excel-sheet-into-a-fully-functional-web-calculator)
- Spreadsheet risk & usage: [RePEc 2022 study](https://ideas.repec.org/a/ids/ijbisy/v41y2022i1p1-19.html) · [Weaver](https://weaver.com/?p=5504) · [TechRadar](https://techradar.com/pro/almost-all-firms-are-still-reliant-on-spreadsheets-is-it-time-for-change) · [BetaNews](https://betanews.com/2015/11/23/as-excel-turns-30-its-time-to-take-spreadsheets-to-the-next-level)
- Older users: [PMC — usability of older-adult websites](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7741326/) · [Age-centred web design guidelines (DCU)](https://www.dcu.ie/sites/default/files/agefriendly/Age-centered%20research-based%20web%20design%20guidelines_2006.pdf)
