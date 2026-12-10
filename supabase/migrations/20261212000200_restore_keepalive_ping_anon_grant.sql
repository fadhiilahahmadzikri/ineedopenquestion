-- 20261212000200_restore_keepalive_ping_anon_grant.sql
-- Restores anon PostgREST execute permission on public.keepalive_ping(), which was
-- inadvertently revoked by blanket `revoke all on all functions in schema public`
-- statements in migrations 20261211000200 and 20261212000100.

alter table public.keepalive enable row level security;
revoke all on public.keepalive from public, anon, authenticated;
insert into public.keepalive (id) values (1) on conflict (id) do nothing;

revoke all on function public.keepalive_ping() from public, anon, authenticated;
grant execute on function public.keepalive_ping() to anon;
