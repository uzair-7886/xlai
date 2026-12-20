# 05 — Tech stack

Principles: **one language (TypeScript), managed services, a fork of an existing starter, deterministic logic, and no AI in the MVP.** Optimise for one developer shipping in 6 weeks.

## 1. The stack

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** everywhere | One language for UI, API and engine glue |
| App framework | **Next.js** (App Router, current stable) | Starter kit is built on it. Pages + API routes in one deploy |
| Starting point | **[Paddle Next.js starter kit](https://github.com/PaddleHQ/paddle-nextjs-starter-kit)** (Apache-2.0) | Auth, pricing, checkout and webhooks already done |
| UI | **shadcn/ui + Radix + Tailwind**, custom "large" theme (18px base) | Accessible primitives, easy to make big and high-contrast |
| Forms | react-hook-form + zod | Typed validation for calculator inputs |
| Database | **Supabase Postgres** + Drizzle ORM | Managed Postgres, Row-Level Security, JSONB for configs and records |
| Auth | **Supabase Auth**: **6-digit email code** (not magic links) + Google sign-in | Older users struggle with passwords and with magic links opened on another device |
| File storage | **Supabase Storage** (private bucket) | Uploaded workbooks and serialized engine models |
| Formula engine | **IronCalc** (default, MIT/Apache) via WASM in Node, behind a `CalcEngine` interface. Fallbacks: Excelize (Go service), HyperFormula (commercial) | See [04 §2](04-open-source.md). Week-0 spike decides |
| Workbook metadata | **ExcelJS** (MIT) | Cached values, styles, protection, validation lists, names |
| Input/output detection | **Own deterministic rules** (no AI) | Reproducible, testable, free per upload, data stays with us ([08 §4](08-architecture.md)) |
| Where calculation runs | **Server** (Next.js Node route), not the browser | Formulas stay private; paywall and quotas can't be bypassed; records are trustworthy |
| Payments | **Paddle Billing** (merchant of record), USD base + localised prices | Global checkout (card, PayPal, Apple/Google Pay) and global tax handled; pays out to Pakistan ([06](06-payments-pakistan.md)) |
| Email | Resend + React Email | Sign-in codes, "your calculator is live", quota warnings |
| Rate limiting | Upstash Ratelimit (Redis) or Vercel firewall rules | Protect the public calculate endpoint |
| Hosting | **Vercel Pro**, functions pinned to **US-East (iad1)** next to the DB | Zero-ops deploys and preview URLs |
| DB region | Supabase **US-East (N. Virginia)** | Closest to the largest market (US) and fine for UK/EU. Add an EU region later if EU customers ask |
| Analytics | PostHog | Funnel: upload → preview → paid |
| Errors | Sentry | Catch conversion failures with the file attached (owner-consented) |
| Support | Crisp or Tawk.to chat + email + **Cal.com** bookable 15-min calls; WhatsApp link as an option | Human help is part of the product; async across time zones |
| Testing | Vitest (unit, **fidelity corpus**), Playwright (end-to-end) | The fidelity corpus is the most important test suite |
| CI | GitHub Actions: lint, typecheck, unit, fidelity, e2e on preview | — |

## 2. What we deliberately did NOT pick

| Option | Why not (for the MVP) |
|---|---|
| **AI for detection or labels** | Deterministic rules + owner confirmation are enough, testable and private. AI comes later as opt-in **xlai Assist** behind a stub interface ([02 §6](02-positioning-usp-pricing.md)) |
| Calculating in the browser | Exposes the owner's formulas, and the paywall and usage limits become bypassable. Maybe later as an "offline mode" for paid plans |
| Python backend (formulas / pycel) | Second language; EUPL/GPL licences |
| LibreOffice for every calculation | Slow and heavy. Use it only for `.xls` conversion and offline cross-checks |
| Per-calculator separate deployment or DB | Unnecessary. "Deployed calculator with a DB" = a public URL on our multi-tenant app + its own records table partition (`runs` filtered by `calculator_id`). Same user value, a fraction of the ops |
| Stripe / PayPal as the seller account | Not available to Pakistan-based sellers ([06](06-payments-pakistan.md)). Buyers can still pay with PayPal through Paddle |
| Lemon Squeezy as the primary | Being folded into Stripe Managed Payments in 2026; migration uncertainty |
| Self-hosted VPS (Hetzner + Coolify) | Cheaper at scale, but more ops work now. Revisit above ~$1k MRR or if Vercel costs grow |

## 3. Repo layout (suggested)

```
xlai/
├─ app/                         # Next.js routes
│  ├─ (marketing)/              # landing, pricing, legal pages
│  ├─ (auth)/                   # sign-in with email code / Google
│  ├─ app/                      # owner dashboard (calculators, records, billing)
│  ├─ c/[slug]/                 # PUBLIC calculator page
│  ├─ admin/                    # failed conversions, support files, trial extensions
│  └─ api/
│     ├─ calculators/…          # create, update config, publish
│     ├─ c/[slug]/calculate     # public calculate (+ save record)
│     └─ webhooks/paddle        # (from starter kit)
├─ lib/
│  ├─ engine/                   # CalcEngine interface + ironcalc adapter (+ others)
│  ├─ workbook/                 # ExcelJS metadata reader, preflight
│  ├─ detect/                   # deterministic input/output/label rules
│  ├─ match-check/              # engine vs cached-value comparison
│  ├─ billing/                  # BillingProvider interface: paddle (fallback adapters later)
│  ├─ assist/                   # AI Assist interface — NO-OP stub in MVP
│  └─ db/                       # Drizzle schema + queries
├─ fixtures/workbooks/          # fidelity corpus (real, anonymised calculators)
├─ tests/                       # vitest + playwright
└─ docs/                        # these planning docs move here when the repo is created
```

## 4. Environments and config

- `local` (Supabase CLI + Paddle **sandbox**) → `preview` (Vercel preview deploys + Paddle sandbox) → `production`.
- Secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`, `RESEND_API_KEY`, `UPSTASH_REDIS_*`, `ADMIN_EMAILS`.
- Feature flags (env or DB): `TRIAL_TEST_RUNS=3`, `ENABLE_ASSIST=false`.

## 5. Performance targets

| Operation | Target |
|---|---|
| Upload → preview ready (typical 1 MB file) | < 20 s |
| Calculate (warm) | < 300 ms server time |
| Calculate (cold start) | < 2 s |
| Public page first load on 4G | < 2.5 s LCP |

Serialized engine models are cached in memory per warm function instance (LRU, keyed by `version_id`).
