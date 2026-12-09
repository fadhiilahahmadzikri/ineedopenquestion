-- 20261211000100_b2b_saas_tenancy.sql
-- Migrates single-admin schema to B2B multi-tenant SaaS backed by Clerk Organizations.

create table if not exists public.workspaces (
  id                  text primary key,
  name                text not null,
  slug                text,
  owner_clerk_user_id text not null,
  is_legacy_claimable boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint workspaces_name_nonempty_chk check (char_length(trim(name)) between 1 and 120)
);

alter table public.workspaces enable row level security;
revoke all on public.workspaces from public, anon, authenticated;

insert into public.workspaces (id, name, slug, owner_clerk_user_id, is_legacy_claimable)
values ('ws_legacy_default', 'Workspace Utama', 'legacy-default', 'system_legacy', true)
on conflict (id) do nothing;

alter table public.interviews
  add column if not exists tenant_id text references public.workspaces(id) on delete cascade,
  add column if not exists created_by_clerk_user_id text;

update public.interviews
set tenant_id = 'ws_legacy_default'
where tenant_id is null;

alter table public.interviews
  alter column tenant_id set not null;

create index if not exists interviews_tenant_updated_idx
  on public.interviews (tenant_id, updated_at desc);

alter table public.archive_destinations
  add column if not exists tenant_id text references public.workspaces(id) on delete cascade,
  add column if not exists created_by_clerk_user_id text;

update public.archive_destinations
set tenant_id = 'ws_legacy_default'
where tenant_id is null;

alter table public.archive_destinations
  alter column tenant_id set not null;

create index if not exists archive_destinations_tenant_created_idx
  on public.archive_destinations (tenant_id, created_at asc);

alter table public.archive_batches
  add column if not exists tenant_id text references public.workspaces(id) on delete cascade,
  add column if not exists created_by_clerk_user_id text;

update public.archive_batches
set tenant_id = 'ws_legacy_default'
where tenant_id is null;

alter table public.archive_batches
  alter column tenant_id set not null;

create index if not exists archive_batches_tenant_created_idx
  on public.archive_batches (tenant_id, created_at desc);

alter table public.social_links
  add column if not exists tenant_id text references public.workspaces(id) on delete cascade,
  add column if not exists created_by_clerk_user_id text;

update public.social_links
set tenant_id = 'ws_legacy_default'
where tenant_id is null;

alter table public.social_links
  alter column tenant_id set not null;

create index if not exists social_links_tenant_sort_idx
  on public.social_links (tenant_id, sort_order asc, created_at asc);

alter table public.storage_settings
  add column if not exists updated_by_clerk_user_id text;

-- Enforce zero direct anon PostgREST exposure across all public tables.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
