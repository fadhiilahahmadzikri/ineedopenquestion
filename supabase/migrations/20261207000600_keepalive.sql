-- 20261207000600_keepalive.sql
create table if not exists public.keepalive (
  id           smallint primary key default 1 check (id = 1),
  last_ping_at timestamptz not null default now(),
  ping_count   bigint not null default 0
);

alter table public.keepalive enable row level security;
revoke all on public.keepalive from public, anon, authenticated;

insert into public.keepalive (id) values (1) on conflict (id) do nothing;

create or replace function public.keepalive_ping()
returns timestamptz
language sql
security definer
set search_path = public
as $$
  update public.keepalive
  set last_ping_at = now(), ping_count = ping_count + 1
  where id = 1
  returning last_ping_at;
$$;

revoke all on function public.keepalive_ping() from public, anon, authenticated;
grant execute on function public.keepalive_ping() to anon;
