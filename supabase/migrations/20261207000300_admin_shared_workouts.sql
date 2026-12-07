begin;
set local lock_timeout = '5s';

alter table public.profiles
  add column share_workouts_with_admin boolean not null default false;
grant update (share_workouts_with_admin) on table public.profiles to authenticated;

-- The existing profile RLS permits setting this opt-in only on the caller's own profile.
-- An admin can read a minimal roster, or the completed workouts a profile chose to share.
-- Do not change RLS on training tables or return notes, email, plans, or unfinished workouts.
create function public.admin_workout_view(
  p_target uuid default null,
  p_session uuid default null,
  p_page integer default 0
)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  result jsonb;
begin
  if caller is null or not exists (
    select 1 from public.profiles p where p.user_id=caller and p.is_admin
  ) then
    raise sqlstate 'PT401' using message = 'admin_required';
  end if;
  if p_page is null or p_page not between 0 and 1000 or (p_target is null and p_session is not null) then
    raise check_violation using message = 'invalid_page_or_target';
  end if;

  if p_target is null then
    return (
      select coalesce(jsonb_agg(to_jsonb(roster) order by roster.is_self desc, lower(roster.display_name), roster.id), '[]'::jsonb)
      from (
        select p.user_id as id, p.display_name, p.user_id=caller as is_self,
          p.user_id=caller or p.share_workouts_with_admin as can_view
        from public.profiles p
        order by (p.user_id=caller) desc, lower(p.display_name), p.user_id
        offset p_page * 24 limit 25
      ) roster
    );
  end if;

  if not exists (
    select 1 from public.profiles p where p.user_id=p_target
      and (p.user_id=caller or p.share_workouts_with_admin)
  ) then
    raise sqlstate 'PT401' using message = 'workouts_not_shared';
  end if;

  if p_session is null then
    return (
      select coalesce(jsonb_agg(to_jsonb(history) order by history.started_at desc, history.id desc), '[]'::jsonb)
      from (
        select w.id, w.workout_name_snapshot as name, w.started_at, w.finished_at
        from public.workout_sessions w
        where w.user_id=p_target and w.status='completed'
        order by w.started_at desc, w.id desc
        offset p_page * 20 limit 21
      ) history
    );
  end if;

  select jsonb_build_object(
    'id',w.id,'name',w.workout_name_snapshot,'started_at',w.started_at,'finished_at',w.finished_at,
    'exercises',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',e.id,'name',e.exercise_name_snapshot,'weight_convention',e.weight_convention_snapshot,
        'sets',coalesce((
          select jsonb_agg(jsonb_build_object(
            'id',s.id,'set_type',s.set_type,'reps',s.reps,'weight_kg',s.weight_kg
          ) order by s.position,s.id)
          from public.workout_sets s
          where s.workout_exercise_id=e.id and s.user_id=p_target and s.status='completed'
        ),'[]'::jsonb)
      ) order by e.position,e.id)
      from public.workout_exercises e where e.session_id=w.id and e.user_id=p_target
    ),'[]'::jsonb)
  ) into result
  from public.workout_sessions w
  where w.id=p_session and w.user_id=p_target and w.status='completed';
  if result is null then
    raise sqlstate 'PT404' using message = 'workout_not_available';
  end if;
  return result;
end;
$$;

revoke all on function public.admin_workout_view(uuid,uuid,integer) from public, anon, authenticated;
grant execute on function public.admin_workout_view(uuid,uuid,integer) to authenticated;
notify pgrst, 'reload schema';
commit;
