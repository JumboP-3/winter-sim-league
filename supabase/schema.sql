-- Winter Sim League schema, RLS, and RPCs.
-- Run this once in the Supabase SQL editor (paste the whole file).

create extension if not exists pgcrypto;

create table if not exists public.settings (
  key text primary key,
  value jsonb not null
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  join_code text not null unique,
  is_example boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  username text unique,
  name text not null,
  role text not null default 'player' check (role in ('player', 'commissioner')),
  team_id uuid references public.teams(id) on delete set null,
  starting_handicap numeric,
  starting_scores jsonb,
  handicap_override numeric,
  must_reset boolean not null default false,
  is_example boolean not null default false,
  created_at timestamptz not null default now(),
  constraint profiles_username_format check (
    username is null or username ~ '^[a-z][a-z0-9_-]{2,23}$'
  )
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  holes jsonb not null,
  slug text,
  location text,
  tees jsonb,
  default_tee text,
  photo text,
  photo_credit jsonb,
  sources jsonb,
  verification jsonb,
  verification_note text,
  is_example boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists courses_slug_uq on public.courses (slug) where slug is not null;

create table if not exists public.weeks (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  opens_at timestamptz not null,
  course_id uuid not null references public.courses(id),
  side text not null default 'nine' check (side in ('nine', 'front', 'back', '18')),
  tee_name text,
  hole_overrides jsonb,
  lock_override text check (lock_override in ('locked', 'open')),
  is_masters boolean not null default false,
  is_example boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.weeks(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  payload jsonb not null,
  submitted_by uuid,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (week_id, team_id)
);

insert into public.settings(key, value) values
  ('leagueName', '"GBMO Winter Sim League"'),
  ('recentRounds', '5'),
  ('bestCount', '3'),
  ('allowancePercent', '80'),
  ('minLeagueRounds', '5'),
  ('drops', '3'),
  ('dropStartWeek', '8'),
  ('minWeeksCounted', '1'),
  ('entryDays', '14'),
  ('timezone', '"America/New_York"')
on conflict (key) do nothing;

create or replace view public.public_profiles
with (security_invoker = false) as
  select id, username, name, role, team_id, starting_handicap, starting_scores, handicap_override, is_example
  from public.profiles;

create or replace view public.public_teams
with (security_invoker = false) as
  select id, name, is_example, created_at
  from public.teams;

create or replace function public.is_commissioner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'commissioner'
  );
$$;

create or replace function public.entry_days()
returns integer
language sql
stable
as $$
  select coalesce((select (value #>> '{}')::int from public.settings where key = 'entryDays'), 14);
$$;

create or replace function public.week_is_open(w public.weeks)
returns boolean
language sql
stable
as $$
  select case
    when w.lock_override = 'locked' then false
    when w.lock_override = 'open' then true
    when now() < w.opens_at then false
    when now() >= w.opens_at + (public.entry_days() || ' days')::interval then false
    else true
  end;
$$;

create or replace function public.gen_join_code()
returns text
language plpgsql
as $$
declare
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  out text := '';
  i int;
begin
  for i in 1..6 loop
    out := out || substr(chars, 1 + floor(random() * length(chars))::int, 1);
  end loop;
  return out;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, username, name, role, starting_handicap, starting_scores)
  values (
    new.id,
    lower(new.email),
    lower(coalesce(nullif(new.raw_user_meta_data->>'username', ''), split_part(new.email, '@', 1))),
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    'player',
    nullif(new.raw_user_meta_data->>'starting_handicap', '')::numeric,
    coalesce((new.raw_user_meta_data->'starting_scores'), '[]'::jsonb)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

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

create or replace function public.save_team_score(week uuid, team uuid, card jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  tid uuid;
  w public.weeks;
  is_admin boolean := public.is_commissioner();
  payload jsonb;
  first_submitted timestamptz;
begin
  if uid is null then
    raise exception 'Sign in to continue.';
  end if;
  select * into w from public.weeks where id = week;
  if w.id is null then
    raise exception 'Week not found.';
  end if;
  tid := coalesce(team, (select team_id from public.profiles where id = uid));
  if tid is null then
    raise exception 'Join a team before entering scores.';
  end if;
  if not is_admin and (select team_id from public.profiles where id = uid) is distinct from tid then
    raise exception 'You can only enter scores for your own team.';
  end if;
  if not is_admin and not public.week_is_open(w) then
    raise exception 'This week is locked. The commissioner can still enter or edit scores.';
  end if;
  if not is_admin then
    select submitted_at into first_submitted
    from public.scores
    where week_id = week and team_id = tid;
    if first_submitted is not null and now() >= first_submitted + interval '24 hours' then
      raise exception 'This scorecard is locked. You can only edit it for 24 hours after you first submit it. The commissioner can still make a change.';
    end if;
  end if;
  payload := jsonb_build_object('players', coalesce(card->'players', '[]'::jsonb));
  insert into public.scores(week_id, team_id, payload, submitted_by, submitted_at, updated_at)
  values (week, tid, payload, uid, now(), now())
  on conflict (week_id, team_id)
  do update set payload = excluded.payload, submitted_by = excluded.submitted_by, updated_at = now();
end;
$$;

create or replace function public.admin_state()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_commissioner() then
    raise exception 'Commissioner access required.';
  end if;
  return jsonb_build_object(
    'settings', (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from public.settings),
    'teams', (select coalesce(jsonb_agg(to_jsonb(t) || jsonb_build_object(
        'joinCode', t.join_code,
        'isExample', t.is_example,
        'players', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name)), '[]'::jsonb)
                    from public.profiles p where p.team_id = t.id)
      ) order by t.name), '[]'::jsonb) from public.teams t),
    'players', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'username', p.username, 'email', p.email, 'name', p.name, 'role', p.role, 'teamId', p.team_id,
        'startingHandicap', p.starting_handicap, 'startingScores', p.starting_scores,
        'handicapOverride', p.handicap_override, 'mustReset', p.must_reset, 'isExample', p.is_example
      ) order by p.name), '[]'::jsonb) from public.profiles p),
    'courses', (select coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object(
        'defaultTee', c.default_tee, 'photoCredit', c.photo_credit, 'verificationNote', c.verification_note
      ) order by c.name), '[]'::jsonb) from public.courses c),
    'weeks', (select coalesce(jsonb_agg(to_jsonb(w) || jsonb_build_object(
        'opensAt', w.opens_at, 'courseId', w.course_id, 'courseName', c.name,
        'lockOverride', w.lock_override, 'isExample', w.is_example,
        'isMasters', w.is_masters, 'teeName', w.tee_name, 'holeOverrides', w.hole_overrides
      ) order by w.opens_at), '[]'::jsonb)
      from public.weeks w join public.courses c on c.id = w.course_id)
  );
end;
$$;

create or replace function public.admin_save_settings(patch jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare k text;
begin
  if not public.is_commissioner() then raise exception 'Commissioner access required.'; end if;
  for k in select jsonb_object_keys(patch) loop
    insert into public.settings(key, value) values (k, patch -> k)
    on conflict (key) do update set value = excluded.value;
  end loop;
end;
$$;

create or replace function public.admin_upsert_course(course_id uuid, course_name text, course_holes jsonb)
returns public.courses
language plpgsql
security definer
set search_path = public
as $$
declare rec public.courses;
begin
  if not public.is_commissioner() then raise exception 'Commissioner access required.'; end if;
  if course_id is null then
    insert into public.courses(name, holes) values (course_name, course_holes) returning * into rec;
  else
    update public.courses set name = coalesce(course_name, name), holes = coalesce(course_holes, holes)
      where id = course_id returning * into rec;
  end if;
  return rec;
end;
$$;

create or replace function public.admin_upsert_week(week_id uuid, week jsonb)
returns public.weeks
language plpgsql
security definer
set search_path = public
as $$
declare rec public.weeks;
  opens timestamptz;
begin
  if not public.is_commissioner() then raise exception 'Commissioner access required.'; end if;
  if week ? 'opensAt' and nullif(week->>'opensAt', '') is not null then
    if (week->>'opensAt') ~ '^\d{4}-\d{2}-\d{2}$' then
      opens := ((week->>'opensAt') || ' 00:00:00-05')::timestamptz;
    else
      opens := (week->>'opensAt')::timestamptz;
    end if;
  elsif week_id is null then
    opens := now();
  end if;
  if week_id is null then
    insert into public.weeks(label, opens_at, course_id, side, lock_override, is_masters, tee_name, hole_overrides)
    values (
      week->>'label',
      opens,
      (week->>'courseId')::uuid,
      coalesce(week->>'side', 'nine'),
      week->>'lockOverride',
      coalesce((week->>'isMasters')::boolean, false),
      week->>'teeName',
      case when week ? 'holeOverrides' then week->'holeOverrides' else null end
    )
    returning * into rec;
  else
    update public.weeks
      set label = coalesce(week->>'label', label),
          opens_at = coalesce(opens, opens_at),
          course_id = coalesce((week->>'courseId')::uuid, course_id),
          side = coalesce(week->>'side', side),
          lock_override = case
            when week ? 'lockOverride' then nullif(week->>'lockOverride', '')
            else lock_override
          end,
          is_masters = case
            when week ? 'isMasters' then coalesce((week->>'isMasters')::boolean, false)
            else is_masters
          end,
          tee_name = case
            when week ? 'teeName' then week->>'teeName'
            else tee_name
          end,
          hole_overrides = case
            when week ? 'holeOverrides' then week->'holeOverrides'
            else hole_overrides
          end
      where id = week_id
      returning * into rec;
  end if;
  return rec;
end;
$$;

create or replace function public.admin_create_team(team_name text)
returns public.teams
language plpgsql
security definer
set search_path = public
as $$
declare rec public.teams; code text;
begin
  if not public.is_commissioner() then raise exception 'Commissioner access required.'; end if;
  loop
    code := public.gen_join_code();
    exit when not exists (select 1 from public.teams where join_code = code);
  end loop;
  insert into public.teams(name, join_code) values (trim(team_name), code) returning * into rec;
  return rec;
end;
$$;

create or replace function public.admin_delete_team(team uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_commissioner() then raise exception 'Commissioner access required.'; end if;
  update public.profiles set team_id = null where team_id = team;
  delete from public.scores where team_id = team;
  delete from public.teams where id = team;
end;
$$;

create or replace function public.admin_reset_join_code(team uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare code text;
begin
  if not public.is_commissioner() then raise exception 'Commissioner access required.'; end if;
  loop
    code := public.gen_join_code();
    exit when not exists (select 1 from public.teams where join_code = code);
  end loop;
  update public.teams set join_code = code where id = team;
  return code;
end;
$$;

create or replace function public.admin_update_player(player uuid, patch jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_commissioner() then raise exception 'Commissioner access required.'; end if;
  update public.profiles
    set name = coalesce(nullif(patch->>'name', ''), name),
        email = coalesce(nullif(patch->>'email', ''), email),
        role = case when patch->>'role' = 'commissioner' then 'commissioner' when patch->>'role' = 'player' then 'player' else role end,
        team_id = case when patch ? 'teamId' then nullif(patch->>'teamId', '')::uuid else team_id end,
        starting_handicap = case when patch ? 'startingHandicap' then nullif(patch->>'startingHandicap', '')::numeric else starting_handicap end,
        handicap_override = case when patch ? 'handicapOverride' then nullif(patch->>'handicapOverride', '')::numeric else handicap_override end,
        starting_scores = case when patch ? 'startingScores' then patch->'startingScores' else starting_scores end
    where id = player;
end;
$$;

create or replace function public.admin_delete_score(week uuid, team uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_commissioner() then raise exception 'Commissioner access required.'; end if;
  delete from public.scores where week_id = week and team_id = team;
end;
$$;

create or replace function public.admin_remove_example_data()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare shift jsonb;
  rec record;
begin
  if not public.is_commissioner() then raise exception 'Commissioner access required.'; end if;
  -- Restore official open dates if a demo preview shifted them.
  select value into shift from public.settings where key = 'demoShiftOpens';
  if shift is not null and jsonb_typeof(shift) = 'object' then
    for rec in select key, value from jsonb_each_text(shift) loop
      update public.weeks
        set opens_at = rec.value::timestamptz
        where id = rec.key::uuid and is_example = false;
    end loop;
    delete from public.settings where key = 'demoShiftOpens';
  end if;
  delete from public.scores
    where week_id in (select id from public.weeks where is_example)
       or team_id in (select id from public.teams where is_example);
  delete from public.weeks where is_example;
  -- Never delete the commissioner or any non-demo account.
  delete from auth.users
    where id in (select id from public.profiles where is_example and coalesce(role, 'player') <> 'commissioner');
  delete from public.profiles where is_example and coalesce(role, 'player') <> 'commissioner';
  delete from public.teams where is_example;
  delete from public.courses where is_example
    and id not in (select course_id from public.weeks);
end;
$$;

create or replace function public.admin_mark_password_reset(player uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_commissioner() then raise exception 'Commissioner access required.'; end if;
  update public.profiles set must_reset = true where id = player;
  if not found then
    raise exception 'Player not found.';
  end if;
end;
$$;

create or replace function public.password_reset_pending(p_username text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public.profiles
    where username = lower(trim(p_username)) and must_reset = true
  );
end;
$$;

create or replace function public.complete_password_reset(p_username text, p_password text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid;
begin
  if p_password is null or length(p_password) < 8 then
    raise exception 'Password must be at least 8 characters.';
  end if;
  select id into pid
    from public.profiles
    where username = lower(trim(p_username)) and must_reset = true;
  if pid is null then
    raise exception 'No password reset is pending for that username.';
  end if;
  update auth.users
    set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
        updated_at = now()
    where id = pid;
  delete from auth.sessions where user_id = pid;
  update public.profiles set must_reset = false where id = pid;
end;
$$;

alter table public.settings enable row level security;
alter table public.teams enable row level security;
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.weeks enable row level security;
alter table public.scores enable row level security;

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for all using (public.is_commissioner()) with check (public.is_commissioner());

drop policy if exists teams_read on public.teams;
create policy teams_read on public.teams for select using (
  public.is_commissioner() or id in (select team_id from public.profiles where id = auth.uid())
);
-- Public roster is the public_teams view (no join codes).

drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles for select using (id = auth.uid() or public.is_commissioner());

drop policy if exists courses_read on public.courses;
create policy courses_read on public.courses for select using (true);
drop policy if exists courses_admin on public.courses;
create policy courses_admin on public.courses for all using (public.is_commissioner()) with check (public.is_commissioner());

drop policy if exists weeks_read on public.weeks;
create policy weeks_read on public.weeks for select using (true);
drop policy if exists weeks_admin on public.weeks;
create policy weeks_admin on public.weeks for all using (public.is_commissioner()) with check (public.is_commissioner());

drop policy if exists scores_read on public.scores;
create policy scores_read on public.scores for select using (true);
drop policy if exists scores_admin on public.scores;
create policy scores_admin on public.scores for all using (public.is_commissioner()) with check (public.is_commissioner());

grant usage on schema public to anon, authenticated;
grant select on public.settings, public.courses, public.weeks, public.scores, public.public_profiles, public.public_teams to anon, authenticated;
grant select on public.teams, public.profiles to authenticated;
grant execute on function public.complete_signup(text, text, numeric, jsonb, text) to authenticated;
grant execute on function public.save_team_score(uuid, uuid, jsonb) to authenticated;
grant execute on function public.admin_state() to authenticated;
grant execute on function public.admin_save_settings(jsonb) to authenticated;
grant execute on function public.admin_upsert_course(uuid, text, jsonb) to authenticated;
grant execute on function public.admin_upsert_week(uuid, jsonb) to authenticated;
grant execute on function public.admin_create_team(text) to authenticated;
grant execute on function public.admin_delete_team(uuid) to authenticated;
grant execute on function public.admin_reset_join_code(uuid) to authenticated;
grant execute on function public.admin_update_player(uuid, jsonb) to authenticated;
grant execute on function public.admin_delete_score(uuid, uuid) to authenticated;
grant execute on function public.admin_remove_example_data() to authenticated;
grant execute on function public.admin_mark_password_reset(uuid) to authenticated;
grant execute on function public.password_reset_pending(text) to anon, authenticated;
grant execute on function public.complete_password_reset(text, text) to anon, authenticated;

-- Pre-launch hardening (see migrations/20261217223000_prelaunch_security_and_join_fix.sql)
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
