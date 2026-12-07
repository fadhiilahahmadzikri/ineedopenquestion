-- 20261207001100_realtime_sessions_publication.sql
-- Enables Supabase Realtime Postgres Changes (enforced via admin_read RLS) for live admin monitoring.

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'interview_sessions'
  ) then
    alter publication supabase_realtime add table public.interview_sessions;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'answers'
  ) then
    alter publication supabase_realtime add table public.answers;
  end if;
end $$;
