-- Pre-launch audit fixes (Dec 17, 2026).

-- 1. Joining a team by code failed with: column reference "join_code" is ambiguous.
--    The function parameter join_code collided with teams.join_code. Qualify it,
--    lock the team row so two partners cannot both take the last seat, and give a
--    friendly error when a team name is taken (case-insensitive).
create or replace function public.complete_signup(
  team_name text,
  join_code text,
  starting_handicap numeric,
  starting_scores jsonb,
  display_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  tid uuid;
  code text;
  members int;
  wanted_code text := upper(trim(coalesce(complete_signup.join_code, '')));
  wanted_team text := trim(coalesce(complete_signup.team_name, ''));
begin
  if uid is null then
    raise exception 'Sign in first.';
  end if;

  update public.profiles
    set name = coalesce(nullif(display_name, ''), name),
        starting_handicap = coalesce(complete_signup.starting_handicap, profiles.starting_handicap),
        starting_scores = coalesce(complete_signup.starting_scores, profiles.starting_scores)
    where id = uid;

  if length(wanted_team) >= 2 then
    if exists (select 1 from public.profiles p where p.id = uid and p.team_id is not null) then
      raise exception 'You are already on a team.';
    end if;
    if exists (select 1 from public.teams t where lower(t.name) = lower(wanted_team)) then
      raise exception 'That team name is already taken. Pick another name, or join your partner with their join code.';
    end if;
    loop
      code := public.gen_join_code();
      exit when not exists (select 1 from public.teams t where t.join_code = code);
    end loop;
    begin
      insert into public.teams(name, join_code) values (wanted_team, code) returning id into tid;
    exception when unique_violation then
      raise exception 'That team name is already taken. Pick another name, or join your partner with their join code.';
    end;
    update public.profiles p set team_id = tid where p.id = uid;
    return tid;
  end if;

  if length(wanted_code) > 0 then
    if exists (select 1 from public.profiles p where p.id = uid and p.team_id is not null) then
      raise exception 'You are already on a team.';
    end if;
    select t.id into tid from public.teams t where t.join_code = wanted_code for update;
    if tid is null then
      raise exception 'That team join code was not found.';
    end if;
    select count(*) into members from public.profiles p where p.team_id = tid;
    if members >= 2 then
      raise exception 'That team already has two players.';
    end if;
    update public.profiles p set team_id = tid where p.id = uid;
    return tid;
  end if;

  return tid;
end;
$$;

-- 2. The public roster views are SECURITY DEFINER and auto-updatable, and the
--    default privileges had given anon/authenticated INSERT/UPDATE/DELETE on them,
--    so anyone with the public anon key could edit or delete players and teams
--    through the views, bypassing RLS. Make them read-only for API roles.
revoke all on public.public_profiles, public.public_teams from anon, authenticated;
grant select on public.public_profiles, public.public_teams to anon, authenticated;

-- 3. Signed-in players could UPDATE their own profiles row, including role,
--    team_id, and handicaps, which let a player make themselves commissioner.
--    The app never writes profiles directly; every change goes through RPCs.
revoke insert, update, delete, truncate on public.profiles from anon, authenticated;
drop policy if exists profiles_update_self on public.profiles;

-- Defense in depth: API roles only read the remaining tables directly.
revoke insert, update, delete, truncate on public.teams, public.scores, public.weeks, public.courses, public.settings from anon, authenticated;

-- 4. Functions that are not meant to be called anonymously.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.complete_signup(text, text, numeric, jsonb, text) from public, anon;
revoke execute on function public.save_team_score(uuid, uuid, jsonb) from public, anon;
revoke execute on function public.admin_state() from public, anon;
revoke execute on function public.admin_save_settings(jsonb) from public, anon;
revoke execute on function public.admin_upsert_course(uuid, text, jsonb) from public, anon;
revoke execute on function public.admin_upsert_week(uuid, jsonb) from public, anon;
revoke execute on function public.admin_create_team(text) from public, anon;
revoke execute on function public.admin_delete_team(uuid) from public, anon;
revoke execute on function public.admin_reset_join_code(uuid) from public, anon;
revoke execute on function public.admin_update_player(uuid, jsonb) from public, anon;
revoke execute on function public.admin_delete_score(uuid, uuid) from public, anon;
revoke execute on function public.admin_remove_example_data() from public, anon;
revoke execute on function public.admin_mark_password_reset(uuid) from public, anon;

-- 5. Pin search_path on helper functions flagged by the advisor.
alter function public.entry_days() set search_path = public;
alter function public.gen_join_code() set search_path = public;
alter function public.week_is_open(public.weeks) set search_path = public;
