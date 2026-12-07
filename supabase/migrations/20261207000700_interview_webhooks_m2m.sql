-- 20261207000700_interview_webhooks_m2m.sql
create table if not exists public.interview_archive_destinations (
  interview_id   uuid not null references public.interviews(id) on delete cascade,
  destination_id uuid not null references public.archive_destinations(id) on delete cascade,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (interview_id, destination_id)
);

create index if not exists interview_archive_dest_dest_idx
  on public.interview_archive_destinations (destination_id);

alter table public.interview_archive_destinations enable row level security;
revoke all on public.interview_archive_destinations from public, anon, authenticated;
