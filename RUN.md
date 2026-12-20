# Running xlai

## Local mode (no accounts needed)

```sh
npm install
npm run dev          # http://localhost:3000
```

Local mode keeps data in `./data` (git-ignored): a JSON database plus uploaded files.

| Service | Local mode behaviour |
|---|---|
| Sign-in | Email code. The code is printed in the terminal **and shown on the page** (dev only). |
| Storage / database | JSON file + `./data/files` |
| Payments | `/app/billing` activates a plan instantly, no payment |
| Email | Printed to the terminal |
| Admin | Set `ADMIN_EMAILS=you@example.com` in `.env.local`, then sign in with that email |

Try it: sign in, upload any file from `fixtures/workbooks/synthetic/` (for example `term-life-quote.xlsx`), step through the 3-step wizard, open the calculator, then pick a plan on Billing and press "Make my calculator live". The public link is `/c/<slug>`.

## Checks

```sh
npm run typecheck
npm test                       # pipeline, visitor path vs Excel, Paddle signature/mapping
npx next build && XLAI_DATA_DIR=./data-smoke npx next dev -p 3101    # in another terminal:
BASE=http://localhost:3101 XLAI_DATA_DIR=./data-smoke node scripts/smoke.mjs   # 50 end-to-end checks
```

## Paddle sandbox (local)

Paddle must reach your webhook URL, so expose your machine with a tunnel (Cloudflare Tunnel or ngrok) pointing at `localhost:3000`, and set the notification destination in the Paddle sandbox to `https://<tunnel>/api/webhooks/paddle`. See `.env.example` for the variables. With the four plan prices and the two keys set, `/app/billing` switches from dev activation to the real Paddle.js checkout, and `POST /api/webhooks/paddle` keeps subscriptions in sync (signature checked).

## What is not wired yet

- **Supabase** (`supabase/migrations/0001_init.sql` is written but unused): the store adapter, Supabase Auth, and signed direct uploads. Until then the app can only run on a machine with a writable disk, not on Vercel.
- Google sign-in (needs Supabase Auth), Sentry, PostHog, the Excelize fallback engine, `.xls` conversion, reminder emails (trial day 3/10, quota 80%), and per-visitor password protection.
- The legal pages are placeholders: have a lawyer review them.
