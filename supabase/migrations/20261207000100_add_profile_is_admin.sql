begin;
set local lock_timeout = '5s';

alter table public.profiles
  add column is_admin boolean not null default false;

-- The existing table-wide grants would also cover the new column.
-- Clients retain write privileges on the original columns, not on the role.
revoke insert, update on table public.profiles from public, anon, authenticated;
grant insert (user_id, display_name, training_goal, timezone, preferences, created_at, updated_at),
      update (user_id, display_name, training_goal, timezone, preferences, created_at, updated_at)
  on table public.profiles to authenticated;

do $$
begin
  if exists (
    select 1
    from (values ('anon'), ('authenticated')) as client(role_name)
    where pg_catalog.has_column_privilege(client.role_name, 'public.profiles', 'is_admin', 'INSERT')
       or pg_catalog.has_column_privilege(client.role_name, 'public.profiles', 'is_admin', 'UPDATE')
  ) then
    raise exception 'Unexpected client write privilege on profiles.is_admin';
  end if;
end;
$$;

comment on column public.profiles.is_admin is
  'Application administrator flag, set only through trusted maintenance.';

notify pgrst, 'reload schema';
commit;
