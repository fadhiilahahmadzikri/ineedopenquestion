-- 20261211000200_workspace_suspension_and_rls_lockdown.sql
-- Adds tenant suspension lifecycle fields and locks down legacy Supabase Auth RLS policies
-- in favor of strict B2B multi-tenant isolation + zero anon/authenticated PostgREST access.

alter table public.workspaces
  add column if not exists status text not null default 'active',
  add column if not exists suspended_at timestamptz,
  add column if not exists suspended_reason text,
  add column if not exists suspended_by_clerk_user_id text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'workspaces_status_chk'
      and conrelid = 'public.workspaces'::regclass
  ) then
    alter table public.workspaces
      add constraint workspaces_status_chk check (status in ('active', 'suspended'));
  end if;
end $$;

create index if not exists workspaces_status_created_idx
  on public.workspaces (status, created_at desc);

-- Drop legacy single-admin Supabase Auth (`public.is_admin()`) RLS policies.
drop policy if exists admin_read on public.interviews;
drop policy if exists admin_read on public.interview_sessions;
drop policy if exists admin_read on public.answers;
drop policy if exists admin_read on public.session_events;
drop policy if exists admin_read on public.db_backup_runs;
drop policy if exists admin_read on public.groq_usage_ledger;
drop policy if exists admin_read on public.groq_budget_state;
drop policy if exists admin_read on public.archive_batches;
drop policy if exists admin_read on public.groq_transcription_cache;
drop policy if exists admin_read on public.social_links;
drop policy if exists admin_read on public.storage_settings;

drop policy if exists "admins read interview audio" on storage.objects;
drop policy if exists "admins read interview selfies" on storage.objects;

-- Tenant-scoped session helper predicates for defense-in-depth PostgreSQL RLS.
create or replace function public.app_current_tenant_id()
returns text
language sql
stable
set search_path = public
as $$
  select nullif(current_setting('app.current_tenant_id', true), '');
$$;

create or replace function public.app_is_master_admin()
returns boolean
language sql
stable
set search_path = public
as $$
  select coalesce(current_setting('app.is_master_admin', true) = 'true', false);
$$;

drop policy if exists tenant_isolation on public.workspaces;
create policy tenant_isolation on public.workspaces
  for all
  to postgres
  using (public.app_is_master_admin() or id = public.app_current_tenant_id())
  with check (public.app_is_master_admin() or id = public.app_current_tenant_id());

drop policy if exists tenant_isolation on public.interviews;
create policy tenant_isolation on public.interviews
  for all
  to postgres
  using (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id())
  with check (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id());

drop policy if exists tenant_isolation on public.interview_sessions;
create policy tenant_isolation on public.interview_sessions
  for all
  to postgres
  using (
    public.app_is_master_admin()
    or exists (
      select 1 from public.interviews i
      where i.id = interview_sessions.interview_id
        and i.tenant_id = public.app_current_tenant_id()
    )
  )
  with check (
    public.app_is_master_admin()
    or exists (
      select 1 from public.interviews i
      where i.id = interview_sessions.interview_id
        and i.tenant_id = public.app_current_tenant_id()
    )
  );

drop policy if exists tenant_isolation on public.answers;
create policy tenant_isolation on public.answers
  for all
  to postgres
  using (
    public.app_is_master_admin()
    or exists (
      select 1
      from public.interview_sessions s
      join public.interviews i on i.id = s.interview_id
      where s.id = answers.session_id
        and i.tenant_id = public.app_current_tenant_id()
    )
  )
  with check (
    public.app_is_master_admin()
    or exists (
      select 1
      from public.interview_sessions s
      join public.interviews i on i.id = s.interview_id
      where s.id = answers.session_id
        and i.tenant_id = public.app_current_tenant_id()
    )
  );

drop policy if exists tenant_isolation on public.session_events;
create policy tenant_isolation on public.session_events
  for all
  to postgres
  using (
    public.app_is_master_admin()
    or exists (
      select 1
      from public.interview_sessions s
      join public.interviews i on i.id = s.interview_id
      where s.id = session_events.session_id
        and i.tenant_id = public.app_current_tenant_id()
    )
  )
  with check (
    public.app_is_master_admin()
    or exists (
      select 1
      from public.interview_sessions s
      join public.interviews i on i.id = s.interview_id
      where s.id = session_events.session_id
        and i.tenant_id = public.app_current_tenant_id()
    )
  );

drop policy if exists tenant_isolation on public.archive_destinations;
create policy tenant_isolation on public.archive_destinations
  for all
  to postgres
  using (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id())
  with check (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id());

drop policy if exists tenant_isolation on public.archive_batches;
create policy tenant_isolation on public.archive_batches
  for all
  to postgres
  using (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id())
  with check (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id());

drop policy if exists tenant_isolation on public.interview_archive_destinations;
create policy tenant_isolation on public.interview_archive_destinations
  for all
  to postgres
  using (
    public.app_is_master_admin()
    or exists (
      select 1 from public.interviews i
      where i.id = interview_archive_destinations.interview_id
        and i.tenant_id = public.app_current_tenant_id()
    )
  )
  with check (
    public.app_is_master_admin()
    or exists (
      select 1 from public.interviews i
      where i.id = interview_archive_destinations.interview_id
        and i.tenant_id = public.app_current_tenant_id()
    )
  );

drop policy if exists tenant_isolation on public.answer_destination_backups;
create policy tenant_isolation on public.answer_destination_backups
  for all
  to postgres
  using (
    public.app_is_master_admin()
    or exists (
      select 1 from public.archive_destinations d
      where d.id = answer_destination_backups.destination_id
        and d.tenant_id = public.app_current_tenant_id()
    )
  )
  with check (
    public.app_is_master_admin()
    or exists (
      select 1 from public.archive_destinations d
      where d.id = answer_destination_backups.destination_id
        and d.tenant_id = public.app_current_tenant_id()
    )
  );

drop policy if exists tenant_isolation on public.social_links;
create policy tenant_isolation on public.social_links
  for all
  to postgres
  using (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id())
  with check (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id());

-- Guarantee zero direct Supabase PostgREST exposure for anon or authenticated keys.
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
