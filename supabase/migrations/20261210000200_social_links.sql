-- 20261210000200_social_links.sql
-- Adds platform-agnostic Linktree-style social links table with strict RLS and ordering index.

create table if not exists public.social_links (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  subtitle     text,
  url          text not null,
  platform_key text not null default 'website',
  sort_order   integer not null default 0,
  is_enabled   boolean not null default true,
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint social_links_url_http_chk check (url ~* '^https?://'),
  constraint social_links_title_nonempty_chk check (char_length(trim(title)) between 1 and 80),
  constraint social_links_sort_order_nonneg_chk check (sort_order >= 0)
);

create index if not exists social_links_sort_idx
  on public.social_links (sort_order asc, created_at asc);

alter table public.social_links enable row level security;
revoke all on public.social_links from public, anon, authenticated;
grant select on public.social_links to authenticated;

create policy admin_read on public.social_links
  for select to authenticated using ((select public.is_admin()));
