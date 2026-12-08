-- 20261209000100_async_transcription_status.sql
create type public.transcript_status as enum ('none', 'pending', 'done', 'failed');

alter table public.answers
  add column if not exists transcript_status public.transcript_status not null default 'none',
  add column if not exists transcript_error text,
  add column if not exists transcript_updated_at timestamptz;

update public.answers
   set transcript_status = case
     when (transcript is not null and length(btrim(transcript)) > 0)
       or transcript_source in ('web_speech', 'server_stt')
       then 'done'::public.transcript_status
     else 'none'::public.transcript_status
   end,
   transcript_updated_at = coalesce(transcript_updated_at, created_at)
 where transcript_status = 'none';

alter table public.answers
  add constraint answers_transcript_error_only_when_failed_chk
  check (transcript_status = 'failed' or transcript_error is null);

create index if not exists answers_transcript_pending_failed_idx
  on public.answers (transcript_status, created_at)
  where superseded_at is null and transcript_status in ('pending', 'failed');

drop function if exists public.commit_answer(
  uuid, uuid, text, public.input_method, public.branch_polarity, text, public.transcript_source,
  real, text, text, integer, bigint, text, text, text[]
);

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
    transcript_confidence, transcript_status, transcript_updated_at, audio_path, audio_mime,
    audio_duration_ms, audio_size_bytes, capture_strategy, degraded_reason
  ) values (
    p_answer_id, p_session_id, p_question_id, p_input_method, p_polarity, p_transcript,
    p_transcript_source, p_transcript_confidence, p_transcript_status,
    case when p_transcript_status = 'done' then now() else null end,
    p_audio_path, p_audio_mime,
    p_audio_duration_ms, p_audio_size_bytes, p_capture_strategy, p_degraded_reason
  );

  update public.interview_sessions set last_seen_at = now() where id = p_session_id;
end $$;

revoke all on function public.commit_answer(
  uuid, uuid, text, public.input_method, public.branch_polarity, text, public.transcript_source,
  real, text, text, integer, bigint, text, text, text[], public.transcript_status
) from public, anon, authenticated;
grant execute on function public.commit_answer(
  uuid, uuid, text, public.input_method, public.branch_polarity, text, public.transcript_source,
  real, text, text, integer, bigint, text, text, text[], public.transcript_status
) to service_role;
