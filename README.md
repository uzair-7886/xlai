# xlai

> Upload the Excel calculator you already trust and get a live, shareable web calculator in minutes. It gives the same answers as Excel (checked and shown to you), and every calculation is saved.

<p align="center"><a href="docs/media/xlai-demo.mp4"><img src="docs/media/xlai-demo-poster.jpg" width="800" alt="xlai demo video: a commercial property deal analyzer with 804 formulas becomes a live web calculator. Click to watch"></a><br><sub><b>▶ Watch the 3-minute demo</b> (1080p, 46 MB). The example company, people and deals in it are made up.</sub></p>

**Market:** global (US, UK, Canada, Australia, EU, Gulf). **Founder base:** Pakistan, receiving payouts through Paddle.
**Domain plan:** `getxlai.com` (the bare `xlai.com/.ai/.app/.io` are already registered). See [02 §1](docs/02-positioning-usp-pricing.md).

## What this folder is

Planning docs, the week-0 engine spike, and a **runnable app** (Next.js + TypeScript). **To run it: see [RUN.md](RUN.md).** It works locally with no accounts: file storage, dev sign-in, instant plan activation. Supabase, Paddle and Resend are the next things to wire (see `.env.example`).

| Path | What |
|---|---|
| `app/`, `lib/`, `components/` | The app: upload → preflight → Match Check → detection → 3-step wizard → preview/trial → plans → publish → public calculator → records. Tests in `tests/`, end-to-end script in `scripts/smoke.mjs` |
| `supabase/migrations/` | Postgres schema, written but not yet used by the app |
| [spike/](spike/README.md) | Week-0 formula-engine spike (gate G0): findings, how to run, how to add real files. Results: [spike-report.md](spike/spike-report.md) |
| `fixtures/workbooks/synthetic/` | 25 self-built calculators, built and calculated by real Excel, with Excel's answers. The start of the fidelity corpus |
| `fixtures/workbooks/private/` | Real customer files for the corpus (git-ignored, never commit) |

| # | Doc | What it answers |
|---|-----|-----------------|
| 1 | [Market research and competitors](docs/01-market-research.md) | Who already does this, what they charge, where the gaps are |
| 2 | [Positioning, USP and pricing](docs/02-positioning-usp-pricing.md) | Name, why someone picks us, pricing, go-to-market |
| 3 | [Feasibility](docs/03-feasibility.md) | Can it be built, will people pay, risks, gates. Includes the verdict |
| 4 | [Open-source building blocks](docs/04-open-source.md) | What we reuse (engines, parsers, starter kit) vs build |
| 5 | [Tech stack](docs/05-tech-stack.md) | What to build with and why, repo layout, environments |
| 6 | [Payments: global sales from Pakistan](docs/06-payments-pakistan.md) | Paddle as merchant of record, payout flow, tax, GDPR basics |
| 7 | [MVP spec](docs/07-mvp-spec.md) | Exactly what v1 does and doesn't do, with acceptance criteria |
| 8 | [Architecture and data model](docs/08-architecture.md) | Pipeline, deterministic detection rules, DB schema, API |
| 9 | [Build plan and launch](docs/09-build-plan.md) | Week 0 + 6-week plan, launch checklist, metrics, roadmap |

## One-screen summary

- **Verdict: feasible. Build it as a lean, bootstrapped niche product with validation gates.** Demand is proven: SpreadsheetWeb, Molnify and EASA sell this, and freelancers charge $200–400 per conversion. Nobody serves *non-technical, older owners* with zero setup, proof of identical results, and human help. The main risk is distribution, not technology. See [03](docs/03-feasibility.md).
- **USP:** (1) **No building.** Upload and answer 3 plain questions. (2) **Proven same answers.** A Match Check compares every formula with Excel's own saved results. (3) **Made for older owners.** Large text, a Calculate button, plain words, chat/email/bookable calls, free done-for-you setup for the first file, and records of every calculation.
- **Deterministic, no AI in the MVP.** Inputs and outputs are detected by rules on the dependency graph plus Excel conventions (unlocked cells, dropdown lists, fill colours, adjacent labels), then confirmed by the owner. AI comes later as opt-in **xlai Assist**, behind a stub interface that's already in the code. It never touches the maths.
- **Reuse open source:** start from the **Paddle Next.js + Supabase starter kit** (Apache-2.0). Formula engine: **IronCalc** (MIT/Apache) by default, with **Excelize** (BSD) or **HyperFormula** (commercial) as fallbacks, decided by a week-0 spike on 25 real files. **ExcelJS** (MIT) reads workbook metadata. See [04](docs/04-open-source.md).
- **Stack:** Next.js + TypeScript, Supabase (Postgres/Auth/Storage, US-East), Vercel, Paddle Billing, Resend, PostHog, Sentry. Calculation runs **on the server**: formulas stay private and the paywall can't be bypassed.
- **Payments:** Stripe and PayPal don't onboard Pakistani sellers. **Paddle** is merchant of record: global checkout in local currencies, VAT and sales tax handled, payouts to your Pakistani USD account. Register with PSEB for the 0.25% IT-export tax rate (verify with an advisor).
- **Free trial, as requested:** upload, then see your calculator live in preview with its Match Check report. Using it for real (public link, saved records, unlimited calculations) needs a plan. Starting prices: **$15/mo or $144/yr** (1 calculator) and **$39/mo or $372/yr** (5 calculators).
- **Timeline:** week 0 (Paddle application, engine spike, 10 customer conversations), then about 6 weeks to launch.

## Decisions still open

1. **Trial strictness:** 3 test calculations (recommended) vs view-only. See [07 §3 F7](docs/07-mvp-spec.md).
2. **Formula engine:** the first spike run (25 self-built calculators) favours **IronCalc**. With a small workaround for an import bug, it matches Excel on 23 of 25 files; HyperFormula matches 12. Final call after the run on 25 real files. See [spike/README.md](spike/README.md) and [04 §2](docs/04-open-source.md).
6. **Match Check tolerance:** docs/08 §5's absolute 1e-9 flags floating-point leftovers ($0.00 vs $0.00) as differences. The spike proposes an absolute floor of 1e-7. See [spike finding 5](spike/README.md).
3. **Final prices:** test with the first 10 conversations.
4. **Launch geography focus:** US + UK first (recommended).
5. **Domain:** confirm `getxlai.com` at a registrar, and run a trademark check.

## Research date

7 November 2026. Prices and provider policies change, so re-verify Paddle's Pakistan payout terms and the engine licences before integrating.
