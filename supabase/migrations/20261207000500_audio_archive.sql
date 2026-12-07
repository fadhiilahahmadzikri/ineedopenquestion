-- 20261207000500_audio_archive.sql
create type public.archive_platform as enum (
  'discord_webhook',
  'telegram_bot',
  'generic_webhook'
);

create type public.archive_batch_status as enum (
  'sending',
  'sent',
  'completed',
  'failed'
);

create table public.archive_destinations (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  platform         public.archive_platform not null,
  encrypted_config text not null,
  masked_target    text not null,
  is_enabled       boolean not null default true,
  created_by       uuid references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.archive_batches (
  id                   uuid primary key default gen_random_uuid(),
  interview_id         uuid references public.interviews(id) on delete set null,
  destination_ids      uuid[] not null,
  status               public.archive_batch_status not null default 'sending',
  file_count           integer not null default 0 check (file_count >= 0),
  total_audio_bytes    bigint not null default 0 check (total_audio_bytes >= 0),
  zip_part_count       integer not null default 0 check (zip_part_count >= 0),
  deleted_from_storage boolean not null default false,
  error_message        text,
  created_by           uuid references auth.users(id) on delete set null,
  created_at           timestamptz not null default now(),
  completed_at         timestamptz
);

create index archive_batches_created_idx on public.archive_batches (created_at desc);

alter table public.answers
  add column audio_archived_at timestamptz,
  add column audio_archive_batch_id uuid references public.archive_batches(id) on delete set null;

create index answers_unarchived_audio_idx
  on public.answers (created_at asc)
  where audio_path is not null and audio_archived_at is null;

alter table public.archive_destinations enable row level security;
alter table public.archive_batches      enable row level security;

revoke all on public.archive_destinations, public.archive_batches from public, anon, authenticated;
grant select on public.archive_batches to authenticated;

create policy admin_read on public.archive_batches
  for select to authenticated using ((select public.is_admin()));
