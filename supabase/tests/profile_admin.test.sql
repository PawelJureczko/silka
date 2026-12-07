begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);

insert into auth.users(id, email, raw_user_meta_data)
values
  ('0000000a-0000-4000-8000-000000000001', 'role-a@silka.test', '{}'),
  ('0000000a-0000-4000-8000-000000000002', 'role-b@silka.test', '{"is_admin":true}');

select is((select count(*) from public.profiles
           where user_id in ('0000000a-0000-4000-8000-000000000001', '0000000a-0000-4000-8000-000000000002')
             and is_admin = false), 2::bigint, 'new profiles default to non-admin regardless of user metadata');

update public.profiles set is_admin = true where user_id = '0000000a-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub', '0000000a-0000-4000-8000-000000000001', true);
select is((select is_admin from public.profiles), true, 'admin can read own flag');
select lives_ok($$ select public.save_profile('Edited', '', 'Europe/Warsaw', 3) $$, 'admin can edit own profile');
select is((select is_admin from public.profiles), true, 'saving profile preserves admin flag');

select set_config('request.jwt.claim.sub', '0000000a-0000-4000-8000-000000000002', true);
select is((select count(*) from public.profiles), 1::bigint, 'other user only sees own profile');
select is((select is_admin from public.profiles), false, 'other user is not an administrator');
select throws_ok($$ update public.profiles set is_admin = true $$, '42501', null, 'client cannot modify the flag');
select throws_ok($$ insert into public.profiles(user_id, is_admin) values
  ('0000000a-0000-4000-8000-000000000002', true) $$, '42501', null, 'client cannot insert the flag');
select lives_ok($$ select public.save_profile('Edited', '', 'Europe/Warsaw', 3) $$, 'other user can still edit own profile');

reset role;
set local role anon;
select throws_ok($$ select is_admin from public.profiles $$, '42501', null, 'anonymous role cannot read profile flags');
reset role;

select * from finish();
rollback;
