-- 20261207000900_destination_backup_receipts.sql
-- Tracks audio backups per (answer, destination) so multiple webhooks stay independent
-- and incremental backups remain O(1) without starving secondary destinations.

create table if not exists public.answer_destination_backups (
  answer_id      uuid not null references public.answers(id) on delete cascade,
  destination_id uuid not null references public.archive_destinations(id) on delete cascade,
  batch_id       uuid references public.archive_batches(id) on delete set null,
  backed_up_at   timestamptz not null default now(),
  primary key (answer_id, destination_id)
);

create index if not exists answer_destination_backups_dest_idx
  on public.answer_destination_backups (destination_id, answer_id);

alter table public.answer_destination_backups enable row level security;
revoke all on public.answer_destination_backups from public, anon, authenticated;
