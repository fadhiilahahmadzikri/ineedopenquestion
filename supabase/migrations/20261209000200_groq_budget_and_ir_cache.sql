-- 20261209000200_groq_budget_and_ir_cache.sql
-- Adds persistent Groq usage ledger, org rate-limit pause state, and sha256 raw/IR transcription cache.

create table if not exists public.groq_usage_ledger (
  id                uuid primary key default gen_random_uuid(),
  chunk_index       integer not null default 0 check (chunk_index >= 0),
  model             text not null,
  status_code       integer not null check (status_code >= 0),
  audio_duration_ms integer not null default 0 check (audio_duration_ms >= 0),
  billed_seconds    integer not null check (billed_seconds >= 0),
  latency_ms        integer not null default 0 check (latency_ms >= 0),
  retry_after_sec   integer check (retry_after_sec >= 0),
  error_code        text,
  created_at        timestamptz not null default now()
);

create index if not exists groq_usage_ledger_created_idx
  on public.groq_usage_ledger (created_at desc);

alter table public.groq_usage_ledger enable row level security;
revoke all on public.groq_usage_ledger from public, anon, authenticated;
grant select on public.groq_usage_ledger to authenticated;

create policy admin_read on public.groq_usage_ledger
  for select to authenticated using ((select public.is_admin()));

create table if not exists public.groq_budget_state (
  id           smallint primary key default 1 check (id = 1),
  paused_until timestamptz,
  last_429_at  timestamptz,
  last_reason  text,
  updated_at   timestamptz not null default now()
);

insert into public.groq_budget_state (id) values (1) on conflict (id) do nothing;

alter table public.groq_budget_state enable row level security;
revoke all on public.groq_budget_state from public, anon, authenticated;
grant select on public.groq_budget_state to authenticated;

create policy admin_read on public.groq_budget_state
  for select to authenticated using ((select public.is_admin()));

create table if not exists public.groq_transcription_cache (
  cache_key        text primary key,
  audio_sha256     text not null,
  model            text not null,
  language         text not null,
  params_hash      text not null,
  duration_ms      integer not null check (duration_ms >= 0),
  manifest_json    jsonb not null default '{}'::jsonb,
  raw_chunks_json  jsonb not null default '[]'::jsonb,
  ir_json          jsonb not null default '{}'::jsonb,
  prompt_hint      text,
  hit_count        integer not null default 0 check (hit_count >= 0),
  created_at       timestamptz not null default now(),
  last_accessed_at timestamptz not null default now()
);

create index if not exists groq_transcription_cache_sha_idx
  on public.groq_transcription_cache (audio_sha256);

alter table public.groq_transcription_cache enable row level security;
revoke all on public.groq_transcription_cache from public, anon, authenticated;
grant select on public.groq_transcription_cache to authenticated;

create policy admin_read on public.groq_transcription_cache
  for select to authenticated using ((select public.is_admin()));
