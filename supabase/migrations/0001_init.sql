-- xlai schema (docs/08 §6). NOT used yet: the app runs on the local JSON store until the Supabase adapter
-- (lib/store/supabase.ts) is written. Field names map 1:1 to lib/store/types.ts.
create extension if not exists citext;
create extension if not exists pg_trgm;

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  email citext not null unique,
  full_name text, phone text, country text,
  timezone text not null default 'UTC',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table subscriptions (
  user_id uuid primary key references profiles on delete cascade,
  provider text not null default 'paddle',
  plan text not null check (plan in ('starter','pro','business')),
  interval text not null check (interval in ('month','year')),
  status text not null check (status in ('active','past_due','canceled','expired')),
  provider_customer_id text,
  provider_subscription_id text unique,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

create table calculators (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  slug citext not null unique,
  title text not null, description text not null default '',
  status text not null default 'draft' check (status in ('draft','preview','published','unpublished')),
  live_version_id uuid,
  trial_runs_used integer not null default 0,
  save_mode text not null default 'optional' check (save_mode in ('off','optional','required')),
  branding jsonb not null default '{}',
  run_seq integer not null default 0,
  preview_expires_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index on calculators (owner_id);

create table calculator_versions (
  id uuid primary key default gen_random_uuid(),
  calculator_id uuid not null references calculators on delete cascade,
  version_no integer not null,
  source_filename text not null, source_sha256 text not null,
  engine text not null, engine_version text not null,
  preflight jsonb, detection jsonb, config jsonb, match_report jsonb,
  status text not null default 'processing' check (status in ('processing','ready','failed')),
  error text,
  created_at timestamptz not null default now(),
  unique (calculator_id, version_no)
);
alter table calculators add constraint calculators_live_version_fk foreign key (live_version_id) references calculator_versions;

create table runs (
  id bigint generated always as identity primary key,
  calculator_id uuid not null references calculators on delete cascade,
  version_id uuid not null references calculator_versions,
  source text not null check (source in ('trial','owner','public')),
  reference_no integer not null,
  inputs jsonb not null, outputs jsonb not null,
  saved boolean not null default false,
  contact_name text, contact_phone text, contact_email text, note text,
  created_at timestamptz not null default now(),
  unique (calculator_id, reference_no)
);
create index on runs (calculator_id, created_at desc);
create index runs_contact_trgm on runs using gin (contact_name gin_trgm_ops);

create table usage_monthly (
  owner_id uuid not null references profiles on delete cascade,
  period date not null,
  runs integer not null default 0,
  primary key (owner_id, period)
);

create table support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles on delete set null,
  email text,
  version_id uuid references calculator_versions on delete set null,
  kind text not null default 'help' check (kind in ('help','done_for_you')),
  message text, file_key text,
  status text not null default 'open' check (status in ('open','in_progress','done')),
  created_at timestamptz not null default now()
);

-- Atomic per-owner monthly quota (docs/08 §6): returns a row only if still under the limit.
create or replace function take_quota(p_owner uuid, p_limit integer) returns integer language sql as $$
  insert into usage_monthly (owner_id, period, runs) values (p_owner, date_trunc('month', now())::date, 1)
  on conflict (owner_id, period) do update set runs = usage_monthly.runs + 1 where usage_monthly.runs < p_limit
  returning runs;
$$;

-- Per-calculator reference numbers, atomically.
create or replace function next_run_ref(p_calc uuid) returns integer language sql as $$
  update calculators set run_seq = run_seq + 1 where id = p_calc returning 1000 + run_seq;
$$;

-- RLS: owners see only their own rows. Public calculator access goes only through server routes (service role).
alter table profiles enable row level security;
alter table subscriptions enable row level security;
alter table calculators enable row level security;
alter table calculator_versions enable row level security;
alter table runs enable row level security;
alter table usage_monthly enable row level security;
alter table support_requests enable row level security;

create policy own_profile on profiles for select using (id = auth.uid());
create policy own_profile_update on profiles for update using (id = auth.uid());
create policy own_subscription on subscriptions for select using (user_id = auth.uid());
create policy own_calculators on calculators for all using (owner_id = auth.uid());
create policy own_versions on calculator_versions for all using (calculator_id in (select id from calculators where owner_id = auth.uid()));
create policy own_runs on runs for select using (calculator_id in (select id from calculators where owner_id = auth.uid()));
create policy own_usage on usage_monthly for select using (owner_id = auth.uid());
create policy own_support on support_requests for select using (user_id = auth.uid());

-- Private storage bucket for workbooks (src/…) and serialized engine models (models/…).
insert into storage.buckets (id, name, public) values ('workbooks', 'workbooks', false) on conflict do nothing;
