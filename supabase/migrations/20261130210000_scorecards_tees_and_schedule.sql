-- Scorecards, tees, 18-hole weeks, and the official 2027 schedule.
-- Non-destructive: does not touch profiles, auth, or the commissioner.

-- Course metadata
alter table public.courses add column if not exists slug text;
alter table public.courses add column if not exists location text;
alter table public.courses add column if not exists tees jsonb;
alter table public.courses add column if not exists default_tee text;
alter table public.courses add column if not exists photo text;
alter table public.courses add column if not exists photo_credit jsonb;
alter table public.courses add column if not exists sources jsonb;
alter table public.courses add column if not exists verification jsonb;
alter table public.courses add column if not exists verification_note text;

alter table public.weeks add column if not exists tee_name text;
alter table public.weeks add column if not exists hole_overrides jsonb;

alter table public.weeks drop constraint if exists weeks_side_check;
alter table public.weeks add constraint weeks_side_check check (side in ('nine', 'front', 'back', '18'));

create unique index if not exists courses_slug_uq on public.courses (slug) where slug is not null;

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

-- Official 2027 schedule. Skips a course or week that is already present.
insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select '098aca0b-9964-59c3-93ef-74bdc903f541', 'St Andrews Old Course', $c1h$[{"par": 4, "si": 10}, {"par": 4, "si": 6}, {"par": 4, "si": 16}, {"par": 4, "si": 8}, {"par": 5, "si": 2}, {"par": 4, "si": 12}, {"par": 4, "si": 4}, {"par": 3, "si": 14}, {"par": 4, "si": 18}, {"par": 4, "si": 15}, {"par": 3, "si": 7}, {"par": 4, "si": 3}, {"par": 4, "si": 11}, {"par": 5, "si": 1}, {"par": 4, "si": 9}, {"par": 4, "si": 13}, {"par": 4, "si": 5}, {"par": 4, "si": 17}]$c1h$::jsonb, false,
       'st-andrews-old', 'St Andrews, Scotland',
       $c1t$[{"name": "Black", "yards": [367, 400, 366, 413, 519, 368, 359, 170, 349, 341, 173, 309, 414, 527, 415, 377, 449, 354], "total": 6670, "rating": 73.4, "slope": 136}, {"name": "Blue", "yards": [355, 385, 344, 402, 509, 358, 347, 157, 290, 310, 164, 299, 391, 514, 391, 346, 427, 366], "total": 6355, "rating": 71.8, "slope": 133}, {"name": "Green", "yards": [346, 368, 322, 397, 462, 324, 340, 143, 263, 296, 154, 299, 379, 492, 369, 327, 417, 346], "total": 6044, "rating": 70.2, "slope": 127}]$c1t$::jsonb, 'Blue',
       'img/courses/st-andrews-old.jpg', $c1p${"author": "Eddy23", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "title": "File:Swilcan Bridge at St. Andrews.jpg", "page": "https://commons.wikimedia.org/wiki/File%3ASwilcan_Bridge_at_St._Andrews.jpg", "note": null}$c1p$::jsonb,
       $c1s$[{"label": "Official 2026 scorecard PDF (St Andrews Links)", "url": "https://assets-eu-01.kc-usercontent.com/faf6531c-2af4-0128-bed9-496b32f5822b/871d8536-7513-409e-8c38-11f7d4ecb2a4/Old%20Course%20Scorecard_2026.pdf"}, {"label": "St Andrews Links Old Course", "url": "https://standrews.com/golf/courses/old-course"}]$c1s$::jsonb, null,
       'Official St Andrews Links Old Course scorecard, 2026 (Black/Blue/Green mens card).'
where not exists (select 1 from public.courses where slug = 'st-andrews-old' or id = '098aca0b-9964-59c3-93ef-74bdc903f541');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select 'bb19b950-77ca-51b4-98fd-0d09bfed9f20', 'Sea Island (Seaside)', $c2h$[{"par": 4, "si": 7}, {"par": 4, "si": 3}, {"par": 3, "si": 9}, {"par": 4, "si": 1}, {"par": 4, "si": 11}, {"par": 3, "si": 17}, {"par": 5, "si": 15}, {"par": 4, "si": 13}, {"par": 4, "si": 5}, {"par": 4, "si": 6}, {"par": 4, "si": 10}, {"par": 3, "si": 12}, {"par": 4, "si": 2}, {"par": 4, "si": 16}, {"par": 5, "si": 14}, {"par": 4, "si": 8}, {"par": 3, "si": 18}, {"par": 4, "si": 4}]$c2h$::jsonb, false,
       'sea-island-seaside', 'St. Simons Island, Georgia',
       $c2t$[{"name": "Red", "yards": [414, 390, 204, 431, 404, 168, 551, 365, 436, 417, 423, 223, 404, 441, 549, 407, 191, 465], "total": 6883}, {"name": "Blue", "yards": [394, 378, 190, 421, 375, 162, 550, 343, 410, 410, 401, 207, 398, 400, 544, 377, 173, 435], "total": 6568, "rating": 72.3, "slope": 137}, {"name": "White", "yards": [387, 370, 180, 411, 352, 139, 518, 328, 400, 399, 388, 190, 389, 357, 520, 363, 160, 426], "total": 6277, "rating": 69.2, "slope": 129}, {"name": "Green", "yards": [380, 344, 170, 393, 329, 123, 478, 307, 390, 379, 342, 178, 364, 344, 505, 346, 130, 393], "total": 5895, "rating": 71.1, "slope": 135}, {"name": "Black", "yards": [373, 303, 160, 337, 324, 107, 447, 297, 345, 368, 331, 158, 267, 298, 464, 342, 117, 381], "total": 5419}, {"name": "Gold", "yards": [340, 288, 131, 326, 283, 102, 408, 259, 330, 297, 276, 137, 249, 291, 398, 258, 101, 339], "total": 4813}]$c2t$::jsonb, 'Blue',
       null, null,
       $c2s$[{"label": "Sea Island Resort — Seaside hole list", "url": "https://www.seaisland.com/golf/courses/seaside/"}, {"label": "GolfPass Seaside scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/414-seaside-at-sea-island-golf-club/scorecard-and-layout"}]$c2s$::jsonb, null,
       'Hole pars match the official Sea Island Seaside hole list. Stroke indexes and tee yardages from GolfPass (consistent with those pars). Front nine is par 35, not 36.'
where not exists (select 1 from public.courses where slug = 'sea-island-seaside' or id = 'bb19b950-77ca-51b4-98fd-0d09bfed9f20');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select '2412a392-7dc7-54e3-b498-909f096a9825', 'Valhalla', $c3h$[{"par": 4, "si": 13}, {"par": 5, "si": 9}, {"par": 3, "si": 11}, {"par": 4, "si": 15}, {"par": 4, "si": 3}, {"par": 4, "si": 1}, {"par": 5, "si": 5}, {"par": 3, "si": 17}, {"par": 4, "si": 7}, {"par": 5, "si": 6}, {"par": 3, "si": 16}, {"par": 4, "si": 2}, {"par": 4, "si": 14}, {"par": 3, "si": 18}, {"par": 4, "si": 10}, {"par": 4, "si": 4}, {"par": 4, "si": 8}, {"par": 5, "si": 12}]$c3h$::jsonb, false,
       'valhalla', 'Louisville, Kentucky',
       $c3t$[{"name": "Gold", "yards": [495, 530, 210, 375, 460, 495, 600, 190, 415, 595, 210, 490, 355, 255, 435, 515, 475, 575], "total": 7675}, {"name": "Black", "yards": [415, 500, 200, 350, 405, 475, 505, 175, 410, 555, 200, 445, 350, 215, 410, 440, 430, 540], "total": 7020}, {"name": "Green", "yards": [390, 475, 170, 325, 400, 450, 500, 160, 385, 520, 190, 420, 325, 165, 380, 400, 390, 480], "total": 6525}, {"name": "Blue", "yards": [345, 455, 160, 300, 380, 420, 490, 150, 295, 475, 165, 385, 285, 155, 350, 355, 360, 440], "total": 5965}, {"name": "Silver", "yards": [310, 410, 115, 205, 305, 340, 460, 130, 295, 410, 150, 330, 210, 135, 290, 315, 280, 395], "total": 5085}]$c3t$::jsonb, 'Green',
       null, null,
       $c3s$[{"label": "Valhalla Golf Club hole guide", "url": "https://www.valhallagolfclub.com/golf"}, {"label": "GolfPass Valhalla scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/6697-valhalla-golf-club/scorecard-and-layout"}]$c3s$::jsonb, null,
       'Pars match the club''s published hole descriptions (e.g. hole 2 is a par 5). Full par and SI from GolfPass.'
where not exists (select 1 from public.courses where slug = 'valhalla' or id = '2412a392-7dc7-54e3-b498-909f096a9825');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select '193e0967-43e0-509d-9d50-435a92f78a99', 'PGA National (Champion)', $c4h$[{"par": 4, "si": 11}, {"par": 4, "si": 3}, {"par": 5, "si": 7}, {"par": 4, "si": 13}, {"par": 3, "si": 17}, {"par": 5, "si": 1}, {"par": 3, "si": 15}, {"par": 4, "si": 9}, {"par": 4, "si": 5}, {"par": 5, "si": 6}, {"par": 4, "si": 4}, {"par": 4, "si": 8}, {"par": 4, "si": 12}, {"par": 4, "si": 10}, {"par": 3, "si": 18}, {"par": 4, "si": 14}, {"par": 3, "si": 16}, {"par": 5, "si": 2}]$c4h$::jsonb, false,
       'pga-national-champion', 'Palm Beach Gardens, Florida',
       $c4t$[{"name": "Bear", "yards": [365, 436, 538, 392, 171, 487, 225, 427, 403, 544, 449, 440, 389, 462, 178, 444, 173, 558], "total": 7081, "rating": 75.4, "slope": 144}, {"name": "Tee 1", "yards": [360, 416, 516, 355, 152, 478, 205, 400, 385, 526, 424, 410, 369, 425, 170, 420, 154, 547], "total": 6712, "rating": 73.6, "slope": 142}, {"name": "Tee 2", "yards": [346, 391, 491, 330, 137, 466, 185, 385, 361, 509, 399, 390, 335, 405, 158, 399, 137, 524], "total": 6348, "rating": 71.9, "slope": 136}, {"name": "Tee 3", "yards": [339, 357, 478, 315, 120, 450, 169, 374, 340, 477, 344, 379, 320, 392, 137, 361, 130, 506], "total": 5988, "rating": 70.3, "slope": 133}, {"name": "Tee 4", "yards": [311, 351, 427, 313, 91, 377, 144, 333, 311, 416, 258, 295, 288, 355, 113, 335, 106, 456], "total": 5280, "rating": 67.0, "slope": 125}, {"name": "Tee 5", "yards": [304, 301, 421, 285, 87, 373, 136, 288, 307, 411, 254, 291, 283, 347, 105, 333, 86, 449], "total": 5061, "rating": 66.0, "slope": 123}]$c4t$::jsonb, 'Tee 2',
       null, null,
       $c4s$[{"label": "PGA National Resort — The Champion", "url": "https://www.pgaresort.com/golf/courses/champion"}, {"label": "GolfPass Champion scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/15478-pga-national-resort-champion-course/scorecard-and-layout"}]$c4s$::jsonb, null,
       'Resort card is par 72 (official resort totals). Hole pars and SI from GolfPass and TheGrint, which agree. The PGA Tour / Cognizant setup is sometimes par 71 (hole 6 as a par 4); the league uses the regular resort card. Confirm on Trackman.'
where not exists (select 1 from public.courses where slug = 'pga-national-champion' or id = '193e0967-43e0-509d-9d50-435a92f78a99');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select '863f6086-5f7e-57d4-a098-8648c116dc4b', 'Muirfield Village', $c5h$[{"par": 4, "si": 13}, {"par": 4, "si": 5}, {"par": 4, "si": 9}, {"par": 3, "si": 17}, {"par": 5, "si": 1}, {"par": 4, "si": 7}, {"par": 5, "si": 3}, {"par": 3, "si": 15}, {"par": 4, "si": 11}, {"par": 4, "si": 6}, {"par": 5, "si": 2}, {"par": 3, "si": 16}, {"par": 4, "si": 14}, {"par": 4, "si": 12}, {"par": 5, "si": 4}, {"par": 3, "si": 18}, {"par": 4, "si": 10}, {"par": 4, "si": 8}]$c5h$::jsonb, false,
       'muirfield-village', 'Dublin, Ohio',
       $c5t$[{"name": "Memorial", "yards": [490, 459, 392, 210, 547, 455, 582, 200, 417, 472, 588, 180, 455, 360, 561, 218, 503, 480], "total": 7569, "rating": 77.4, "slope": 155}, {"name": "Blue", "yards": [432, 406, 370, 182, 522, 403, 557, 180, 384, 413, 532, 170, 405, 337, 528, 184, 421, 435], "total": 6861, "rating": 74.2, "slope": 151}, {"name": "White", "yards": [400, 391, 370, 170, 497, 381, 523, 155, 370, 403, 494, 150, 370, 322, 493, 155, 383, 403], "total": 6430, "rating": 72.1, "slope": 144}, {"name": "Green", "yards": [361, 355, 324, 140, 470, 347, 515, 135, 308, 370, 471, 125, 360, 322, 476, 140, 383, 380], "total": 5982, "rating": 70.3, "slope": 138}, {"name": "Red", "yards": [315, 309, 270, 132, 421, 328, 492, 118, 308, 370, 427, 97, 324, 258, 400, 97, 340, 335], "total": 5341, "rating": 66.6, "slope": 132}]$c5t$::jsonb, 'White',
       'img/courses/muirfield-village.jpg', $c5p${"author": "Nheyob", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "title": "File:Muirfield Village Golf Club (Dublin, Ohio).jpg", "page": "https://commons.wikimedia.org/wiki/File%3AMuirfield_Village_Golf_Club_%28Dublin%2C_Ohio%29.jpg", "note": "Club entrance and clubhouse, with the course visible behind the sign."}$c5p$::jsonb,
       $c5s$[{"label": "Official 2025 Memorial Tournament scorecard (pars)", "url": "https://pgatourmedia.pgatourhq.com/static-assets/page/files/tours/2025/pgatour/thememorialtournamentpresentedbyworkday/scorecards/Scorecard.pdf"}, {"label": "GolfPass Muirfield Village scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/15007-muirfield-village-golf-club/scorecard-and-layout"}]$c5s$::jsonb, null,
       'Hole pars match the official 2025 Memorial Tournament scorecard. Mens SI from GolfPass and BlueGolf, which agree. Wikipedia lists a different SI; the league uses the two agreeing scorecard databases. Confirm on Trackman.'
where not exists (select 1 from public.courses where slug = 'muirfield-village' or id = '863f6086-5f7e-57d4-a098-8648c116dc4b');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select 'd14b13fb-aaca-590e-984e-6d284602176e', 'Bandon Pacific Dunes', $c6h$[{"par": 4, "si": 5}, {"par": 4, "si": 13}, {"par": 5, "si": 15}, {"par": 4, "si": 1}, {"par": 3, "si": 9}, {"par": 4, "si": 17}, {"par": 4, "si": 3}, {"par": 4, "si": 11}, {"par": 4, "si": 7}, {"par": 3, "si": 6}, {"par": 3, "si": 14}, {"par": 5, "si": 12}, {"par": 4, "si": 2}, {"par": 3, "si": 18}, {"par": 5, "si": 16}, {"par": 4, "si": 10}, {"par": 3, "si": 8}, {"par": 5, "si": 4}]$c6h$::jsonb, false,
       'pacific-dunes', 'Bandon, Oregon',
       $c6t$[{"name": "Black", "yards": [370, 368, 499, 463, 199, 316, 464, 400, 406, 206, 148, 529, 444, 145, 539, 338, 208, 591], "total": 6633, "rating": 73.2, "slope": 143}, {"name": "Gold", "yards": [287, 335, 476, 410, 163, 288, 377, 349, 356, 149, 114, 476, 371, 119, 492, 301, 164, 548], "total": 5775, "rating": 68.9, "slope": 131}, {"name": "Green (Ladies)", "yards": [304, 335, 476, 449, 181, 288, 436, 369, 379, 163, 131, 507, 390, 128, 504, 338, 189, 575], "total": 6142, "rating": 76.1, "slope": 145}]$c6t$::jsonb, 'Black',
       'img/courses/pacific-dunes.jpg', $c6p${"author": "Visitor7", "license": "CC BY-SA 3.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0", "title": "File:Bandon Dunes Resort-7.jpg", "page": "https://commons.wikimedia.org/wiki/File%3ABandon_Dunes_Resort-7.jpg", "note": "Photograph is of Bandon Dunes Golf Resort and is not confirmed as Pacific Dunes specifically."}$c6p$::jsonb,
       $c6s$[{"label": "Bandon Dunes — Pacific Dunes", "url": "https://bandondunesgolf.com/golf/golf-courses/pacific-dunes-golf-course/"}, {"label": "Golf Handicapp Pacific Dunes scorecard", "url": "https://www.golfhandicapp.com/courses/bandon-dunes-pacific-dunes"}]$c6s$::jsonb, null,
       'Pars (36–35, par 71) match the official Bandon hole guide and published cards. SI and tee yardages from Golf Handicapp; another map source disagrees about which hole is SI 1 (4 vs 7). Flagged: confirm SI on Trackman. Back nine is par 35.'
where not exists (select 1 from public.courses where slug = 'pacific-dunes' or id = 'd14b13fb-aaca-590e-984e-6d284602176e');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select '11faf493-0313-53ce-a6b2-172ac9783f91', 'Royal Melbourne (Composite)', $c7h$[{"par": 4, "si": 1}, {"par": 4, "si": 3}, {"par": 4, "si": 5}, {"par": 4, "si": 7}, {"par": 3, "si": 9}, {"par": 4, "si": 11}, {"par": 3, "si": 13}, {"par": 4, "si": 15}, {"par": 4, "si": 17}, {"par": 4, "si": 2}, {"par": 4, "si": 4}, {"par": 4, "si": 6}, {"par": 4, "si": 8}, {"par": 5, "si": 10}, {"par": 4, "si": 12}, {"par": 3, "si": 14}, {"par": 5, "si": 16}, {"par": 4, "si": 18}]$c7h$::jsonb, false,
       'royal-melbourne-composite', 'Black Rock, Victoria, Australia',
       $c7t$[{"name": "Composite (published)", "yards": [392, 449, 304, 402, 161, 391, 135, 285, 416, 435, 401, 396, 324, 461, 350, 184, 520, 395], "total": 6401, "rating": 74, "slope": 132}]$c7t$::jsonb, 'Composite (published)',
       null, null,
       $c7s$[{"label": "Royal Melbourne — The Composite Course", "url": "https://www.royalmelbourne.com.au/courses/the-composite-course/"}, {"label": "Published composite scorecard (Golfify)", "url": "https://www.golfify.io/courses/royal-melbourne-golf-club-composite"}]$c7s$::jsonb, null,
       'Composite is a blend of East and West nines (official club page). A published composite card gives par 71 (front 34 / back 37) with odd SI on the front and even SI on the back, and 6,401 yards. This is NOT from the official club scorecard PDF. Confirm par, SI, and tees on Trackman before locking the week.'
where not exists (select 1 from public.courses where slug = 'royal-melbourne-composite' or id = '11faf493-0313-53ce-a6b2-172ac9783f91');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select 'f1ccedc8-2c7b-53e5-b177-56d8974bc437', 'Bethpage Black', $c8h$[{"par": 4, "si": 8}, {"par": 4, "si": 16}, {"par": 3, "si": 18}, {"par": 5, "si": 2}, {"par": 4, "si": 4}, {"par": 4, "si": 10}, {"par": 5, "si": 6}, {"par": 3, "si": 14}, {"par": 4, "si": 12}, {"par": 4, "si": 9}, {"par": 4, "si": 11}, {"par": 4, "si": 7}, {"par": 5, "si": 3}, {"par": 3, "si": 17}, {"par": 4, "si": 1}, {"par": 4, "si": 5}, {"par": 3, "si": 13}, {"par": 4, "si": 15}]$c8h$::jsonb, false,
       'bethpage-black', 'Farmingdale, New York',
       $c8t$[{"name": "Blue", "yards": [430, 389, 230, 517, 478, 408, 553, 210, 460, 502, 435, 501, 608, 158, 478, 490, 207, 411], "total": 7465, "rating": 77.5, "slope": 155}, {"name": "White", "yards": [429, 354, 158, 461, 423, 386, 525, 191, 385, 434, 421, 432, 543, 149, 430, 457, 195, 365], "total": 6738, "rating": 74.2, "slope": 148}, {"name": "Yellow", "yards": [426, 346, 128, 438, 401, 376, 489, 152, 293, 377, 412, 403, 472, 136, 417, 431, 178, 345], "total": 6220, "rating": 71.4, "slope": 144}]$c8t$::jsonb, 'Yellow',
       'img/courses/bethpage-black.jpg', $c8p${"author": "JazzyJoeyD", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "title": "File:Bethpage at the 2019 PGA Championship.jpg", "page": "https://commons.wikimedia.org/wiki/File%3ABethpage_at_the_2019_PGA_Championship.jpg", "note": "Welcome area at Bethpage State Park during the 2019 PGA Championship, not a hole view."}$c8p$::jsonb,
       $c8s$[{"label": "USGA National Course Rating Database (par 71)", "url": "https://ncrdb.usga.org/courseTeeInfo?CourseID=14914"}, {"label": "BlueGolf Bethpage Black detailed scorecard", "url": "https://course.bluegolf.com/bluegolf/course/course/bethpageblack/detailedscorecard.htm"}, {"label": "GolfPass Bethpage Black (SI differs)", "url": "https://www.golfpass.com/travel-advisor/courses/16929-black-at-bethpage-state-park-golf-course/scorecard-and-layout"}]$c8s$::jsonb, null,
       'Par 71 (36–35) is consistent across USGA NCRDB and published cards. SI is flagged: BlueGolf''s ''actual scorecard'' (SI 1 = 15th) disagrees with GolfPass (SI 1 = 4th). The league stores the BlueGolf card; confirm SI on Trackman. Back nine is par 35.'
where not exists (select 1 from public.courses where slug = 'bethpage-black' or id = 'f1ccedc8-2c7b-53e5-b177-56d8974bc437');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select '4cbb9bb8-56dd-5214-ae3b-4657a7184727', 'Adare Manor', $c9h$[{"par": 4, "si": 11}, {"par": 4, "si": 5}, {"par": 4, "si": 3}, {"par": 3, "si": 15}, {"par": 4, "si": 17}, {"par": 3, "si": 7}, {"par": 5, "si": 13}, {"par": 4, "si": 9}, {"par": 5, "si": 1}, {"par": 4, "si": 8}, {"par": 3, "si": 14}, {"par": 5, "si": 16}, {"par": 4, "si": 4}, {"par": 4, "si": 12}, {"par": 4, "si": 18}, {"par": 3, "si": 6}, {"par": 4, "si": 10}, {"par": 5, "si": 2}]$c9h$::jsonb, false,
       'adare-manor', 'Adare, County Limerick, Ireland',
       $c9t$[{"name": "Blue", "yards": null, "total": 7453, "rating": 74, "slope": 145}, {"name": "White", "yards": null, "total": 6590, "rating": 72, "slope": 135}, {"name": "Yellow", "yards": null, "total": 6053, "rating": 72, "slope": null}]$c9t$::jsonb, 'White',
       'img/courses/adare-manor.jpg', $c9p${"author": "David Dixon", "license": "CC BY-SA 2.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0", "title": "File:Adare Manor Golf Club - geograph.org.uk - 6297406.jpg", "page": "https://commons.wikimedia.org/wiki/File%3AAdare_Manor_Golf_Club_-_geograph.org.uk_-_6297406.jpg", "note": null}$c9p$::jsonb,
       $c9s$[{"label": "Adare Manor — Our Course", "url": "https://www.adaremanor.com/golf/our-course/"}, {"label": "Fairway Buds scorecard (par and SI)", "url": "https://fairwaybuds.com/courses/the-golf-course-at-adare-manor.html"}, {"label": "Golf Venues tee totals", "url": "https://golfvenues.co.uk/courses/adare-manor-hotel-golf-resort-adare-manor"}]$c9s$::jsonb, null,
       'Official club site confirms a par-72 championship course and lists hole 1 as a par 4, but does not publish a full SI card. Hole pars and SI below are from a third-party card (Fairway Buds). Tee totals (White 6,590) come from Golf Venues; per-hole yards were not confirmed. Confirm everything on Trackman.'
where not exists (select 1 from public.courses where slug = 'adare-manor' or id = '4cbb9bb8-56dd-5214-ae3b-4657a7184727');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select '34903797-6a7f-5ace-9706-87e0d9197cd4', 'Royal Troon', $c10h$[{"par": 4, "si": 16}, {"par": 4, "si": 7}, {"par": 4, "si": 11}, {"par": 5, "si": 4}, {"par": 3, "si": 14}, {"par": 5, "si": 2}, {"par": 4, "si": 9}, {"par": 3, "si": 18}, {"par": 4, "si": 5}, {"par": 4, "si": 10}, {"par": 4, "si": 1}, {"par": 4, "si": 6}, {"par": 4, "si": 12}, {"par": 3, "si": 15}, {"par": 4, "si": 3}, {"par": 5, "si": 8}, {"par": 3, "si": 13}, {"par": 4, "si": 17}]$c10h$::jsonb, false,
       'royal-troon', 'Troon, Scotland',
       $c10t$[{"name": "Black", "yards": [370, 391, 379, 599, 220, 623, 403, 123, 440, 452, 498, 451, 473, 200, 502, 572, 242, 464], "total": 7402}, {"name": "Blue", "yards": [370, 391, 379, 555, 210, 601, 403, 123, 422, 452, 483, 451, 473, 178, 502, 572, 218, 464], "total": 7247}, {"name": "White", "yards": [357, 381, 371, 522, 194, 544, 381, 123, 387, 385, 421, 420, 411, 175, 436, 533, 210, 374], "total": 6625}, {"name": "Yellow", "yards": [348, 346, 366, 476, 183, 518, 371, 114, 375, 367, 375, 377, 382, 167, 402, 504, 167, 344], "total": 6182}, {"name": "Green", "yards": [346, 345, 360, 476, 134, 466, 252, 118, 370, 302, 375, 368, 377, 132, 325, 495, 166, 331], "total": 5738}]$c10t$::jsonb, 'White',
       'img/courses/royal-troon.jpg', $c10p${"author": "Billy McCrorie", "license": "CC BY-SA 2.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0", "title": "File:Royal Troon Golf Courses - geograph.org.uk - 3829859.jpg", "page": "https://commons.wikimedia.org/wiki/File%3ARoyal_Troon_Golf_Courses_-_geograph.org.uk_-_3829859.jpg", "note": null}$c10p$::jsonb,
       $c10s$[{"label": "Official Old Course summer men's scorecard (March 2026 PDF)", "url": "https://www.royaltroon.co.uk/wp-content/uploads/2026/10/Old-Course-Summer-Men-Revised-March-2026.pdf"}, {"label": "Royal Troon scorecards", "url": "https://www.royaltroon.co.uk/scorecards/"}]$c10s$::jsonb, null,
       'Official Royal Troon Old Course men''s summer scorecard, revised March 2026. Back nine is par 35.'
where not exists (select 1 from public.courses where slug = 'royal-troon' or id = '34903797-6a7f-5ace-9706-87e0d9197cd4');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select 'd28b4c4b-90f2-576d-9385-d6ac86f3afc7', 'PGA Frisco (Fields Ranch East)', $c11h$[{"par": 5, "si": 9}, {"par": 4, "si": 5}, {"par": 5, "si": 17}, {"par": 3, "si": 11}, {"par": 4, "si": 7}, {"par": 4, "si": 1}, {"par": 4, "si": 13}, {"par": 3, "si": 15}, {"par": 4, "si": 3}, {"par": 4, "si": 8}, {"par": 4, "si": 12}, {"par": 4, "si": 4}, {"par": 3, "si": 10}, {"par": 5, "si": 2}, {"par": 4, "si": 14}, {"par": 4, "si": 6}, {"par": 3, "si": 18}, {"par": 5, "si": 16}]$c11h$::jsonb, false,
       'fields-ranch-east', 'Frisco, Texas',
       $c11t$[{"name": "PGA Championship", "yards": [633, 463, 609, 235, 500, 534, 345, 179, 482, 488, 413, 488, 269, 600, 358, 544, 144, 576], "total": 7860}, {"name": "I", "yards": [601, 430, 590, 215, 479, 510, 334, 166, 462, 480, 392, 470, 231, 571, 320, 520, 139, 557], "total": 7467}, {"name": "II", "yards": [580, 406, 560, 190, 458, 472, 312, 157, 440, 470, 376, 436, 210, 539, 300, 497, 126, 537], "total": 7066}, {"name": "III", "yards": [537, 368, 522, 156, 416, 435, 290, 142, 418, 440, 347, 395, 185, 525, 280, 464, 113, 510], "total": 6543}, {"name": "IV", "yards": [516, 317, 370, 140, 395, 327, 270, 90, 400, 350, 328, 353, 157, 500, 275, 350, 92, 480], "total": 5710}, {"name": "V", "yards": [354, 277, 354, 111, 315, 306, 212, 61, 273, 330, 280, 332, 83, 410, 242, 322, 78, 450], "total": 4790}]$c11t$::jsonb, 'III',
       null, null,
       $c11s$[{"label": "Fields Ranch golf", "url": "https://fieldsranch.com/golf"}, {"label": "GolfPass Fields Ranch East scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/43395-fields-ranch-golf-east-golf-course/scorecard-and-layout"}]$c11s$::jsonb, null,
       'Official club site confirms par 72. Hole pars, SI, and tee yardages from GolfPass Fields Ranch East scorecard.'
where not exists (select 1 from public.courses where slug = 'fields-ranch-east' or id = 'd28b4c4b-90f2-576d-9385-d6ac86f3afc7');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select '9bfec923-fcc0-5f92-bb9a-90caa5fd872b', 'Pinehurst No. 2', $c12h$[{"par": 4, "si": 11}, {"par": 4, "si": 3}, {"par": 4, "si": 9}, {"par": 4, "si": 1}, {"par": 5, "si": 15}, {"par": 3, "si": 5}, {"par": 4, "si": 7}, {"par": 5, "si": 17}, {"par": 3, "si": 13}, {"par": 5, "si": 18}, {"par": 4, "si": 8}, {"par": 4, "si": 10}, {"par": 4, "si": 6}, {"par": 4, "si": 2}, {"par": 3, "si": 12}, {"par": 5, "si": 16}, {"par": 3, "si": 14}, {"par": 4, "si": 4}]$c12h$::jsonb, false,
       'pinehurst-no-2', 'Pinehurst, North Carolina',
       $c12t$[{"name": "Blue", "yards": [393, 439, 350, 474, 508, 203, 393, 469, 174, 580, 455, 419, 375, 433, 183, 513, 185, 415], "total": 6961, "rating": 73.7, "slope": 133}, {"name": "White", "yards": [376, 411, 330, 434, 462, 178, 385, 440, 148, 455, 375, 360, 358, 419, 170, 478, 162, 366], "total": 6307, "rating": 70.7, "slope": 126}, {"name": "Green", "yards": [366, 390, 309, 326, 432, 170, 313, 419, 140, 438, 358, 336, 327, 347, 153, 437, 152, 358], "total": 5771, "rating": 68.0, "slope": 123}, {"name": "Red", "yards": [340, 342, 283, 316, 417, 116, 306, 400, 124, 421, 320, 293, 278, 337, 124, 411, 145, 329], "total": 5302, "rating": 65.5, "slope": 117}]$c12t$::jsonb, 'White',
       'img/courses/pinehurst-no-2.jpg', $c12p${"author": "State Archives of North Carolina", "license": "No restrictions", "licenseUrl": null, "title": "File:4th, Pinehurst No 2 001 (22130096452).jpg", "page": "https://commons.wikimedia.org/wiki/File%3A4th%2C_Pinehurst_No_2_001_%2822130096452%29.jpg", "note": "Historic postcard of the 4th hole on Pinehurst No. 2, from the State Archives of North Carolina."}$c12p$::jsonb,
       $c12s$[{"label": "Official Pinehurst No. 2 course page", "url": "https://www.pinehurst.com/golf/courses/no-2/"}, {"label": "Official 2026 No. 2 scorecard PDF", "url": "https://www.pinehurst.com/wp-content/uploads/2025/10/Scorecard_No2_yardage26-1.pdf"}]$c12s$::jsonb, null,
       'Official Pinehurst No. 2 scorecard (club site and 2026 yardage PDF). Regular tees are par 72 (holes 8 and 16 are par 5s). U.S. Open tees are par 70 and are not used for the league.'
where not exists (select 1 from public.courses where slug = 'pinehurst-no-2' or id = '9bfec923-fcc0-5f92-bb9a-90caa5fd872b');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select 'a84b89ae-7bea-5df6-9715-ee85fda4c422', 'Oakmont', $c13h$[{"par": 4, "si": 5}, {"par": 4, "si": 9}, {"par": 4, "si": 1}, {"par": 5, "si": 13}, {"par": 4, "si": 7}, {"par": 3, "si": 15}, {"par": 4, "si": 3}, {"par": 3, "si": 11}, {"par": 5, "si": 17}, {"par": 4, "si": 6}, {"par": 4, "si": 14}, {"par": 5, "si": 8}, {"par": 3, "si": 18}, {"par": 4, "si": 12}, {"par": 4, "si": 2}, {"par": 3, "si": 16}, {"par": 4, "si": 10}, {"par": 4, "si": 4}]$c13h$::jsonb, false,
       'oakmont', 'Oakmont, Pennsylvania',
       $c13t$[{"name": "Championship", "yards": [482, 346, 467, 612, 410, 203, 487, 293, 475, 460, 398, 663, 186, 381, 509, 237, 317, 505], "total": 7431}, {"name": "Green", "yards": [465, 345, 460, 560, 405, 195, 435, 250, 475, 460, 380, 615, 175, 380, 485, 230, 315, 500], "total": 7130}, {"name": "Blue", "yards": [445, 335, 415, 535, 370, 180, 390, 225, 460, 445, 355, 590, 155, 360, 460, 210, 295, 450], "total": 6675}, {"name": "White", "yards": [420, 320, 380, 470, 350, 165, 370, 205, 440, 435, 315, 555, 140, 345, 430, 185, 270, 420], "total": 6215}, {"name": "Brown", "yards": [410, 315, 340, 465, 315, 150, 355, 170, 380, 390, 295, 540, 130, 280, 415, 140, 250, 365], "total": 5705}, {"name": "Gold", "yards": [375, 270, 340, 425, 275, 105, 270, 170, 380, 390, 270, 470, 130, 270, 345, 135, 240, 365], "total": 5225}]$c13t$::jsonb, 'White',
       'img/courses/oakmont.jpg', $c13p${"author": "Designism", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "title": "File:Oakmont, PA Aerial 20250420.jpg", "page": "https://commons.wikimedia.org/wiki/File%3AOakmont%2C_PA_Aerial_20250420.jpg", "note": "Aerial view of Oakmont Country Club and the surrounding town."}$c13p$::jsonb,
       $c13s$[{"label": "GolfPass Oakmont scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/15016-oakmont-country-club/scorecard-and-layout"}]$c13s$::jsonb, null,
       'Member/published resort card is par 71 (36–35). U.S. Open setups are often par 70. Pars and SI from GolfPass. The private club does not publish a public official PDF. Confirm on Trackman. Back nine is par 35.'
where not exists (select 1 from public.courses where slug = 'oakmont' or id = 'a84b89ae-7bea-5df6-9715-ee85fda4c422');

insert into public.courses (id, name, holes, is_example, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
select 'd7bfaa7d-23d2-524c-ad51-73006ba594da', 'Pebble Beach', $c14h$[{"par": 4, "si": 6}, {"par": 5, "si": 10}, {"par": 4, "si": 12}, {"par": 4, "si": 16}, {"par": 3, "si": 14}, {"par": 5, "si": 2}, {"par": 3, "si": 18}, {"par": 4, "si": 4}, {"par": 4, "si": 8}, {"par": 4, "si": 3}, {"par": 4, "si": 9}, {"par": 3, "si": 17}, {"par": 4, "si": 7}, {"par": 5, "si": 1}, {"par": 4, "si": 13}, {"par": 4, "si": 11}, {"par": 3, "si": 15}, {"par": 5, "si": 5}]$c14h$::jsonb, false,
       'pebble-beach', 'Pebble Beach, California',
       $c14t$[{"name": "Blue", "yards": [378, 509, 397, 333, 189, 498, 107, 416, 483, 444, 370, 202, 401, 559, 393, 400, 182, 541], "total": 6802, "rating": 74.9, "slope": 144}, {"name": "Gold", "yards": [349, 491, 381, 308, 145, 490, 98, 388, 463, 428, 349, 187, 390, 545, 375, 378, 176, 531], "total": 6472, "rating": 73.4, "slope": 137}, {"name": "White", "yards": [337, 458, 340, 295, 134, 465, 94, 364, 436, 408, 338, 176, 370, 490, 338, 368, 166, 506], "total": 6083, "rating": 71.7, "slope": 135}, {"name": "Green", "yards": [328, 428, 291, 251, 125, 457, 90, 354, 362, 344, 303, 167, 302, 452, 330, 324, 148, 491], "total": 5547, "rating": 68.7, "slope": 126}, {"name": "Red", "yards": [310, 358, 285, 197, 111, 420, 87, 349, 350, 338, 298, 126, 295, 446, 247, 312, 142, 454], "total": 5125, "rating": 67.3, "slope": 124}]$c14t$::jsonb, 'Gold',
       'img/courses/pebble-beach.jpg', $c14p${"author": "Metallion", "license": "CC BY-SA 3.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0", "title": "File:Pebble Beach Golf Links, hole 7.jpg", "page": "https://commons.wikimedia.org/wiki/File%3APebble_Beach_Golf_Links%2C_hole_7.jpg", "note": null}$c14p$::jsonb,
       $c14s$[{"label": "Official Pebble Beach Golf Links hole guide", "url": "https://www.pebblebeach.com/golf/pebble-beach-golf-links/"}, {"label": "GolfPass Pebble Beach scorecard", "url": "https://www.golfpass.com/travel-advisor/courses/15191-pebble-beach-golf-linkstm/scorecard-and-layout"}]$c14s$::jsonb, null,
       'Hole pars match the official Pebble Beach Resorts hole guide (guest/resort par 72; hole 2 is a par 5 for guest play). Mens SI and tee yardages from GolfPass and BlueGolf, which agree.'
where not exists (select 1 from public.courses where slug = 'pebble-beach' or id = 'd7bfaa7d-23d2-524c-ad51-73006ba594da');

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', 'Week 1', ('2027-01-04' || ' 00:00:00-05')::timestamptz,
       c.id, 'front', false, false, 'Blue'
from public.courses c
where c.slug = 'st-andrews-old'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' or (w.label = 'Week 1' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select 'e3332827-4e47-5660-9119-e5d3357f5366', 'Week 2', ('2027-01-11' || ' 00:00:00-05')::timestamptz,
       c.id, 'front', false, false, 'Blue'
from public.courses c
where c.slug = 'sea-island-seaside'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = 'e3332827-4e47-5660-9119-e5d3357f5366' or (w.label = 'Week 2' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', 'Week 3', ('2027-01-18' || ' 00:00:00-05')::timestamptz,
       c.id, 'front', false, false, 'Green'
from public.courses c
where c.slug = 'valhalla'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' or (w.label = 'Week 3' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', 'Week 4', ('2027-01-25' || ' 00:00:00-05')::timestamptz,
       c.id, 'back', false, false, 'Tee 2'
from public.courses c
where c.slug = 'pga-national-champion'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' or (w.label = 'Week 4' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select 'a4192200-332b-57e3-812e-b5bfb9a388c0', 'Week 5', ('2027-02-01' || ' 00:00:00-05')::timestamptz,
       c.id, 'back', false, false, 'White'
from public.courses c
where c.slug = 'muirfield-village'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = 'a4192200-332b-57e3-812e-b5bfb9a388c0' or (w.label = 'Week 5' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select 'ff9f439e-f938-5611-ab80-4103dc232def', 'Week 6', ('2027-02-08' || ' 00:00:00-05')::timestamptz,
       c.id, 'front', false, false, 'Black'
from public.courses c
where c.slug = 'pacific-dunes'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = 'ff9f439e-f938-5611-ab80-4103dc232def' or (w.label = 'Week 6' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select 'c8d135e9-2c24-5da8-ae37-b0f54ff598fa', 'Week 7', ('2027-02-15' || ' 00:00:00-05')::timestamptz,
       c.id, 'front', false, false, 'Composite (published)'
from public.courses c
where c.slug = 'royal-melbourne-composite'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = 'c8d135e9-2c24-5da8-ae37-b0f54ff598fa' or (w.label = 'Week 7' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select 'ccf29c8f-f0a9-5ef2-9085-f8172906a6d6', 'Week 8', ('2027-02-22' || ' 00:00:00-05')::timestamptz,
       c.id, 'back', false, false, 'Yellow'
from public.courses c
where c.slug = 'bethpage-black'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = 'ccf29c8f-f0a9-5ef2-9085-f8172906a6d6' or (w.label = 'Week 8' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select 'd2db251e-c930-537b-8246-8a549c7a62b6', 'Week 9', ('2027-03-01' || ' 00:00:00-05')::timestamptz,
       c.id, 'front', false, false, 'White'
from public.courses c
where c.slug = 'adare-manor'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = 'd2db251e-c930-537b-8246-8a549c7a62b6' or (w.label = 'Week 9' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select 'f84f8d2a-837d-51da-bf19-a1e15ca87321', 'Week 10', ('2027-03-08' || ' 00:00:00-05')::timestamptz,
       c.id, 'front', false, false, 'White'
from public.courses c
where c.slug = 'royal-troon'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = 'f84f8d2a-837d-51da-bf19-a1e15ca87321' or (w.label = 'Week 10' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select '0202b406-bddb-54b1-af0b-3b3fdf5bc0d7', 'Week 11', ('2027-03-15' || ' 00:00:00-05')::timestamptz,
       c.id, 'front', false, false, 'III'
from public.courses c
where c.slug = 'fields-ranch-east'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = '0202b406-bddb-54b1-af0b-3b3fdf5bc0d7' or (w.label = 'Week 11' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select '8ad6c30e-6436-5137-a2d0-0eedf1514409', 'Week 12', ('2027-03-22' || ' 00:00:00-05')::timestamptz,
       c.id, 'back', false, false, 'White'
from public.courses c
where c.slug = 'pinehurst-no-2'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = '8ad6c30e-6436-5137-a2d0-0eedf1514409' or (w.label = 'Week 12' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select '79790a7f-26c8-5d46-bbe8-12efde43e5d0', 'Week 13', ('2027-03-29' || ' 00:00:00-05')::timestamptz,
       c.id, 'back', false, false, 'White'
from public.courses c
where c.slug = 'oakmont'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = '79790a7f-26c8-5d46-bbe8-12efde43e5d0' or (w.label = 'Week 13' and w.course_id = c.id))
  );

insert into public.weeks (id, label, opens_at, course_id, side, is_masters, is_example, tee_name)
select '59cb8394-083a-5efc-9b1d-8fbbbdbb8b6f', 'The Masters', ('2027-04-05' || ' 00:00:00-05')::timestamptz,
       c.id, '18', true, false, 'Gold'
from public.courses c
where c.slug = 'pebble-beach'
  and not exists (
    select 1 from public.weeks w
    where w.is_example = false and (w.id = '59cb8394-083a-5efc-9b1d-8fbbbdbb8b6f' or (w.label = 'The Masters' and w.course_id = c.id))
  );

