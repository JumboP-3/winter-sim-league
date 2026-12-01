-- Non-destructive: add Masters flag and new scoring settings.
-- Does not touch profiles or auth. Existing commissioner stays in place.

alter table public.weeks
  add column if not exists is_masters boolean not null default false;

insert into public.settings(key, value) values
  ('dropStartWeek', '8'::jsonb),
  ('minLeagueRounds', '5'::jsonb)
on conflict (key) do nothing;

update public.settings set value = '80'::jsonb where key = 'allowancePercent';
update public.settings set value = '"GBMO Winter Sim League"'::jsonb where key = 'leagueName';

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
  if (week->>'opensAt') ~ '^\d{4}-\d{2}-\d{2}$' then
    opens := ((week->>'opensAt') || ' 00:00:00-05')::timestamptz;
  else
    opens := coalesce((week->>'opensAt')::timestamptz, now());
  end if;
  if week_id is null then
    insert into public.weeks(label, opens_at, course_id, side, lock_override, is_masters)
    values (
      week->>'label',
      opens,
      (week->>'courseId')::uuid,
      coalesce(week->>'side', 'nine'),
      week->>'lockOverride',
      coalesce((week->>'isMasters')::boolean, false)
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
          end
      where id = week_id
      returning * into rec;
  end if;
  return rec;
end;
$$;
