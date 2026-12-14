-- 20261215000300_tenant_stt_connectors.sql
-- Adds DB-backed encrypted multi-key STT connectors per tenant, optional round-robin state,
-- and per-connector usage attribution on groq_usage_ledger.

create table if not exists public.stt_connectors (
  id                     uuid primary key default gen_random_uuid(),
  tenant_id              text not null references public.workspaces(id) on delete cascade,
  provider               text not null default 'groq' check (provider in ('groq')),
  name                   text not null check (char_length(trim(name)) between 1 and 80),
  encrypted_api_key      text not null,
  masked_key             text not null,
  is_enabled             boolean not null default true,
  priority               integer not null default 0 check (priority >= 0),
  cooldown_until         timestamptz,
  quota_exhausted_until  timestamptz,
  invalid_key_reason     text,
  last_error_message     text,
  last_used_at           timestamptz,
  usage_count            integer not null default 0 check (usage_count >= 0),
  created_by_clerk_user_id text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index if not exists stt_connectors_tenant_order_idx
  on public.stt_connectors (tenant_id, priority asc, created_at asc);

alter table public.stt_connectors enable row level security;
revoke all on public.stt_connectors from public, anon, authenticated;

create table if not exists public.tenant_stt_settings (
  tenant_id           text primary key references public.workspaces(id) on delete cascade,
  round_robin_enabled boolean not null default false,
  rr_cursor           integer not null default 0 check (rr_cursor >= 0),
  updated_at          timestamptz not null default now()
);

alter table public.tenant_stt_settings enable row level security;
revoke all on public.tenant_stt_settings from public, anon, authenticated;

alter table public.groq_usage_ledger
  add column if not exists tenant_id text references public.workspaces(id) on delete cascade,
  add column if not exists connector_id uuid references public.stt_connectors(id) on delete set null;

create index if not exists groq_usage_ledger_tenant_created_idx
  on public.groq_usage_ledger (tenant_id, created_at desc);

create index if not exists groq_usage_ledger_connector_created_idx
  on public.groq_usage_ledger (connector_id, created_at desc);
