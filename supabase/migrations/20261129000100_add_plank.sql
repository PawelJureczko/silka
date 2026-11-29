begin;

insert into public.exercises (
  id, owner_id, name, equipment, muscle_group, load_mode, weight_convention, weight_increment_kg
)
select '50000000-0000-4000-8000-000000000001'::uuid, null, 'Plank', 'Mata', 'Brzuch', 'bodyweight', 'bodyweight', 1
where not exists (
  select 1 from public.exercises
  where lower(trim(name)) = 'plank' and archived_at is null
)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from public.exercises
    where lower(trim(name)) = 'plank'
      and owner_id is null
      and equipment = 'Mata'
      and muscle_group = 'Brzuch'
      and load_mode = 'bodyweight'
      and weight_convention = 'bodyweight'
      and archived_at is null
  ) then
    raise exception 'Plank catalog entry conflicts with an existing exercise';
  end if;
end;
$$;

commit;
