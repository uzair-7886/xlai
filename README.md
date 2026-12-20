# xlai

Turn an Excel calculator into a live web calculator. Upload a workbook, confirm the inputs and results xlai finds, and publish it as a shareable page that gives the same answers as Excel.

https://github.com/user-attachments/assets/c6bdf0c4-b4f9-40f3-80ee-28075e70ddde

<p align="center"><sub>The 3-minute demo. <a href="docs/media/xlai-demo.mp4">Download it in full quality</a> (1080p, 46 MB). The example company, people and deals in it are made up.</sub></p>

## Features

- **Upload `.xlsx`, get a calculator.** The workbook is parsed, checked and turned into a web form with no building or formula rewriting.
- **Match Check.** Every formula is recalculated by the engine and compared with the value Excel saved in the file. The report shows exactly which cells match.
- **Automatic field detection.** Inputs, results and labels are found with deterministic rules on the formula dependency graph plus Excel conventions: unlocked cells, data-validation lists, fill colours, adjacent labels and number formats. The owner confirms them in a 3-step review.
- **Preflight.** Functions and patterns the engine is known to get wrong are flagged before publishing.
- **Inspect.** A read-only sheet viewer and a formula trace showing what each cell uses and what uses it.
- **Public calculator.** Hosted at `/c/<slug>`, mobile-friendly, branded with the owner's colour and contact details. It can be shared by link, QR code or an embed `<iframe>`.
- **Server-side calculation.** Formulas never reach the browser. The public calculate endpoint is rate limited per IP.
- **Saved results.** Visitors can save a result. The owner gets a searchable record of every calculation, with a reference number and CSV export.
- **Versions.** Upload a new version of a workbook, and the review is pre-filled from the previous configuration.
- **Accounts and billing.** Email-code and Google sign-in, plans through Paddle Billing (subscriptions synced by a signed webhook), and an admin view.

## How it works

```
upload ─▶ read workbook ─▶ preflight ─▶ Match Check ─▶ detect fields ─▶ review (3 steps) ─▶ publish
                                            │                                                  │
                                    IronCalc engine ◀──────── POST /api/c/<slug>/calculate ────┘
```

1. **Read** (`lib/workbook`): ExcelJS reads cells, formulas, cached values, styles, data validation and protection.
2. **Calculate** (`lib/engine`): IronCalc evaluates the workbook behind a `CalcEngine` interface, so the engine can be swapped.
3. **Verify** (`lib/match-check`): engine results are compared cell by cell with Excel's cached values, with a relative tolerance and a small absolute floor, so floating-point noise is not reported as a difference.
4. **Detect** (`lib/detect`): pure functions over the workbook and its dependency graph propose inputs, results and labels. No AI is involved, so the same file always gives the same result.
5. **Serve** (`app/c/[slug]`, `app/api/c/[slug]`): the published calculator posts inputs to the server, which writes them into the workbook, recalculates and returns only the result cells.

## Tech stack

| Area | Choice |
|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Formula engine | [IronCalc](https://github.com/ironcalc/IronCalc) (`@ironcalc/nodejs`) |
| Workbook parsing | ExcelJS, JSZip |
| Validation | Zod |
| Storage | Store adapter (`lib/store`). The bundled adapter keeps a JSON database and uploaded files in a data directory. A Postgres schema is in `supabase/migrations` |
| Billing | Paddle Billing (Paddle.js checkout, signed webhooks) |
| Email | Resend |
| Rate limiting | Upstash Redis, with an in-memory fallback |
| Tests | Vitest, plus a Playwright end-to-end script |

## Getting started

Requires Node.js 20.9 or later.

```sh
npm install
npm run dev          # http://localhost:3000
```

With no environment variables set, the app runs in local mode:

| Service | Local mode |
|---|---|
| Sign-in | Email code, printed in the terminal and shown on the page |
| Storage | JSON database and files in `./data` (set `XLAI_DATA_DIR` to change it) |
| Billing | `/app/billing` activates a plan instantly, with no payment |
| Email | Printed to the terminal |
| Admin | Set `ADMIN_EMAILS=you@example.com` in `.env.local`, then sign in with that email |

To try it, sign in, upload a file from `fixtures/workbooks/synthetic/` (for example `term-life-quote.xlsx`), go through the review, then publish the calculator from Billing. Its public page is `/c/<slug>`.

## Configuration

Copy `.env.example` to `.env.local` and fill in what you need. Every group is optional:

- **Supabase:** project URL and anon key enable Google sign-in through Supabase Auth.
- **Paddle:** API key, webhook secret, client token and price IDs. When set, Billing uses the real Paddle checkout, and `POST /api/webhooks/paddle` keeps subscriptions in sync. To test the webhook locally, expose port 3000 with a tunnel (Cloudflare Tunnel or ngrok) and point the Paddle sandbox notification destination at `https://<tunnel>/api/webhooks/paddle`.
- **Resend:** sends sign-in codes and notifications.
- **Upstash Redis:** shared rate limiting for the public endpoint.
- **PostHog / Sentry:** analytics and error reporting.
- **App:** `NEXT_PUBLIC_APP_URL`, `SESSION_SECRET` (use a long random string), `ADMIN_EMAILS`.

## Testing

```sh
npm run typecheck
npm test             # pipeline, visitor path vs Excel, Paddle signature and mapping
```

End-to-end smoke test (50 checks):

```sh
npx next build
XLAI_DATA_DIR=./data-smoke npx next dev -p 3101
# in another terminal
BASE=http://localhost:3101 XLAI_DATA_DIR=./data-smoke node scripts/smoke.mjs
```

The fixtures in `fixtures/workbooks/synthetic/` are 25 calculators covering finance, insurance pricing and operations. Each was built and calculated by Excel itself, so the tests compare against real Excel answers.

## Project structure

| Path | What |
|---|---|
| `app/` | Pages and API routes: owner dashboard, review, records, billing, admin, and the public calculator |
| `components/` | React components |
| `lib/workbook/` | Workbook reading and preflight |
| `lib/engine/` | `CalcEngine` interface and the IronCalc adapter |
| `lib/match-check/` | Engine-vs-Excel comparison |
| `lib/detect/` | Input, result and label detection |
| `lib/store/` | Storage adapter |
| `lib/auth/`, `lib/billing/` | Sign-in and Paddle integration |
| `tests/` | Vitest suites |
| `scripts/` | End-to-end smoke test and the in-app demo recorder |
| `fixtures/workbooks/` | Test workbooks with Excel's answers |
| `supabase/migrations/` | Postgres schema |
