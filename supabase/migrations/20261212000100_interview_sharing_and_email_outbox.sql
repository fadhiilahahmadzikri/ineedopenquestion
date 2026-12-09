-- 20261212000100_interview_sharing_and_email_outbox.sql
-- Adds private/public interview visibility, verified-email interview shares,
-- durable email outbox queue, share audit ledger, and immediate session block support.

alter type public.session_status add value if not exists 'blocked';

do $$
begin
  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'interview_visibility'
  ) then
    create type public.interview_visibility as enum ('public', 'private');
  end if;

  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'interview_share_status'
  ) then
    create type public.interview_share_status as enum ('invited', 'accepted', 'revoked');
  end if;

  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'email_outbox_kind'
  ) then
    create type public.email_outbox_kind as enum ('clerk_invitation', 'share_notice');
  end if;

  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'email_outbox_status'
  ) then
    create type public.email_outbox_status as enum ('pending', 'sending', 'sent', 'failed', 'skipped');
  end if;
end $$;

alter table public.interviews
  add column if not exists visibility public.interview_visibility not null default 'public';

create index if not exists interviews_status_visibility_updated_idx
  on public.interviews (status, visibility, updated_at desc);

create table if not exists public.interview_shares (
  id                         uuid primary key default gen_random_uuid(),
  tenant_id                  text not null references public.workspaces(id) on delete cascade,
  interview_id               uuid not null references public.interviews(id) on delete cascade,
  email                      text not null,
  status                     public.interview_share_status not null default 'invited',
  clerk_invitation_id        text,
  invited_by_clerk_user_id   text,
  invited_at                 timestamptz,
  accepted_by_clerk_user_id  text,
  accepted_at                timestamptz,
  revoked_by_clerk_user_id   text,
  revoked_at                 timestamptz,
  last_notified_at           timestamptz,
  expires_at                 timestamptz,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  constraint interview_shares_email_norm_chk check (
    email = lower(btrim(email))
    and char_length(email) between 3 and 254
    and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  )
);

create unique index if not exists interview_shares_unique_email
  on public.interview_shares (interview_id, email);

create index if not exists interview_shares_email_status_idx
  on public.interview_shares (email, status);

create index if not exists interview_shares_tenant_created_idx
  on public.interview_shares (tenant_id, created_at desc);

alter table public.interview_sessions
  add column if not exists respondent_clerk_user_id text,
  add column if not exists interview_share_id uuid references public.interview_shares(id) on delete set null,
  add column if not exists blocked_at timestamptz;

create index if not exists interview_sessions_share_status_idx
  on public.interview_sessions (interview_share_id, status)
  where interview_share_id is not null;

create index if not exists interview_sessions_respondent_clerk_idx
  on public.interview_sessions (respondent_clerk_user_id)
  where respondent_clerk_user_id is not null;

create table if not exists public.email_outbox (
  id                 bigint generated always as identity primary key,
  tenant_id          text not null references public.workspaces(id) on delete cascade,
  interview_share_id uuid not null references public.interview_shares(id) on delete cascade,
  kind               public.email_outbox_kind not null,
  status             public.email_outbox_status not null default 'pending',
  dispatch_round     integer not null default 1 check (dispatch_round >= 1),
  attempts           integer not null default 0 check (attempts >= 0),
  next_attempt_at    timestamptz not null default now(),
  provider_msg_id    text,
  error_code         text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  sent_at            timestamptz,
  constraint email_outbox_share_kind_round_uniq unique (interview_share_id, kind, dispatch_round)
);

create index if not exists email_outbox_due_idx
  on public.email_outbox (status, next_attempt_at)
  where status in ('pending', 'failed');

create index if not exists email_outbox_sent_at_idx
  on public.email_outbox (sent_at)
  where status = 'sent';

create index if not exists email_outbox_tenant_created_idx
  on public.email_outbox (tenant_id, created_at desc);

create table if not exists public.interview_share_audit_logs (
  id                   bigint generated always as identity primary key,
  tenant_id            text not null references public.workspaces(id) on delete cascade,
  interview_id         uuid not null references public.interviews(id) on delete cascade,
  actor_clerk_user_id  text not null,
  action               text not null,
  email_hmac           text,
  metadata             jsonb not null default '{}'::jsonb,
  created_at           timestamptz not null default now(),
  constraint interview_share_audit_action_chk check (
    action in ('visibility_changed', 'invited', 'accepted', 'revoked', 'resent', 'session_blocked')
  )
);

create index if not exists interview_share_audit_interview_idx
  on public.interview_share_audit_logs (interview_id, created_at desc);

create index if not exists interview_share_audit_tenant_idx
  on public.interview_share_audit_logs (tenant_id, created_at desc);

alter table public.interview_shares enable row level security;
alter table public.email_outbox enable row level security;
alter table public.interview_share_audit_logs enable row level security;

drop policy if exists tenant_isolation on public.interview_shares;
create policy tenant_isolation on public.interview_shares
  for all
  to postgres
  using (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id())
  with check (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id());

drop policy if exists tenant_isolation on public.email_outbox;
create policy tenant_isolation on public.email_outbox
  for all
  to postgres
  using (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id())
  with check (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id());

drop policy if exists tenant_isolation on public.interview_share_audit_logs;
create policy tenant_isolation on public.interview_share_audit_logs
  for all
  to postgres
  using (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id())
  with check (public.app_is_master_admin() or tenant_id = public.app_current_tenant_id());

revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
