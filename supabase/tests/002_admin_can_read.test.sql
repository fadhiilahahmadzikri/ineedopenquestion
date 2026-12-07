-- 002_admin_can_read.test.sql
begin;
select plan(2);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'admin@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'viewer@example.com')
on conflict (id) do nothing;

insert into public.app_admins (user_id)
values ('11111111-1111-1111-1111-111111111111')
on conflict (user_id) do nothing;

insert into public.interviews (id, slug, title, status)
values ('33333333-3333-3333-3333-333333333333', 'pgtap-check', 'pgTAP Check', 'published');

set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select is((select count(*)::int from public.interviews where id = '33333333-3333-3333-3333-333333333333'), 0, 'non-admin reads zero rows');

select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select is((select count(*)::int from public.interviews where id = '33333333-3333-3333-3333-333333333333'), 1, 'allowlisted admin reads published interview');

select * from finish();
rollback;
