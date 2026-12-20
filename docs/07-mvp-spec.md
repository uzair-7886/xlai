# 07 — MVP spec

**Goal:** a non-technical owner uploads an Excel calculator, sees it working as a web page with proof it matches Excel, pays, and shares a link. Visitors use it on any phone, and every calculation can be saved as a record.

**MVP success metrics (60 days after launch):** ≥ 50 uploads · ≥ 60% of uploads reach a working preview · ≥ 5% preview → paid · ≥ 10 paying owners · median upload → preview < 5 min.

Priority key: **M** = must (launch blocker) · **S** = should (in MVP if time allows) · **C** = could (post-MVP).

## 1. Roles

| Role | Who | Can |
|---|---|---|
| **Owner** | Our customer | Upload, review, preview, pay, publish, view records, manage settings |
| **Visitor** | Owner's client/staff/public | Use a published calculator, optionally save a result |
| **Admin** | Us | View failed conversions and support files, extend trials, help users |

## 2. Main journey

```
Sign in (email code) → Upload .xlsx → [Preflight + Detect + Match Check]
  → Review wizard (3 steps) → Preview (3 test runs)
  → Choose plan → Pay (Paddle checkout, local currency)
  → Publish → Share link / WhatsApp / QR / embed
  → Visitors calculate (+ save) → Owner sees records
```

## 3. Features and acceptance criteria

### F1 Sign-in (M)
- Email + **6-digit code** (valid 10 min); Google sign-in. No passwords.
- First sign-in asks for name, country, time zone (auto-detected) and phone (optional, "so we can help you set up").
- **AC:** a new user can go from the landing page to the upload screen in ≤ 3 screens.

### F2 Upload (M)
- Accepts **.xlsx and .xlsm** (macros ignored), **≤ 5 MB**. Drag-and-drop or a big "Choose your Excel file" button.
- `.xls` (S): show a 3-picture guide, "In Excel: File → Save As → Excel Workbook (.xlsx)". Phase 2: auto-convert.
- A progress screen with plain steps: "Reading your file… Checking formulas… Comparing with Excel…"
- **AC:** a 1 MB typical file reaches the review wizard in < 20 s. Failures show a human-readable reason and a **"Send this file to our team"** button (creates a support ticket with the file).

### F3 Preflight (M)
Before conversion, scan the file and explain findings in plain words.

| Finding | Behaviour |
|---|---|
| Macros / VBA / buttons | ⚠ "Buttons and macros won't run. Formulas will." Continue |
| Links to other files | ⛔ "This file uses numbers from another file (*name*). Copy them into this file and upload again." |
| Unsupported functions | ⚠ List them by name with affected cells; the affected answers are marked unavailable |
| Pivot tables, What-If data tables, Goal Seek/Solver, Power Query | ⚠ "This part won't work online", plus the location |
| Circular references / iterative calc | ⛔ in MVP |
| Charts, images, conditional formatting | ℹ Ignored in the MVP (charts: post-MVP) |
| Very large (> 50k formula cells) | ⛔ "Too large for now" + contact us |

**AC:** every preflight message names the sheet and cell in Excel terms ("Sheet *Quote*, cell *D14*") and gives one clear next step.

### F4 Automatic detection (M) — deterministic, no AI
- Detect **input boxes**, **answers** and **labels** using the rules in [08 §4](08-architecture.md).
- Detect field types: number, currency, percent, date, dropdown (from Excel data-validation lists), yes/no (validation list of two values), text.
- Use Excel's number formats for display (decimals, currency symbol, %).
- **AC:** on the fidelity corpus, ≥ 80% of files need **no** owner correction of inputs/outputs. The rest are fixable with click-to-fix in < 2 min.

### F5 Match Check (M)
- Recompute the workbook with its saved values and compare **every formula cell** to Excel's cached result (numbers: relative tolerance 1e-9 or abs 1e-9; text/booleans: exact).
- Show the owner: **"✔ 142 of 142 results match your Excel"**, or "⚠ 3 results differ", with the cells, Excel's value and our value, and a "Get help" button.
- If a cached value is missing (file saved without calculation), say: "Open in Excel, press Save, and upload again for a full check."
- **AC:** the Match Check result is stored per version and visible on the calculator's page in the dashboard.

### F6 Review wizard (M) — 3 steps, one question per screen
1. **"What should we call this calculator?"** (prefilled from the sheet title or file name) + optional short description.
2. **"These are the boxes people will fill in."** A list of detected inputs with label, type and example value. Per row: rename, change type, turn off. Button: **"Something's missing — show me my sheet."**
3. **"These are the answers we'll show."** Detected outputs. Rename, reorder (up/down buttons, no drag-only), mark one as **main answer** (shown biggest), turn off.

**Click-to-fix sheet view (M):** a read-only HTML grid of the selected sheet, with cell values, bold and fills. Tap a cell, then "Make this a box to fill in" / "Show this as an answer" / "Remove". Sheet tabs at the bottom like Excel.

**AC:** the wizard works on a 360-px-wide phone and on desktop; every action is reversible; "Back" never loses edits.

### F7 Preview and trial (M)
- The calculator renders at its real URL `getxlai.com/c/<slug>` with a **"Preview — only you can see this"** ribbon.
- **Owner-only** (requires sign-in as the owner). The public sees "This calculator isn't published yet."
- **Trial: 3 test calculations** (config `TRIAL_TEST_RUNS`). After that, "Calculate" shows the plan picker. *(Alternative pending decision: view-only, 0 runs.)*
- The preview is kept 14 days, with reminder emails on day 3 and day 10.
- **AC:** the limit is enforced server-side in the calculate API, not just the UI.

### F8 Plans and payment (M)
- Plan picker ([02 §4](02-positioning-usp-pricing.md)) with prices **localised by Paddle.js** (USD, GBP, EUR, AUD, CAD, …); monthly/annual toggle, **annual selected by default**; "14-day money-back guarantee" shown next to the button.
- Paddle overlay checkout (from the starter kit; card, PayPal, Apple Pay, Google Pay) → webhook → `subscriptions.status = active`.
- One-time product: **Done-for-you setup** ($99), bought from the upload-failure screen or the dashboard. It creates a support request.
- Billing page: current plan, renewal date, invoices and payment method (Paddle customer portal), cancel, switch plan.
- Failed renewal (`past_due`): Paddle retries; we email the owner; the calculator stays live through Paddle's dunning period, then becomes unavailable to the public.
- **AC:** a Paddle sandbox purchase activates the plan within 10 s of the webhook; plan limits change immediately; cancel → stays active until period end.

### F9 Publish and share (M)
- "Publish" (needs an active subscription and a free calculator slot on the plan).
- Share panel: **copy link**, **email** (prefilled), **text/WhatsApp share**, **QR code** (download PNG for business cards, flyers, office counters), **embed code** (S: iframe snippet for the owner's website).
- Custom slug (letters, numbers, hyphens; unique).
- **AC:** a published link works logged-out on Android Chrome, iOS Safari and desktop browsers.

### F10 Visitor calculator page (M)
- Header: owner's logo (Pro) or name, calculator title, description.
- Fields grouped by sheet/section, labels **above** fields, help text under labels, units shown (e.g. "years", "$", "%").
- One big **"Calculate"** button (no live recalculation, which is less confusing for this audience and keeps server cost predictable). **"Start again"** clears the inputs.
- Results card: the **main answer** in large text, other answers below, each with its label and Excel formatting.
- **Save this result** (owner setting: off / optional / required): name + phone/email + note → stored in records. Success message: "Saved. Reference #1043."
- **Print** button → print-friendly layout with date, inputs, answers, reference number and owner branding.
- Footer: "Made with xlai" (Starter) + owner contact (optional).
- Validation: required fields, min/max from Excel data validation, numbers with commas accepted ("1,500,000"). Errors in plain words next to the field.
- **AC:** a visitor completes a calculation on a phone with a large-text setting without horizontal scrolling. Calculate responds in < 1 s when warm.

### F11 Records — "the calculator's database" (M)
- Every calculation by a visitor or owner is stored (inputs, answers, version, time). Saved results also store name/contact.
- Owner view: a table with date, name, main answer and reference; search by name/phone/reference; filter by date; open a record → full inputs/answers + **Print**.
- **CSV download** (Pro).
- Quotas: Starter 500 calculations/month, Pro 5,000. At 80% the owner gets an email; at 100% visitors see "This calculator is busy, please try later" and the owner gets an upgrade email. **Records are never deleted when a quota is hit.**
- **AC:** records list loads < 1 s for 10k records (paginated).

### F12 Update the calculator (M)
- "Upload a new version" → same pipeline → the wizard is pre-filled by matching cells by **sheet + address** (and by label text if moved) → publish replaces the live version; **the link stays the same**.
- Old versions are kept (read-only) and records keep their `version_id`.
- **AC:** re-uploading an unchanged file needs zero wizard edits.

### F13 Calculator settings (M/S)
- M: rename, change slug, unpublish, delete (with typed confirmation), save-result mode.
- S (Pro): logo upload, brand colour, password protection, hide "Made with xlai".

### F14 Help everywhere (M)
- A fixed **"Need help?"** button on every owner screen that opens: live chat (Crisp/Tawk), email, **"Book a free 15-minute call"** (Cal.com, shown in the owner's time zone), and WhatsApp. A short "How it works" video on the upload screen.
- "Send this file to our team" on any failure (done-for-you funnel).
- Reply-time promise shown in the panel ("We usually reply within a few hours").

### F15 Admin (M)
- `/admin` (allow-listed emails): users and plans, failed conversions (download file, error), support requests and done-for-you orders, extend a trial or preview manually.

### F16 Emails (M)
Sign-in code · "Your calculator preview is ready" · trial reminders · welcome after purchase (receipts come from Paddle) · payment failed / past due · quota warnings · "Your calculator is live" (with link + QR).

## 4. Calculator lifecycle and paywall rules

```
draft ──(conversion ok)──► preview ──(publish + active plan)──► published
  ▲                           │                                     │
  └─(new version upload)──────┴──────────(unpublish / plan lapsed)──┘
```

| State | Who can open | Calculate allowed |
|---|---|---|
| `draft` (processing/failed) | Owner | No |
| `preview` | Owner only | 3 test runs total per calculator (trial); unlimited if the owner has an active plan |
| `published` | Anyone (or with password) | Yes, within the monthly quota |
| plan ended (canceled at period end, or unpaid after Paddle's retries) | Public sees "temporarily unavailable" | No; owner keeps preview access and records (kept 90 days, export available) |

## 5. Excel support in the MVP

| Supported | Partial | Not in MVP |
|---|---|---|
| Formulas across multiple sheets; hidden calculation sheets; named ranges; common maths/stats/logical/text/date/lookup/financial functions (exact list = the chosen engine's, verified by the corpus); data-validation dropdowns; number formats; merged-cell labels | Dynamic arrays / spill (engine-dependent); TODAY()/NOW() (server time, owner's timezone setting); volatile RAND (allowed, flagged) | VBA/macros/form buttons; charts (post-MVP); pivot tables; What-If data tables; Goal Seek/Solver; external links; Power Query; circular/iterative calcs; images; `.xls` (guide only) |

## 6. UX rules for older users (apply to every screen)

1. **Text:** 18px base (never below 16px); line height ≥ 1.5; sans-serif; a visible **A / A+ / A++** text-size switch that is remembered.
2. **Contrast:** WCAG 2.2 AA minimum (4.5:1), AAA (7:1) for body text where possible. Never use colour alone to signal state.
3. **Targets:** buttons and inputs ≥ 48px tall; spacing ≥ 8px between targets.
4. **One main action per screen**, as a full-width primary button with a verb ("Upload my Excel", "Calculate", "Publish my calculator").
5. **Plain words.** Never "cells", "inputs/outputs", "ranges", "deploy" or "slug" in the UI. Use "boxes to fill in", "answers", "web address", "make it live".
6. **Labels above fields**, never placeholder-only. Show an example under the field ("e.g. 2,500,000").
7. **No hover-only or gesture-only actions**; no drag-only reordering; no auto-advancing carousels; no time limits (except the sign-in code, which shows a "send a new code" button).
8. **Errors:** say what happened and what to do, next to the problem, in one sentence.
9. **Confirm destructive actions** with plain consequences ("People with the link won't be able to use it").
10. **Human help is always one tap away** ("Need help?" button: chat, email, call).
11. **Other languages** (Spanish, French, Arabic, …): post-MVP (C). Keep every string in an i18n file from day one. Dates and numbers follow the visitor's locale unless the Excel format fixes them.

## 7. Non-functional requirements

| Area | Requirement |
|---|---|
| Security | Supabase RLS on all owner tables; the public calculate API uses the service role and never exposes formulas or the workbook; uploads in a private bucket with signed URLs; rate-limit calculate (e.g. 30/min per IP per calculator); validate all inputs against config types |
| Privacy | Workbooks and records belong to the owner; "Delete my account and data" button (hard delete within 7 days); records export; no data sent to third-party AI in the MVP; privacy policy names subprocessors (Supabase, Vercel, Paddle, Resend, PostHog); GDPR/UK GDPR: owner = controller, xlai = processor, DPA template; cookie consent for EU/UK analytics |
| Reliability | Conversion failures are captured (Sentry + `calculator_versions.status=failed` + admin list); daily DB backups (Supabase) |
| Accessibility | WCAG 2.2 AA; keyboard navigation; screen-reader labels on all fields |
| Browsers | Last 2 versions of Chrome, Edge, Safari (iOS/macOS), Samsung Internet; Android 10+ |
| Performance | See [05 §5](05-tech-stack.md) |

## 8. Out of scope for the MVP

AI features (xlai Assist stub only) · team accounts · custom domains · API access · charts · translated UI · EU data hosting · `.xls` auto-convert · offline/browser calculation · editing formulas in the browser · Zapier/webhooks · white-label reseller · native mobile apps.

## 9. Open decisions (owner of the decision: you)

1. Trial: **3 test runs** (recommended) vs view-only.
2. Default "save result" mode for new calculators: **optional** (recommended) vs off.
3. Final prices after 10 customer conversations ($15/$39 monthly, $144/$372 annual are the starting hypotheses).
4. Launch geography focus: **US + UK first** (recommended; largest English-speaking SMB markets, good time-zone overlap with a PKT afternoon/evening support window), then CA/AU/IE.
5. Money-back guarantee length: 14 days (recommended) vs 30 days.
