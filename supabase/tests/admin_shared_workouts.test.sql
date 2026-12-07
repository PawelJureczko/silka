begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into auth.users(id,email,raw_user_meta_data) values
 ('0000000a-0000-4000-8000-000000000001','roster-admin@silka.test','{"display_name":"Admin testowy"}'),
 ('0000000a-0000-4000-8000-000000000002','roster-member@silka.test','{"display_name":"Osoba testowa"}'),
 ('0000000a-0000-4000-8000-000000000003','roster-private@silka.test','{"display_name":"Konto prywatne"}');
update public.profiles set is_admin=true where user_id='0000000a-0000-4000-8000-000000000001';
insert into public.exercises(id,name,equipment,muscle_group,load_mode)
 values ('0000000b-0000-4000-8000-000000000001','Test wiosłowania','Hantle','Plecy','external');

insert into public.workout_sessions(id,user_id,plan_name_snapshot,workout_name_snapshot,started_at,finished_at,status) values
 ('0000000c-0000-4000-8000-000000000001','0000000a-0000-4000-8000-000000000002','Prywatny plan','Sesja ukończona',now(),now(),'completed'),
 ('0000000c-0000-4000-8000-000000000002','0000000a-0000-4000-8000-000000000002','Prywatny plan','Sesja aktywna',now(),null,'active'),
 ('0000000c-0000-4000-8000-000000000003','0000000a-0000-4000-8000-000000000003','Prywatny plan','Sesja innej osoby',now(),now(),'completed');
insert into public.workout_exercises(id,user_id,session_id,exercise_id,exercise_name_snapshot,equipment_snapshot,load_mode_snapshot,weight_convention_snapshot,position,notes)
 values ('0000000d-0000-4000-8000-000000000001','0000000a-0000-4000-8000-000000000002','0000000c-0000-4000-8000-000000000001','0000000b-0000-4000-8000-000000000001','Test wiosłowania','Hantle','external','total',0,'Prywatna notatka');
insert into public.workout_sets(id,user_id,workout_exercise_id,position,reps,weight_kg,status,completed_at)
 values ('0000000e-0000-4000-8000-000000000001','0000000a-0000-4000-8000-000000000002','0000000d-0000-4000-8000-000000000001',0,10,40,'completed',now());

set local role anon;
select throws_ok($$ select public.admin_workout_view() $$,'42501',null,'anonymous cannot call');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','0000000a-0000-4000-8000-000000000002',true);
select throws_ok($$ select public.admin_workout_view() $$,'PT401','admin_required','normal account cannot obtain roster');
select is((select share_workouts_with_admin from public.profiles),false,'sharing defaults off');
with changed as (update public.profiles set share_workouts_with_admin=true where user_id='0000000a-0000-4000-8000-000000000003' returning 1)
select is((select count(*) from changed),0::bigint,'cannot opt in another user');
select lives_ok($$ update public.profiles set share_workouts_with_admin=true $$,'can opt in own profile');

select set_config('request.jwt.claim.sub','0000000a-0000-4000-8000-000000000001',true);
select is((public.admin_workout_view()->0->>'is_self')::boolean,true,'roster begins with signed-in admin');
select ok(public.admin_workout_view()::text not like '%@silka.test%','roster has no email');
select throws_ok($$ select public.admin_workout_view('0000000a-0000-4000-8000-000000000003') $$,'PT401','workouts_not_shared','unshared list denied');
select is(jsonb_array_length(public.admin_workout_view('0000000a-0000-4000-8000-000000000002')),1,'only completed sessions returned');
select is((public.admin_workout_view('0000000a-0000-4000-8000-000000000002','0000000c-0000-4000-8000-000000000001')#>>'{exercises,0,sets,0,reps}')::integer,10,'shared details include completed results');
select ok(public.admin_workout_view('0000000a-0000-4000-8000-000000000002','0000000c-0000-4000-8000-000000000001')::text not like '%Prywatn%','details omit notes and plan');
select throws_ok($$ select public.admin_workout_view('0000000a-0000-4000-8000-000000000002','0000000c-0000-4000-8000-000000000003') $$,'PT404','workout_not_available','cannot swap a session id across owners');
select is((select count(*) from public.workout_sessions where user_id='0000000a-0000-4000-8000-000000000002'),0::bigint,'base table still denies admin direct reads');
select set_config('request.jwt.claim.sub','0000000a-0000-4000-8000-000000000002',true);
update public.profiles set share_workouts_with_admin=false;
select set_config('request.jwt.claim.sub','0000000a-0000-4000-8000-000000000001',true);
select throws_ok($$ select public.admin_workout_view('0000000a-0000-4000-8000-000000000002','0000000c-0000-4000-8000-000000000001') $$,'PT401','workouts_not_shared','revocation blocks previously permitted details');

reset role;
select * from finish();
rollback;
