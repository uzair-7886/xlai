# 08 — Architecture and data model

## 1. System overview

```mermaid
flowchart LR
  subgraph Browser
    O[Owner dashboard]
    V[Visitor calculator page /c/slug]
  end
  subgraph Vercel["Next.js on Vercel"]
    API[API routes]
    CONV[Conversion pipeline]
    CALC[Calculate service]
    ENG[[CalcEngine<br/>IronCalc WASM]]
  end
  subgraph Supabase
    DB[(Postgres)]
    ST[(Storage: workbooks,<br/>engine models, receipts)]
    AU[Auth]
  end
  PAD[Paddle] -- webhooks --> API
  O --> API
  V --> CALC
  API --> CONV --> ENG
  CALC --> ENG
  API --> DB
  CALC --> DB
  CONV --> ST
  CALC --> ST
  O --> AU
```

- **One multi-tenant app.** A "deployed calculator" is a row in `calculators` + a public route `/c/<slug>`; its "database" is its rows in `runs`. No per-customer infrastructure.
- **Calculation is server-side.** The browser sends inputs and gets answers back. The workbook and formulas never leave the server.

## 2. Conversion pipeline (upload → preview)

```mermaid
flowchart TD
  A[Upload .xlsx/.xlsm to private storage] --> B[Preflight<br/>ExcelJS + zip inspection]
  B -->|blocking issue| X[Show plain-language error<br/>+ 'Send to our team']
  B --> C[Load into CalcEngine]
  C --> D[Read metadata<br/>ExcelJS: styles, protection,<br/>validation, names, cached values]
  D --> E[Build dependency graph]
  E --> F[Detect inputs / outputs / labels<br/>deterministic rules §4]
  C --> G[Match Check<br/>engine value vs Excel cached value]
  F --> H[Draft config JSON]
  G --> H
  H --> I[Save calculator_version<br/>status=ready]
  I --> J[Review wizard → owner-approved config]
```

Runs synchronously in one API call for files ≤ 5 MB (target < 20 s). If spike timings exceed that, move it to a background job (Supabase queue / Inngest) with a polling progress screen.

**Preflight checks** (read the .xlsx zip directly where ExcelJS doesn't expose something):
- `xl/vbaProject.bin` present → macros warning.
- `xl/externalLinks/` present → external-links block.
- `xl/pivotTables/` present → pivot warning.
- `TABLE(` (What-If data table) in formulas → warning.
- Functions used ∖ `engine.supportedFunctions()` → unsupported list with cells.
- Workbook calc settings: iterative calc enabled → block.
- Formula count > 50k → block.

## 3. Engine abstraction

```ts
// lib/engine/types.ts
export type CellRef = { sheet: string; address: string };          // e.g. {sheet:"Quote", address:"C5"}
export type CellValue = number | string | boolean | null | { error: string };

export interface CalcEngine {
  readonly name: string;                     // "ironcalc" | "excelize" | "hyperformula"
  readonly version: string;
  supportedFunctions(): Set<string>;
  load(xlsx: Uint8Array): Promise<EngineModel>;
  serialize(model: EngineModel): Uint8Array; // stored in Storage per version
  deserialize(bytes: Uint8Array): EngineModel;
  formulaCells(model: EngineModel): Array<{ ref: CellRef; formula: string }>;
  setValue(model: EngineModel, ref: CellRef, value: CellValue): void;
  evaluate(model: EngineModel): void;
  getValue(model: EngineModel, ref: CellRef): CellValue;
}
```

**Concurrency note:** Node runs one request's synchronous engine work at a time per instance. Each calculate call sets **all** exposed inputs, evaluates, and reads outputs in one synchronous block. Hidden or disabled inputs never change, so the cached model never leaks state between requests.

## 4. Deterministic detection rules (no AI)

All rules are pure functions over `(engine model, ExcelJS metadata, dependency graph)`. They're unit-tested against the fidelity corpus. Weights are config so they can be tuned without code changes.

### 4.1 Dependency graph
- Nodes = cells. Edge `A → F` when formula F references A (named ranges resolved; ranges expanded, or kept as range nodes when > 1,000 cells).
- Use the engine's dependency API if it exposes one; otherwise extract references from formula text with a tokenizer (e.g. fast-formula-parser `DepParser`).
- Mark **reference-table blocks**: ranges with ≥ 2 columns *or* ≥ 2 rows used as the table/lookup argument of `VLOOKUP, HLOOKUP, XLOOKUP, LOOKUP, INDEX, MATCH, SUMIF(S), COUNTIF(S), AVERAGEIF(S)`. Cells inside are *data*, not inputs.

### 4.2 Input score (constant or empty cells that formulas read)

| Signal | Points |
|---|---|
| **Unlocked cell on a protected sheet** | +40 |
| Has **data validation** (list → dropdown; whole/decimal → number with min/max) | +35 |
| Fill colour differs from the sheet's dominant fill (and the same colour is used on ≥ 2 candidates = the owner's "input colour") | +25 |
| Has a text label to the left (same row, ≤ 3 cols) or above (≤ 2 rows) | +20 |
| A single-cell **defined name** points to it | +15 |
| Directly referenced by ≥ 1 formula | +10 (**required** unless validation/unlocked signal) |
| Inside a reference-table block | −40 |
| Long text constant or ends with ":" (it's a label) | −30 |
| On a hidden sheet | −50 |

- **≥ 40** → input (pre-ticked) · **25–39** → shown under "Maybe these too?" (unticked) · **< 25** → ignored.
- **Override:** if a sheet is protected and has unlocked referenced cells, those are *the* inputs for that sheet (the owner's intent is explicit).

### 4.3 Output score (formula cells)

| Signal | Points |
|---|---|
| **No dependents** (graph sink) on a visible sheet | +40 |
| Bold, larger font, border box or distinct fill | +20 |
| Label contains a result word: *total, result, net, payable, premium, amount, instalment/installment, EMI, monthly, annual, grand, final, due, tax, profit, yield, balance, maturity, value, cost, price, quote, payment, savings, ROI* (list is config; other languages later) | +20 |
| Has a text label left/above | +15 |
| On the same sheet as most inputs | +10 |
| Has dependents (intermediate) | −20 |
| On a hidden sheet | −30 |
| Result is text built from other text (dynamic label) | −20 |

- **≥ 50** → answer (pre-ticked), **30–49** → "Maybe", cap 15 pre-ticked (highest scores).
- **Main answer:** highest score; tie → largest font, then bottom-most row.

### 4.4 Labels, units, help, types
- **Label:** first text cell to the left in the same row (≤ 3 cols, merged cells resolved) → else text above (≤ 2 rows) → else `RowHeader — ColumnHeader` for table-like layouts → else humanised defined name (`interest_rate` → "Interest rate") → else "Sheet!A1" flagged *needs review*. Clean up: trim, drop trailing `:`/`*`, collapse spaces.
- **Unit:** short text (≤ 6 chars, e.g. `%`, `years`, `$`, `USD`, `sq ft`, `kg`) immediately to the right.
- **Help text:** Excel note/comment on the cell, or the data-validation input message.
- **Type:** validation list → `choice` (2 values Yes/No/True/False → `yesno`); `%` format → `percent` (store the fraction, show ×100); currency/accounting format → `currency` (symbol from format); date format → `date`; boolean → `yesno`; text → `text`; else `number` (decimals from format).
- **Sections and order:** group by sheet, then by the nearest bold header row above; order by sheet → row → column.

### 4.5 Confidence and fallbacks
- Confidence per calculator = weighted share of inputs/outputs with score ≥ threshold and labels not flagged.
- Low confidence (no inputs found, > 40 inputs, or > 30% of labels flagged) → the wizard opens directly in **click-to-fix sheet view** with a friendly message, plus an offer of free done-for-you setup.

## 5. Match Check
- For every formula cell: `excel = ExcelJS cached result`, `ours = engine.getValue()` after evaluating with the file's own values.
- Equal if both are numbers and `|a−b| ≤ max(1e-9, 1e-9·|b|)`; text/booleans exact; error types equal (`#N/A` = `#N/A`).
- Report: `{ total, matched, mismatched: [{ref, excel, ours}], noCachedValue: n }`, stored on the version.
- Only answer cells and their precedents matter to the user. Show "answers verified: 12/12" first and "all formulas: 1,398/1,402" second.

## 6. Data model (Postgres)

> The Paddle starter kit ships its own `customers`/`subscriptions` tables. Extend them with the columns below, or map them into this shape. The rule is that the app reads entitlements from **one** place.

```sql
-- users: auth.users (Supabase) + profile
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text, phone text, country text,
  timezone text not null default 'UTC',        -- used for TODAY()/NOW(), emails, booking links
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table subscriptions (                   -- synced from Paddle webhooks
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  provider text not null default 'paddle',     -- kept as text so a fallback provider can be added
  plan text not null check (plan in ('starter','pro','business')),
  billing_interval text not null check (billing_interval in ('month','year')),
  status text not null check (status in ('active','past_due','canceled','expired')),
  currency text not null, amount_minor integer not null,
  provider_customer_id text, provider_subscription_id text unique,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table calculators (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  slug citext not null unique,
  title text not null, description text,
  status text not null default 'draft' check (status in ('draft','preview','published','unpublished')),
  live_version_id uuid,                        -- fk to calculator_versions (set after insert)
  trial_runs_used integer not null default 0,
  save_mode text not null default 'optional' check (save_mode in ('off','optional','required')),
  branding jsonb not null default '{}',        -- {logoPath, color, hideBadge}
  password_hash text,
  run_seq integer not null default 0,          -- per-calculator reference numbers
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  published_at timestamptz
);

create table calculator_versions (
  id uuid primary key default gen_random_uuid(),
  calculator_id uuid not null references calculators on delete cascade,
  version_no integer not null,
  source_path text not null, source_filename text not null, source_sha256 text not null,
  engine text not null, engine_version text not null, model_path text,
  preflight jsonb, detection jsonb,            -- raw candidates + scores (for debugging/tuning)
  config jsonb,                                -- owner-approved form config (see §6.1)
  match_report jsonb,
  status text not null default 'processing' check (status in ('processing','ready','failed')),
  error text,
  created_at timestamptz not null default now(),
  unique (calculator_id, version_no)
);

create table runs (                            -- the calculator's "database" of records
  id bigint generated always as identity primary key,
  calculator_id uuid not null references calculators on delete cascade,
  version_id uuid not null references calculator_versions,
  source text not null check (source in ('trial','owner','public')),
  reference_no integer not null,
  inputs jsonb not null, outputs jsonb not null,
  saved boolean not null default false,
  contact_name text, contact_phone text, contact_email text, note text,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index on runs (calculator_id, created_at desc);
create index runs_contact_trgm on runs using gin (contact_name gin_trgm_ops);  -- needs pg_trgm

create table usage_monthly (                   -- plan quota is per owner per month
  owner_id uuid not null references profiles on delete cascade,
  period date not null,                        -- first day of month
  runs integer not null default 0,
  primary key (owner_id, period)
);

create table support_requests (                -- "send this file to our team" + done-for-you orders
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles on delete set null,
  version_id uuid references calculator_versions on delete set null,
  kind text not null default 'help' check (kind in ('help','done_for_you')),
  paddle_transaction_id text,                  -- set for paid done-for-you orders
  message text, file_path text,
  status text not null default 'open' check (status in ('open','in_progress','done')),
  created_at timestamptz not null default now()
);
```

**RLS:** owners can `select/update` only their own `calculators`, `calculator_versions`, `runs`, `support_requests`; `subscriptions` is read-only for owners and written only by the webhook handler (service role). Admins via `is_admin`. Public calculator access goes **only** through server routes using the service role.

**Quota check (atomic):**
```sql
insert into usage_monthly (owner_id, period, runs) values ($1, date_trunc('month', now()), 1)
on conflict (owner_id, period) do update set runs = usage_monthly.runs + 1
where usage_monthly.runs < $2          -- plan limit
returning runs;                        -- no row returned = over quota
```

### 6.1 Calculator config (stored in `calculator_versions.config`)

```json
{
  "title": "Term Life Quote",
  "description": "Estimate your monthly premium.",
  "sections": [{ "id": "s1", "title": "Your details", "sheet": "Quote" }],
  "inputs": [
    { "id": "in_age", "cell": "Quote!C5", "label": "Age", "unit": "years",
      "type": "number", "min": 18, "max": 65, "step": 1, "default": 35,
      "required": true, "section": "s1", "help": "Age at next birthday" },
    { "id": "in_cover", "cell": "Quote!C6", "label": "Cover amount", "type": "currency",
      "min": 50000, "default": 250000, "format": "$#,##0", "section": "s1" },
    { "id": "in_plan", "cell": "Quote!C7", "label": "Term", "type": "choice",
      "options": ["10 years", "20 years", "30 years"], "default": "20 years", "section": "s1" }
  ],
  "outputs": [
    { "id": "out_monthly", "cell": "Quote!F20", "label": "Monthly premium",
      "format": "$#,##0.00", "main": true },
    { "id": "out_total", "cell": "Quote!F24", "label": "Total paid over the term", "format": "$#,##0" }
  ]
}
```

The zod schema for visitor inputs is generated from this config at request time.

## 7. API (Next.js route handlers)

| Method & path | Auth | Purpose |
|---|---|---|
| `POST /api/uploads` | owner | Returns a signed upload URL (private bucket) |
| `POST /api/calculators` | owner | `{uploadPath}` → creates calculator + version, runs the pipeline → `{calculatorId, versionId, status, preflight, matchReport, draftConfig}` |
| `POST /api/calculators/:id/versions` | owner | Re-upload a new version (same pipeline; carries config over by cell/label) |
| `PATCH /api/calculators/:id/versions/:vid/config` | owner | Save wizard edits |
| `GET /api/calculators/:id/versions/:vid/sheet?name=` | owner | Grid data for the click-to-fix view (values + light styles, no formulas) |
| `POST /api/calculators/:id/publish` · `/unpublish` | owner | Needs entitlement + a free slot |
| `PATCH /api/calculators/:id` | owner | Title, slug, save mode, branding, password |
| `POST /api/c/:slug/calculate` | public / owner | `{inputs, save?: {name, phone, email, note}}` → `{outputs, referenceNo?}`. Enforces state, trial, quota, rate limit, password cookie |
| `GET /api/calculators/:id/runs?q=&from=&to=&cursor=` | owner | Records list |
| `GET /api/calculators/:id/runs.csv` | owner (Pro) | CSV export |
| `POST /api/webhooks/paddle` | Paddle signature | Sync subscriptions (starter kit) → our `subscriptions`; `transaction.completed` for the done-for-you product → `support_requests(kind='done_for_you')` |
| `POST /api/support` | owner | "Send this file to our team" |
| `GET /api/admin/support` · `POST /api/admin/calculators/:id/extend-preview` | admin | Support queue; extend a preview or trial manually |

## 8. AI "Assist": stub only in the MVP

```ts
// lib/assist/index.ts
export interface Assist {
  suggestLabels(input: { cells: Array<{ ref: string; label: string; neighbours: string[] }> })
    : Promise<Array<{ ref: string; label?: string; help?: string }>>;
  explainResult(input: { config: unknown; inputs: unknown; outputs: unknown }): Promise<string | null>;
}
export const noopAssist: Assist = {
  async suggestLabels() { return []; },
  async explainResult() { return null; },
};
export const assist: Assist = noopAssist;   // swapped behind ENABLE_ASSIST later
```

Rules for whenever it's implemented: opt-in per owner, suggestions only (the owner approves each one), never sees or produces formulas, and it's in the privacy policy before launch.

## 9. Testing strategy (most important: fidelity)

- `fixtures/workbooks/`: 25–100 real, anonymised calculators (ask early users for permission), each with `expected.json` (approved inputs/outputs + a few input→answer cases computed in real Excel).
- CI runs for each fixture: preflight → detection (compare to expected; report precision/recall) → Match Check (must be 100% on supported files) → calculate cases.
- A dashboard-like test report shows the detection accuracy trend as the rules are tuned.
- Playwright: the full journey (sign-in code via test inbox, upload, wizard, preview limit, Paddle sandbox checkout, publish, visitor calculate + save, records, print view).
