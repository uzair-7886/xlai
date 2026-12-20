# 09 — Build plan and launch

Assumes **one full-time developer**, about 6 weeks after a short week 0. Scope = [07-mvp-spec](07-mvp-spec.md). Each week ends with a deploy to a Vercel preview URL.

## Week 0: de-risk before writing product code (3–4 days)

| Task | Output | Gate |
|---|---|---|
| Buy **getxlai.com**, set up a domain email (e.g. hello@getxlai.com) | Domain + inbox | — |
| One-page site: headline, how it works, pricing, waitlist form, **Terms / Privacy / Refund** pages naming Paddle as merchant of record | Live site | — |
| **Apply to Paddle** (sole trader) with the live site; create sandbox account | Application submitted | Approval runs in parallel ([06 §5](06-payments-pakistan.md)) |
| Collect **25 real calculators**: own network, Fiverr/Upwork buyers, r/excel and LinkedIn asks (with permission), plus a few self-built ones covering finance/insurance/engineering/pricing | `fixtures/workbooks/` (**private**, never in a public repo) | — |
| **Engine spike**: a Node script that loads each file in IronCalc (and Excelize via a small Go CLI, and HyperFormula via ExcelJS) and outputs, per file: % formula cells matching cached values, unsupported functions, load ms, recalc ms | `spike-report.md` + chosen engine | **G0:** ≥ 85% of files with ≥ 99% matching |
| **10 conversations** with target users (insurance agents, advisors, contractors, accountants in US/UK) | Notes, 5 "I'd pay" + file commitments | **G1** (can finish by week 4) |

## Weeks 1–6

| Week | Build | Done when |
|---|---|---|
| **1 — Foundation** | Fork the Paddle Next.js starter kit; remove unused bits; large-text theme (18px base, AA contrast); Supabase migrations (schema in [08 §6](08-architecture.md)); **email-code sign-in** + Google; private storage bucket + signed upload; CI (lint, typecheck, vitest) | Sign in → upload a file → it's in storage, with a row in `calculators` |
| **2 — Engine and truth** | `CalcEngine` adapter (spike winner); ExcelJS metadata reader; **preflight**; **Match Check**; fidelity test harness over the corpus in CI | All corpus files produce a preflight + match report in CI |
| **3 — Detection and review** | Dependency graph; **deterministic detection** (inputs, outputs, labels, units, types, sections); draft config; **3-step wizard**; **click-to-fix sheet grid** | ≥ 80% of corpus files need no correction; the rest fixable in < 2 min |
| **4 — Calculator runtime** | Public page `/c/[slug]` (form renderer, **Calculate**, results card, print view); `POST /calculate` (validation, server evaluation, model cache); preview ribbon; **trial limit (3)**; save-result flow → `runs` | Owner previews and runs 3 calculations; the 4th shows the plan picker (enforced server-side) |
| **5 — Money and records** | Paddle products/prices (sandbox), plan entitlements, **publish/unpublish**, slot and **quota** checks; **records** list/search/detail/print, **CSV** (Pro); **new version upload** with config carry-over; branding (logo/colour, Pro); share panel (link, email, WhatsApp, **QR**); transactional emails | Sandbox purchase → publish → logged-out visitor calculates and saves → owner sees the record |
| **6 — Polish and beta** | "Need help?" panel (chat, email, Cal.com, WhatsApp); "Send file to our team" + done-for-you product; `/admin`; Sentry, PostHog funnel, rate limits; accessibility pass (keyboard, screen reader, 200% zoom, 360-px width); Playwright e2e of the full journey; **closed beta with 5–10 users**; fix top issues; switch Paddle to live | Launch checklist below is all ✔ |

**Cut-line if behind schedule** (move to post-MVP in this order): embed code → branding → CSV export → new-version carry-over by label (keep carry-over by address) → QR code.

## Launch checklist

- [ ] Paddle **live** approved; live products/prices; webhook verified in production; refund policy live
- [ ] A test purchase in production with a real card, then refunded
- [ ] Legal pages: Terms (owner responsible for sheet content; Match Check ≠ correctness guarantee), Privacy (subprocessors), Refund, DPA template, cookie consent for EU/UK
- [ ] Fidelity corpus green in CI; Match Check = 100% on all supported corpus files
- [ ] End-to-end test passes against production
- [ ] Backups enabled (Supabase), Sentry alerts to email, uptime monitor on `/c/demo` and `/api/health`
- [ ] Demo calculators live (insurance quote, mortgage, construction estimate) and linked from the homepage
- [ ] Help: 3 short videos (upload, review, share), FAQ, support hours stated (2 pm–midnight PKT ≈ UK daytime, US morning)
- [ ] Analytics funnel: visit → sign-up → upload → preview ready → test runs → checkout → publish → first visitor calculation
- [ ] Launch posts ready: r/excel (helpful framing), LinkedIn, 3 vertical Facebook groups, Fiverr/Upwork gig live, 3 SEO landing pages

## Success metrics to watch weekly

| Metric | Target (first 60 days) |
|---|---|
| Uploads | ≥ 50 |
| Upload → working preview | ≥ 60% |
| Preview → paid | ≥ 5% |
| Paying owners | ≥ 10 |
| Median time upload → preview | < 5 min |
| Support requests per new owner | Trending down week over week |
| Annual share of paid plans | ≥ 40% |

## Post-MVP roadmap (next 90 days, ordered by expected impact)

1. **Free "Can my Excel go online?" checker** (public preflight + Match Check report by email): SEO and lead magnet. It reuses the pipeline.
2. **Embed widget** polish + **custom domains** (Business plan).
3. **`.xls` auto-conversion** (LibreOffice/unoserver worker).
4. **xlai Assist v1** (opt-in label and help-text suggestions; the owner approves each one).
5. **Charts** from the workbook's chart definitions.
6. **Team logins** and **Business plan**.
7. **Translated UI** (Spanish, French, Arabic) and **EU data hosting** if demand appears.
8. **Lead capture for owners**: email/CRM notifications when a visitor saves a result (Zapier/webhooks).
