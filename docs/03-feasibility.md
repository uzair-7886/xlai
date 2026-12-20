# 03 — Feasibility

**Market: global** (US, UK, Canada, Australia, EU, Gulf). The founder is in Pakistan.

## Verdict

**Go: build it as a lean, bootstrapped niche product, with hard validation gates.**

- **Demand is proven.** Several companies already charge $30–100+/mo for Excel-to-web (SpreadsheetWeb, Molnify, Open as App), and freelancers sell $200–400 conversions. Nobody targets *non-technical older owners* with zero setup, proof of identical results, and human help.
- **It can be built in about 6 weeks** by one developer, because the hardest piece (an Excel-compatible formula engine) exists as permissively licensed open source ([04-open-source](04-open-source.md)).
- **Selling globally from Pakistan works** through Paddle as merchant of record, which collects in any currency, handles global tax, and pays out to a Pakistani bank ([06](06-payments-pakistan.md)). Cost advantage: Pakistan-based costs against USD revenue.
- **The real risk is distribution, not technology.** Older users are costly to reach and need trust and hand-holding. The plan leans on a free checker tool, SEO, done-for-you setup, and partners.
- It's **not venture-scale as specified**. A realistic good outcome is $3–15k MRR within 12–24 months. Bigger outcomes come from verticalising later (e.g. quote and illustration tools for insurance agents).

## Scorecard

| Dimension | Score | Why |
|---|---|---|
| Technical feasibility | 7/10 | Open-source engines cover common functions. Excel's long tail (VBA, data tables, dynamic arrays) is excluded from the MVP and caught by a preflight check |
| Demand | 7/10 | Paid competitors exist and the freelance market is active |
| Competition | 5/10 | Crowded in general; our niche (older, non-technical, proven fidelity, human help) is open |
| Distribution | 4/10 | Hardest part. Older buyers aren't on startup channels; paid ads in US/UK are expensive |
| Payments from Pakistan | 7/10 | Stripe and PayPal are out, but Paddle covers global checkout, tax and payouts to Pakistan |
| Unit economics | 8/10 | Infra about $50/mo, no per-use AI cost, low founder cost base |

## 1. Technical feasibility

| Part | Difficulty | Approach |
|---|---|---|
| Read .xlsx and evaluate formulas exactly like Excel | High, but solved by libraries | IronCalc / Excelize / HyperFormula, chosen by a week-0 spike on 25 real files |
| Prove fidelity | Low | Excel stores the last computed value of every formula in the file. Recompute and compare = Match Check |
| Detect inputs/outputs without AI | Medium | Deterministic rules on the dependency graph plus Excel conventions (unlocked cells, dropdown validation, fill colour, adjacent labels), with owner confirmation and click-to-fix ([08 §4](08-architecture.md)) |
| Render a friendly form | Low | Config JSON → React form |
| Records DB, auth, billing | Low | Supabase + Paddle starter kit |
| Legacy `.xls`, macros, charts, pivots | Out of MVP | Preflight warns. `.xls` → LibreOffice conversion in phase 2 |

**What could make it fail technically:** engine coverage below about 90% "fully matching" on real customer files. Mitigation: spike first, keep the engine behind an interface, and use done-for-you setup to fix difficult files by hand.

## 2. Market feasibility

- **Willingness to pay:** shown by competitor pricing and freelance demand ([01](01-market-research.md)). US/UK small-business owners routinely pay $15–50/mo per tool.
- **Reachability:** the weak point. Channels ranked by expected cost-effectiveness: (1) free "Can my Excel go online?" checker + SEO, (2) Fiverr/Upwork done-for-you funnel, (3) YouTube how-tos, (4) partners (Excel trainers, accountants, advisor web agencies), (5) communities, (6) Google Ads on high-intent terms.
- **Trust from abroad:** older Western buyers may hesitate with an unknown overseas vendor. Mitigations: Paddle checkout (familiar and secure), a clear refund policy, a real founder page, testimonials, a security/privacy page, and fast human replies.
- **Defensibility:** low technical moat. The moat is trust, service and focus on one audience, plus records lock-in (a year of saved calculations and a link on business cards and websites).
- **Long-term threat:** Microsoft (Copilot App Builder, Power Apps) and AI builders. They target technical or enterprise users and can't prove formula fidelity. Watch for Microsoft shipping "publish this workbook as a calculator" natively in Excel for the web.

## 3. Financial feasibility

**Monthly running cost at MVP scale (approximate, verify current prices)**

| Item | Cost |
|---|---|
| Vercel Pro (Hobby plan is non-commercial) | ~$20 |
| Supabase Pro (DB, auth, storage) | ~$25 |
| Domain (getxlai.com) | ~$1–2 (annualised) |
| Email (Resend free tier), Sentry, PostHog, Cal.com, uptime | $0 on free tiers |
| **Total** | **~$50/mo** |

**Payment fees:** Paddle at 5% + $0.50 ≈ 8.3% on a $15 monthly payment and ≈ 5.3% on a $144 annual one, so annual is pushed by default.

**Break-even and targets (blended ARPA about $25 after Paddle fees)**

| Milestone | Paying accounts | MRR |
|---|---|---|
| Covers infra | ~2–3 | ~$60 |
| Part-time income (~Rs 150k ≈ $530) | ~22 | ~$550 |
| Full-time founder (~Rs 500k ≈ $1,800) | ~75 | ~$1,875 |
| Small team / reinvest | ~200 | ~$5,000 |
| Strong niche outcome | ~600 | ~$15,000 |

## 4. Risks and mitigations

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | Real files use unsupported features | High | High | Preflight report, Match Check, honest "this part won't work" messages, done-for-you fixes, engine spike |
| R2 | Detection picks the wrong cells | Medium | Medium | 3-question review wizard + click-to-fix sheet view. Free setup for the first file |
| R3 | Churn once the calculator is "done" | High | High | Annual plans; records, history and print are ongoing value; re-upload keeps the same link; quota emails show usage |
| R4 | Expensive to acquire older customers | High | High | Free checker + SEO, Fiverr funnel, partners, B2B2C, referral credit; keep paid ads small until cost per customer is known |
| R5 | Paddle rejects or delays the account | Medium | High | Apply in week 0 with a live site and policies. Fallback: Polar / Dodo (after confirming Pakistan payouts) |
| R6 | Owner worries about formula/data privacy | Medium | Medium | Calculation runs on the server so formulas are never sent to visitors; export/delete buttons; DPA; security page |
| R7 | Liability for a wrong result | Low–Med | High | Terms: owner is responsible for sheet content. Match Check proves parity with Excel, not correctness. No medical-dosage marketing |
| R8 | Support across time zones (founder UTC+5) | Medium | Medium | 2 pm–midnight PKT support window; < 12 h reply target; bookable calls; help videos; templates |
| R9 | GDPR / data-protection complaints from EU/UK customers | Low | Medium | DPAs with subprocessors, owner DPA template, cookie consent, deletion tools ([06 §7](06-payments-pakistan.md)) |
| R10 | IP: US patent prior art exists on "separate input interface for a spreadsheet" (e.g. [US10387558](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10387558)) | Low | Medium | Many competitors operate similar products. Get a professional opinion before heavy US marketing spend (not legal advice) |

## 5. Validation gates (and kill or pivot criteria)

| Gate | When | Pass | If it fails |
|---|---|---|---|
| G0 Engine spike | End of week 0 | ≥ 85% of 25 real files have ≥ 99% of formula cells matching | Try the next engine. If all fail, pivot to a *service* (done-for-you) using a commercial engine |
| G1 Pre-sales | Before week 4 | 5 people (from the target segments, outside your circle) say "yes, I'd pay" *and* send a real file | Rework the message and segment before polishing billing |
| G2 Launch traction | Launch + 60 days | ≥ 50 uploads, ≥ 10 paying, preview→paid ≥ 5% | Change channel or pricing. If uploads are high but conversion low, fix the trial; if uploads are low, fix distribution |
| G3 Retention | Launch + 6 months | Monthly logo churn ≤ 6%, ≥ 40% of paid on annual | Add value (records, sharing, Assist) or move toward a vertical |

**Pivot options if the generic product stalls:** (a) a done-for-you productised service on the same platform; (b) go vertical, e.g. a quoting and illustration platform for independent insurance agents or financial advisors.
