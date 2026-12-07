begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into auth.users(id, email, raw_user_meta_data) values
  ('0000000a-0000-4000-8000-000000000001', 'atlas-admin@silka.test', '{}'),
  ('0000000a-0000-4000-8000-000000000002', 'atlas-member@silka.test', '{}');
update public.profiles set is_admin=true where user_id='0000000a-0000-4000-8000-000000000001';
insert into public.exercises(id, name, equipment, muscle_group, load_mode) values
  ('0000000b-0000-4000-8000-000000000001','Test wpisu','Hantle','Nogi','external'),
  ('0000000b-0000-4000-8000-000000000002','Test użycia','Hantle','Nogi','external');
insert into public.training_plans(id,user_id,name) values
  ('0000000c-0000-4000-8000-000000000001','0000000a-0000-4000-8000-000000000002','Plan innej osoby');
insert into public.plan_workouts(id,user_id,plan_id,name,position) values
  ('0000000d-0000-4000-8000-000000000001','0000000a-0000-4000-8000-000000000002','0000000c-0000-4000-8000-000000000001','Dzień testowy',0);
insert into public.plan_exercises(user_id,plan_workout_id,exercise_id,position,rest_seconds) values
  ('0000000a-0000-4000-8000-000000000002','0000000d-0000-4000-8000-000000000001','0000000b-0000-4000-8000-000000000002',0,60);

set local role authenticated;
select set_config('request.jwt.claim.sub','0000000a-0000-4000-8000-000000000002',true);
select lives_ok($$insert into public.exercises(name,equipment,muscle_group,load_mode) values
  ('Zwykłe dodawanie','Hantle','Nogi','external')$$, 'legacy creation still works');
select throws_ok($$insert into public.exercises(name,equipment,muscle_group,load_mode,instructions) values
  ('Nieuprawnione','Hantle','Nogi','external','Instrukcja')$$, '42501', null, 'non-admin cannot create guide');
with edited as (update public.exercises set name='Nieuprawnione' where id='0000000b-0000-4000-8000-000000000001' returning 1)
select is((select count(*) from edited),0::bigint,'non-admin cannot edit');
with archived as (update public.exercises set archived_at=now() where id='0000000b-0000-4000-8000-000000000001' returning 1)
select is((select count(*) from archived),0::bigint,'non-admin cannot archive');

select set_config('request.jwt.claim.sub','0000000a-0000-4000-8000-000000000001',true);
select lives_ok($$update public.exercises set name='Nowa nazwa', instructions='Tekst', guide_url='https://example.test/guide'
  where id='0000000b-0000-4000-8000-000000000001'$$,'admin can edit metadata');
select is((select name from public.exercises where id='0000000b-0000-4000-8000-000000000001'),'Nowa nazwa','edit applied');
select throws_ok($$update public.exercises set guide_url='javascript:alert(1)' where id='0000000b-0000-4000-8000-000000000001'$$,
  '23514', null, 'unsafe URL rejected in the database');
select throws_ok($$update public.exercises set weight_increment_kg=10 where id='0000000b-0000-4000-8000-000000000001'$$,
  '42501', null, 'existing load scheme stable');
select throws_ok($$delete from public.exercises where id='0000000b-0000-4000-8000-000000000001'$$,
  '42501', null, 'hard delete still unavailable');
select throws_ok($$update public.exercises set archived_at=now() where id='0000000b-0000-4000-8000-000000000002'$$,
  'PT409', 'exercise_in_use', 'plans belonging to another user prevent archive');
select lives_ok($$update public.exercises set archived_at=now() where id='0000000b-0000-4000-8000-000000000001'$$,'admin can archive unused exercise');
select ok((select archived_at is not null from public.exercises where id='0000000b-0000-4000-8000-000000000001'),'archived row retained');
select lives_ok($$update public.exercises set archived_at=null where id='0000000b-0000-4000-8000-000000000001'$$,'admin can restore exercise');
select ok((select archived_at is null from public.exercises where id='0000000b-0000-4000-8000-000000000001'),'restored row active');

reset role;
select * from finish();
rollback;
