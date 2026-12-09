-- 20261210000100_storage_drivers_and_selfie.sql
-- Adds persistent storage driver selection, per-object provider attribution, and session selfie metadata.

create type public.storage_provider as enum ('r2', 'supabase');

create table if not exists public.storage_settings (
  id              smallint primary key default 1 check (id = 1),
  active_provider public.storage_provider not null default 'r2',
  updated_by      uuid references auth.users(id) on delete set null,
  updated_at      timestamptz not null default now()
);

insert into public.storage_settings (id, active_provider)
values (1, 'r2')
on conflict (id) do nothing;

alter table public.storage_settings enable row level security;
revoke all on public.storage_settings from public, anon, authenticated;
grant select on public.storage_settings to authenticated;

create policy admin_read on public.storage_settings
  for select to authenticated using ((select public.is_admin()));

alter table public.answers
  add column if not exists audio_storage_provider public.storage_provider;

update public.answers
set audio_storage_provider = 'supabase'
where audio_path is not null
  and audio_storage_provider is null;

alter table public.answers
  add constraint answers_audio_provider_pair_chk
  check (audio_path is null or audio_storage_provider is not null);

create or replace function public.commit_answer(
  p_session_id uuid, p_answer_id uuid, p_question_id text,
  p_input_method public.input_method, p_polarity public.branch_polarity,
  p_transcript text, p_transcript_source public.transcript_source, p_transcript_confidence real,
  p_audio_path text, p_audio_mime text, p_audio_duration_ms integer, p_audio_size_bytes bigint,
  p_capture_strategy text, p_degraded_reason text,
  p_obsolete_question_ids text[] default '{}',
  p_transcript_status public.transcript_status default 'none'
) returns void
language plpgsql set search_path = '' as $$
declare v_status public.session_status;
begin
  select status into v_status from public.interview_sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  if v_status <> 'in_progress' then raise exception 'session_closed' using errcode = 'P0001'; end if;

  if exists (select 1 from public.answers where id = p_answer_id) then
    return;
  end if;

  update public.answers set superseded_at = now(), superseded_reason = 'replaced'
   where session_id = p_session_id and question_id = p_question_id and superseded_at is null;

  update public.answers set superseded_at = now(), superseded_reason = 'branch_changed'
   where session_id = p_session_id and question_id = any (p_obsolete_question_ids)
     and superseded_at is null;

  insert into public.answers (
    id, session_id, question_id, input_method, polarity, transcript, transcript_source,
    transcript_confidence, transcript_status, transcript_updated_at, audio_path,
    audio_storage_provider, audio_mime, audio_duration_ms, audio_size_bytes,
    capture_strategy, degraded_reason
  ) values (
    p_answer_id, p_session_id, p_question_id, p_input_method, p_polarity, p_transcript,
    p_transcript_source, p_transcript_confidence, p_transcript_status,
    case when p_transcript_status = 'done' then now() else null end,
    p_audio_path,
    case when p_audio_path is not null then 'supabase'::public.storage_provider else null end,
    p_audio_mime, p_audio_duration_ms, p_audio_size_bytes, p_capture_strategy, p_degraded_reason
  );

  update public.interview_sessions set last_seen_at = now() where id = p_session_id;
end $$;

alter table public.interview_sessions
  add column if not exists selfie_storage_provider public.storage_provider,
  add column if not exists selfie_path text,
  add column if not exists selfie_mime text,
  add column if not exists selfie_size_bytes bigint,
  add column if not exists selfie_width integer,
  add column if not exists selfie_height integer,
  add column if not exists selfie_captured_at timestamptz;

alter table public.interview_sessions
  add constraint interview_sessions_selfie_provider_pair_chk
  check ((selfie_path is null) = (selfie_storage_provider is null));

alter table public.interview_sessions
  add constraint interview_sessions_selfie_size_chk
  check (selfie_size_bytes is null or selfie_size_bytes > 0);

alter table public.interview_sessions
  add constraint interview_sessions_selfie_dims_chk
  check (
    (selfie_width is null or selfie_width > 0)
    and (selfie_height is null or selfie_height > 0)
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'interview-selfies',
  'interview-selfies',
  false,
  5242880,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "admins read interview selfies" on storage.objects
  for select to authenticated
  using (bucket_id = 'interview-selfies' and (select public.is_admin()));
