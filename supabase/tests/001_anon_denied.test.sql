-- 001_anon_denied.test.sql
begin;
select plan(4);
set local role anon;
select throws_ok($$select * from public.answers$$,            '42501', null, 'anon cannot read answers');
select throws_ok($$select * from public.interview_sessions$$, '42501', null, 'anon cannot read sessions');
select throws_ok($$select * from public.interviews$$,         '42501', null, 'anon cannot read interviews');
select throws_ok($$select * from public.app_admins$$,         '42501', null, 'anon cannot read admins');
select * from finish();
rollback;
