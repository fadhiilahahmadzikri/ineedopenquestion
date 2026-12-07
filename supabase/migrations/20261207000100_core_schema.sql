-- 20261207000100_core_schema.sql
create type public.interview_status  as enum ('draft', 'published', 'archived');
create type public.session_status    as enum ('in_progress', 'completed', 'abandoned');
create type public.input_method      as enum ('voice', 'tap', 'skip');
create type public.transcript_source as enum ('web_speech', 'server_stt', 'none');
create type public.branch_polarity   as enum ('positive', 'negative');

create table public.interviews (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title                text not null,
  status               public.interview_status not null default 'draft',
  published_version_id uuid,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table public.interview_versions (
  id           uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews(id) on delete cascade,
  version      integer not null check (version > 0),
  definition   jsonb not null,
  checksum     text not null,
  created_at   timestamptz not null default now(),
  unique (interview_id, version)
);

alter table public.interviews
  add constraint interviews_published_version_fk
  foreign key (published_version_id) references public.interview_versions(id) on delete set null;

-- Published versions are immutable (Paradigm P7).
create function public.forbid_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'interview_versions are immutable';
end $$;

create trigger interview_versions_immutable
  before update on public.interview_versions
  for each row execute function public.forbid_update();

create table public.interview_sessions (
  id                   uuid primary key default gen_random_uuid(),
  interview_version_id uuid not null references public.interview_versions(id),
  status               public.session_status not null default 'in_progress',
  token_hash           text not null,
  locale               text not null,
  consent_text_version text not null,
  consented_at         timestamptz not null,
  user_agent           text,
  capability           jsonb not null default '{}'::jsonb,
  metadata             jsonb not null default '{}'::jsonb,
  started_at           timestamptz not null default now(),
  last_seen_at         timestamptz not null default now(),
  completed_at         timestamptz
);
create index interview_sessions_version_status_idx
  on public.interview_sessions (interview_version_id, status, started_at desc);

create table public.answers (
  id                    uuid primary key,
  session_id            uuid not null references public.interview_sessions(id) on delete cascade,
  question_id           text not null,
  input_method          public.input_method not null,
  polarity              public.branch_polarity,
  transcript            text,
  transcript_source     public.transcript_source not null default 'none',
  transcript_confidence real check (transcript_confidence between 0 and 1),
  audio_path            text,
  audio_mime            text,
  audio_duration_ms     integer check (audio_duration_ms >= 0),
  audio_size_bytes      bigint check (audio_size_bytes >= 0),
  capture_strategy      text,
  degraded_reason       text,
  created_at            timestamptz not null default now(),
  superseded_at         timestamptz,
  superseded_reason     text check (superseded_reason in ('replaced', 'branch_changed')),
  check ((superseded_at is null) = (superseded_reason is null))
);

create unique index answers_one_active_per_question
  on public.answers (session_id, question_id) where superseded_at is null;
create index answers_session_idx on public.answers (session_id, created_at);

create table public.session_events (
  id          bigint generated always as identity primary key,
  session_id  uuid not null references public.interview_sessions(id) on delete cascade,
  type        text not null,
  payload     jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);
create index session_events_session_idx on public.session_events (session_id, occurred_at);

create table public.app_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
