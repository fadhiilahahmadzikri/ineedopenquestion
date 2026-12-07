-- 20261207001000_gdrive_and_ops_monitoring.sql
-- Adds Google Drive destination platform + database backup reporting table for /admin/system.

alter type public.archive_platform add value if not exists 'google_drive';

create table if not exists public.db_backup_runs (
  id                 uuid primary key default gen_random_uuid(),
  run_id             text not null unique,
  status             text not null check (status in ('success', 'failed')),
  stage              text not null,
  error_message      text,
  warnings           text,
  file_name          text,
  sha256             text,
  db_size_bytes      bigint check (db_size_bytes >= 0),
  dump_bytes         bigint check (dump_bytes >= 0),
  encrypted_bytes    bigint check (encrypted_bytes >= 0),
  drive_backup_bytes bigint check (drive_backup_bytes >= 0),
  drive_free_bytes   bigint check (drive_free_bytes >= 0),
  drill_passed       boolean,
  run_url            text,
  started_at         timestamptz not null,
  finished_at        timestamptz not null,
  duration_seconds   integer not null default 0 check (duration_seconds >= 0),
  created_at         timestamptz not null default now()
);

create index if not exists db_backup_runs_finished_idx
  on public.db_backup_runs (finished_at desc);

alter table public.db_backup_runs enable row level security;
revoke all on public.db_backup_runs from public, anon, authenticated;
grant select on public.db_backup_runs to authenticated;

create policy admin_read on public.db_backup_runs
  for select to authenticated using ((select public.is_admin()));
