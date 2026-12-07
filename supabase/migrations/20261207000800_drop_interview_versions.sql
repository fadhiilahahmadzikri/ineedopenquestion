-- Drop interview_versions completely (single-definition interviews, direct session FK with cascade)

alter table public.interviews add column definition jsonb;

update public.interviews i
set definition = coalesce(
  (
    select v.definition
    from public.interview_versions v
    where v.id = i.published_version_id
  ),
  (
    select v.definition
    from public.interview_versions v
    where v.interview_id = i.id
    order by v.version desc
    limit 1
  )
);

alter table public.interviews alter column definition set not null;

alter table public.interview_sessions
  add column interview_id uuid references public.interviews(id) on delete cascade;

update public.interview_sessions s
set interview_id = v.interview_id
from public.interview_versions v
where s.interview_version_id = v.id;

alter table public.interview_sessions alter column interview_id set not null;

drop index if exists public.interview_sessions_version_status_idx;
create index interview_sessions_interview_status_idx
  on public.interview_sessions (interview_id, status, started_at desc);

alter table public.interview_sessions
  drop constraint if exists interview_sessions_interview_version_id_fkey,
  drop column interview_version_id;

alter table public.interviews
  drop constraint if exists interviews_published_version_fk,
  drop column published_version_id;

drop policy if exists admin_read on public.interview_versions;
drop trigger if exists interview_versions_immutable on public.interview_versions;
drop function if exists public.forbid_update();
drop table public.interview_versions;
