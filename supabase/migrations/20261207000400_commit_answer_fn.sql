-- 20261207000400_commit_answer_fn.sql
create or replace function public.commit_answer(
  p_session_id uuid, p_answer_id uuid, p_question_id text,
  p_input_method public.input_method, p_polarity public.branch_polarity,
  p_transcript text, p_transcript_source public.transcript_source, p_transcript_confidence real,
  p_audio_path text, p_audio_mime text, p_audio_duration_ms integer, p_audio_size_bytes bigint,
  p_capture_strategy text, p_degraded_reason text,
  p_obsolete_question_ids text[] default '{}'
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
    transcript_confidence, audio_path, audio_mime, audio_duration_ms, audio_size_bytes,
    capture_strategy, degraded_reason
  ) values (
    p_answer_id, p_session_id, p_question_id, p_input_method, p_polarity, p_transcript,
    p_transcript_source, p_transcript_confidence, p_audio_path, p_audio_mime,
    p_audio_duration_ms, p_audio_size_bytes, p_capture_strategy, p_degraded_reason
  );

  update public.interview_sessions set last_seen_at = now() where id = p_session_id;
end $$;

revoke all on function public.commit_answer(
  uuid, uuid, text, public.input_method, public.branch_polarity, text, public.transcript_source,
  real, text, text, integer, bigint, text, text, text[]
) from public, anon, authenticated;
grant execute on function public.commit_answer(
  uuid, uuid, text, public.input_method, public.branch_polarity, text, public.transcript_source,
  real, text, text, integer, bigint, text, text, text[]
) to service_role;
