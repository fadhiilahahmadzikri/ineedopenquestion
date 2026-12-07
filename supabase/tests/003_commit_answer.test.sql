-- 003_commit_answer.test.sql
begin;
select plan(4);

insert into public.interviews (id, slug, title, status)
values ('44444444-4444-4444-4444-444444444444', 'commit-test', 'Commit Test', 'published');

insert into public.interview_versions (id, interview_id, version, definition, checksum)
values ('55555555-5555-5555-5555-555555555555', '44444444-4444-4444-4444-444444444444', 1, '{}'::jsonb, 'abc');

insert into public.interview_sessions (id, interview_version_id, status, token_hash, locale, consent_text_version, consented_at)
values ('66666666-6666-6666-6666-666666666666', '55555555-5555-5555-5555-555555555555', 'in_progress', 'hash', 'id-ID', 'v1', now());

select public.commit_answer(
  '66666666-6666-6666-6666-666666666666',
  '77777777-7777-7777-7777-777777777777',
  'q1', 'voice', null, 'Halo', 'web_speech', 0.9, null, null, null, null, 'concurrent', null, '{}'
);

-- Idempotent repeat
select public.commit_answer(
  '66666666-6666-6666-6666-666666666666',
  '77777777-7777-7777-7777-777777777777',
  'q1', 'voice', null, 'Halo', 'web_speech', 0.9, null, null, null, null, 'concurrent', null, '{}'
);
select is((select count(*)::int from public.answers where session_id = '66666666-6666-6666-6666-666666666666'), 1, 'idempotent retry does not duplicate');

-- Supersede replaced
select public.commit_answer(
  '66666666-6666-6666-6666-666666666666',
  '88888888-8888-8888-8888-888888888888',
  'q1', 'voice', null, 'Halo Baru', 'web_speech', 0.95, null, null, null, null, 'concurrent', null, '{}'
);
select is((select count(*)::int from public.answers where session_id = '66666666-6666-6666-6666-666666666666' and superseded_at is null), 1, 'exactly one active answer remains');
select is((select superseded_reason from public.answers where id = '77777777-7777-7777-7777-777777777777'), 'replaced', 'previous answer marked replaced');

-- Closed session fails
update public.interview_sessions set status = 'completed' where id = '66666666-6666-6666-6666-666666666666';
select throws_ok(
  $$select public.commit_answer('66666666-6666-6666-6666-666666666666','99999999-9999-9999-9999-999999999999','q2','voice',null,'x','web_speech',0.9,null,null,null,null,'concurrent',null,'{}')$$,
  'P0001',
  'session_closed',
  'closed session rejects commits'
);

select * from finish();
rollback;
