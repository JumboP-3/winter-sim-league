-- First-submission timestamp and a 24-hour player edit window.
-- Edits do not move submitted_at. Players must also still be inside
-- the week's two-week entry window. Commissioners can always override.

alter table public.scores
  add column if not exists submitted_at timestamptz;

update public.scores
  set submitted_at = coalesce(submitted_at, updated_at, now())
  where submitted_at is null;

alter table public.scores
  alter column submitted_at set default now();

alter table public.scores
  alter column submitted_at set not null;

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
