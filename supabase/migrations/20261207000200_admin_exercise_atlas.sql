begin;
set local lock_timeout = '5s';

alter table public.exercises
  add column instructions text check (char_length(instructions) <= 2000),
  add column guide_url text check (
    char_length(guide_url) <= 500
    and guide_url ~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]]*)?$'
    and strpos(guide_url, chr(92)) = 0
  );

-- Existing users can still add a basic shared exercise, but cannot supply guide fields.
alter policy shared_exercises_insert on public.exercises with check (
  owner_id is null and archived_at is null and (
    (instructions is null and guide_url is null)
    or exists (select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.is_admin)
  )
);

-- A client can never change IDs, ownership, or the load convention of an existing exercise.
grant update (name, equipment, muscle_group, instructions, guide_url, archived_at)
  on public.exercises to authenticated;
create policy shared_exercises_admin_update on public.exercises for update to authenticated
  using (owner_id is null and exists (select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.is_admin))
  with check (owner_id is null and exists (select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.is_admin));

create index if not exists plan_exercises_catalog_id on public.plan_exercises(exercise_id);
create index if not exists workout_exercises_catalog_id on public.workout_exercises(exercise_id);

-- Start/edit-plan RPCs require active catalog exercises. Check references from every account,
-- without returning any plan, workout or owner data to the caller.
create function public.guard_exercise_archive()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.archived_at is null and new.archived_at is not null then
    if exists (select 1 from public.plan_exercises pe where pe.exercise_id=old.id)
      or exists (
        select 1 from public.workout_exercises we
        join public.workout_sessions ws on ws.id=we.session_id and ws.user_id=we.user_id
        where we.exercise_id=old.id and ws.status='active'
      ) then
      raise sqlstate 'PT409' using message = 'exercise_in_use';
    end if;
    new.archived_at := statement_timestamp();
  elsif old.archived_at is not null and new.archived_at is not null then
    new.archived_at := old.archived_at;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_exercise_archive() from public, anon, authenticated;
create trigger guard_exercise_archive before update of archived_at on public.exercises
  for each row execute function public.guard_exercise_archive();

-- Share-lock the catalog row while adding a reference, serializing the check with archive.
create function public.guard_active_plan_exercise()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.exercise_id is not distinct from old.exercise_id then return new; end if;
  end if;
  perform 1 from public.exercises e where e.id=new.exercise_id and e.archived_at is null for share;
  if not found then raise foreign_key_violation using message = 'Exercise unavailable'; end if;
  return new;
end;
$$;
revoke all on function public.guard_active_plan_exercise() from public, anon, authenticated;
create trigger guard_active_plan_exercise before insert or update of exercise_id on public.plan_exercises
  for each row execute function public.guard_active_plan_exercise();

notify pgrst,'reload schema';
commit;
