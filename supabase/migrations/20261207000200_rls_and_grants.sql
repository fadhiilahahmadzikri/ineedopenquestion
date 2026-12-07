-- 20261207000200_rls_and_grants.sql
alter table public.interviews         enable row level security;
alter table public.interview_versions enable row level security;
alter table public.interview_sessions enable row level security;
alter table public.answers            enable row level security;
alter table public.session_events     enable row level security;
alter table public.app_admins         enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_admins a where a.user_id = (select auth.uid()))
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

revoke all on public.interviews, public.interview_versions, public.interview_sessions,
              public.answers, public.session_events, public.app_admins
  from anon, authenticated;

grant select on public.interviews, public.interview_versions, public.interview_sessions,
                public.answers, public.session_events to authenticated;

create policy admin_read on public.interviews         for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.interview_versions for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.interview_sessions for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.answers            for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.session_events     for select to authenticated using ((select public.is_admin()));
