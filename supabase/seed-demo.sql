-- Demo preview data for GBMO Winter Sim League.
-- 12 two-person demo teams and per-hole scores for weeks 1-4.
-- Does not touch the commissioner (jpcoughlin) or official courses.
-- Official week-1–4 dates are saved in settings.demoShiftOpens and restored by
-- Admin > Settings > Remove demo data.
-- Safe to re-run: existing demo usernames and team names are left as-is.

do $$
declare shift jsonb;
begin
  if not exists (select 1 from public.settings where key = 'demoShiftOpens' and value is not null and jsonb_typeof(value) = 'object') then
    select jsonb_object_agg(id::text, to_char(opens_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) into shift
    from public.weeks
    where is_example = false and label in ('Week 1','Week 2','Week 3','Week 4');
    insert into public.settings(key, value) values ('demoShiftOpens', shift)
    on conflict (key) do update set value = excluded.value;
  end if;
  update public.weeks set opens_at = '2026-11-09 00:00:00-05'::timestamptz where is_example = false and label = 'Week 1';
  update public.weeks set opens_at = '2026-11-16 00:00:00-05'::timestamptz where is_example = false and label = 'Week 2';
  update public.weeks set opens_at = '2026-11-23 00:00:00-05'::timestamptz where is_example = false and label = 'Week 3';
  update public.weeks set opens_at = '2026-11-30 00:00:00-05'::timestamptz where is_example = false and label = 'Week 4';
end $$;

insert into public.teams (id, name, join_code, is_example)
select '8a26788d-2970-5e8c-ae93-c34160ea258d', 'Demo: Fairway Friends', 'DEMO01', true
where not exists (select 1 from public.teams where id = '8a26788d-2970-5e8c-ae93-c34160ea258d' or name = 'Demo: Fairway Friends');

-- player demo_arivera
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'a41f357d-09b1-5264-a735-e2874a2c351a', 'authenticated', 'authenticated',
       'demo_arivera@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'a41f357d-09b1-5264-a735-e2874a2c351a' or email = 'demo_arivera@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'a41f357d-09b1-5264-a735-e2874a2c351a', 'a41f357d-09b1-5264-a735-e2874a2c351a', 'email',
       jsonb_build_object('sub', 'a41f357d-09b1-5264-a735-e2874a2c351a', 'email', 'demo_arivera@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'a41f357d-09b1-5264-a735-e2874a2c351a')
  and not exists (select 1 from auth.identities where user_id = 'a41f357d-09b1-5264-a735-e2874a2c351a' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'a41f357d-09b1-5264-a735-e2874a2c351a', 'demo_arivera@users.invalid', 'demo_arivera', 'Alex Rivera', 'player',
       (select id from public.teams where name = 'Demo: Fairway Friends' or id = '8a26788d-2970-5e8c-ae93-c34160ea258d' limit 1),
       7, false, true
where exists (select 1 from auth.users where id = 'a41f357d-09b1-5264-a735-e2874a2c351a')
  and not exists (select 1 from public.profiles where id = 'a41f357d-09b1-5264-a735-e2874a2c351a' or username = 'demo_arivera')
  and lower('demo_arivera') <> 'jpcoughlin';

-- player demo_bchen
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'ecebcf06-87fd-51bf-9c75-0b08c19a75fd', 'authenticated', 'authenticated',
       'demo_bchen@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'ecebcf06-87fd-51bf-9c75-0b08c19a75fd' or email = 'demo_bchen@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'ecebcf06-87fd-51bf-9c75-0b08c19a75fd', 'ecebcf06-87fd-51bf-9c75-0b08c19a75fd', 'email',
       jsonb_build_object('sub', 'ecebcf06-87fd-51bf-9c75-0b08c19a75fd', 'email', 'demo_bchen@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'ecebcf06-87fd-51bf-9c75-0b08c19a75fd')
  and not exists (select 1 from auth.identities where user_id = 'ecebcf06-87fd-51bf-9c75-0b08c19a75fd' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'ecebcf06-87fd-51bf-9c75-0b08c19a75fd', 'demo_bchen@users.invalid', 'demo_bchen', 'Blair Chen', 'player',
       (select id from public.teams where name = 'Demo: Fairway Friends' or id = '8a26788d-2970-5e8c-ae93-c34160ea258d' limit 1),
       11, false, true
where exists (select 1 from auth.users where id = 'ecebcf06-87fd-51bf-9c75-0b08c19a75fd')
  and not exists (select 1 from public.profiles where id = 'ecebcf06-87fd-51bf-9c75-0b08c19a75fd' or username = 'demo_bchen')
  and lower('demo_bchen') <> 'jpcoughlin';

insert into public.teams (id, name, join_code, is_example)
select '9701efe4-34f0-51cb-b418-f4ceb60e8f17', 'Demo: Pin Seekers', 'DEMO02', true
where not exists (select 1 from public.teams where id = '9701efe4-34f0-51cb-b418-f4ceb60e8f17' or name = 'Demo: Pin Seekers');

-- player demo_cbrooks
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '2c6fc91e-9f96-516f-8505-5da5c721fe60', 'authenticated', 'authenticated',
       'demo_cbrooks@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '2c6fc91e-9f96-516f-8505-5da5c721fe60' or email = 'demo_cbrooks@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '2c6fc91e-9f96-516f-8505-5da5c721fe60', '2c6fc91e-9f96-516f-8505-5da5c721fe60', 'email',
       jsonb_build_object('sub', '2c6fc91e-9f96-516f-8505-5da5c721fe60', 'email', 'demo_cbrooks@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '2c6fc91e-9f96-516f-8505-5da5c721fe60')
  and not exists (select 1 from auth.identities where user_id = '2c6fc91e-9f96-516f-8505-5da5c721fe60' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '2c6fc91e-9f96-516f-8505-5da5c721fe60', 'demo_cbrooks@users.invalid', 'demo_cbrooks', 'Casey Brooks', 'player',
       (select id from public.teams where name = 'Demo: Pin Seekers' or id = '9701efe4-34f0-51cb-b418-f4ceb60e8f17' limit 1),
       4, false, true
where exists (select 1 from auth.users where id = '2c6fc91e-9f96-516f-8505-5da5c721fe60')
  and not exists (select 1 from public.profiles where id = '2c6fc91e-9f96-516f-8505-5da5c721fe60' or username = 'demo_cbrooks')
  and lower('demo_cbrooks') <> 'jpcoughlin';

-- player demo_dpatel
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'f4cddcab-fc27-5081-bd95-47d360a0b7ee', 'authenticated', 'authenticated',
       'demo_dpatel@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'f4cddcab-fc27-5081-bd95-47d360a0b7ee' or email = 'demo_dpatel@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'f4cddcab-fc27-5081-bd95-47d360a0b7ee', 'f4cddcab-fc27-5081-bd95-47d360a0b7ee', 'email',
       jsonb_build_object('sub', 'f4cddcab-fc27-5081-bd95-47d360a0b7ee', 'email', 'demo_dpatel@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'f4cddcab-fc27-5081-bd95-47d360a0b7ee')
  and not exists (select 1 from auth.identities where user_id = 'f4cddcab-fc27-5081-bd95-47d360a0b7ee' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'f4cddcab-fc27-5081-bd95-47d360a0b7ee', 'demo_dpatel@users.invalid', 'demo_dpatel', 'Drew Patel', 'player',
       (select id from public.teams where name = 'Demo: Pin Seekers' or id = '9701efe4-34f0-51cb-b418-f4ceb60e8f17' limit 1),
       9, false, true
where exists (select 1 from auth.users where id = 'f4cddcab-fc27-5081-bd95-47d360a0b7ee')
  and not exists (select 1 from public.profiles where id = 'f4cddcab-fc27-5081-bd95-47d360a0b7ee' or username = 'demo_dpatel')
  and lower('demo_dpatel') <> 'jpcoughlin';

insert into public.teams (id, name, join_code, is_example)
select 'b5dc703b-d4cd-5091-bf8a-d23266395233', 'Demo: Mulligan & Co.', 'DEMO03', true
where not exists (select 1 from public.teams where id = 'b5dc703b-d4cd-5091-bf8a-d23266395233' or name = 'Demo: Mulligan & Co.');

-- player demo_ewalsh
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'c1c4f465-4f24-5709-91f9-56ede41b6de9', 'authenticated', 'authenticated',
       'demo_ewalsh@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'c1c4f465-4f24-5709-91f9-56ede41b6de9' or email = 'demo_ewalsh@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'c1c4f465-4f24-5709-91f9-56ede41b6de9', 'c1c4f465-4f24-5709-91f9-56ede41b6de9', 'email',
       jsonb_build_object('sub', 'c1c4f465-4f24-5709-91f9-56ede41b6de9', 'email', 'demo_ewalsh@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'c1c4f465-4f24-5709-91f9-56ede41b6de9')
  and not exists (select 1 from auth.identities where user_id = 'c1c4f465-4f24-5709-91f9-56ede41b6de9' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'c1c4f465-4f24-5709-91f9-56ede41b6de9', 'demo_ewalsh@users.invalid', 'demo_ewalsh', 'Emery Walsh', 'player',
       (select id from public.teams where name = 'Demo: Mulligan & Co.' or id = 'b5dc703b-d4cd-5091-bf8a-d23266395233' limit 1),
       14, false, true
where exists (select 1 from auth.users where id = 'c1c4f465-4f24-5709-91f9-56ede41b6de9')
  and not exists (select 1 from public.profiles where id = 'c1c4f465-4f24-5709-91f9-56ede41b6de9' or username = 'demo_ewalsh')
  and lower('demo_ewalsh') <> 'jpcoughlin';

-- player demo_fjones
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '602edb0a-7ed3-5885-a8fe-839a6b89fe80', 'authenticated', 'authenticated',
       'demo_fjones@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '602edb0a-7ed3-5885-a8fe-839a6b89fe80' or email = 'demo_fjones@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '602edb0a-7ed3-5885-a8fe-839a6b89fe80', '602edb0a-7ed3-5885-a8fe-839a6b89fe80', 'email',
       jsonb_build_object('sub', '602edb0a-7ed3-5885-a8fe-839a6b89fe80', 'email', 'demo_fjones@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '602edb0a-7ed3-5885-a8fe-839a6b89fe80')
  and not exists (select 1 from auth.identities where user_id = '602edb0a-7ed3-5885-a8fe-839a6b89fe80' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '602edb0a-7ed3-5885-a8fe-839a6b89fe80', 'demo_fjones@users.invalid', 'demo_fjones', 'Fin Jones', 'player',
       (select id from public.teams where name = 'Demo: Mulligan & Co.' or id = 'b5dc703b-d4cd-5091-bf8a-d23266395233' limit 1),
       8, false, true
where exists (select 1 from auth.users where id = '602edb0a-7ed3-5885-a8fe-839a6b89fe80')
  and not exists (select 1 from public.profiles where id = '602edb0a-7ed3-5885-a8fe-839a6b89fe80' or username = 'demo_fjones')
  and lower('demo_fjones') <> 'jpcoughlin';

insert into public.teams (id, name, join_code, is_example)
select '2642c12e-8a60-5015-998f-8b2019512a07', 'Demo: Sandbaggers', 'DEMO04', true
where not exists (select 1 from public.teams where id = '2642c12e-8a60-5015-998f-8b2019512a07' or name = 'Demo: Sandbaggers');

-- player demo_gmorales
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '3765a601-4581-5cc2-825d-ced24b6faf1c', 'authenticated', 'authenticated',
       'demo_gmorales@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '3765a601-4581-5cc2-825d-ced24b6faf1c' or email = 'demo_gmorales@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '3765a601-4581-5cc2-825d-ced24b6faf1c', '3765a601-4581-5cc2-825d-ced24b6faf1c', 'email',
       jsonb_build_object('sub', '3765a601-4581-5cc2-825d-ced24b6faf1c', 'email', 'demo_gmorales@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '3765a601-4581-5cc2-825d-ced24b6faf1c')
  and not exists (select 1 from auth.identities where user_id = '3765a601-4581-5cc2-825d-ced24b6faf1c' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '3765a601-4581-5cc2-825d-ced24b6faf1c', 'demo_gmorales@users.invalid', 'demo_gmorales', 'Gia Morales', 'player',
       (select id from public.teams where name = 'Demo: Sandbaggers' or id = '2642c12e-8a60-5015-998f-8b2019512a07' limit 1),
       6, false, true
where exists (select 1 from auth.users where id = '3765a601-4581-5cc2-825d-ced24b6faf1c')
  and not exists (select 1 from public.profiles where id = '3765a601-4581-5cc2-825d-ced24b6faf1c' or username = 'demo_gmorales')
  and lower('demo_gmorales') <> 'jpcoughlin';

-- player demo_hliu
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'bd871ad8-4e0d-59f7-9905-ced201a5dabf', 'authenticated', 'authenticated',
       'demo_hliu@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'bd871ad8-4e0d-59f7-9905-ced201a5dabf' or email = 'demo_hliu@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'bd871ad8-4e0d-59f7-9905-ced201a5dabf', 'bd871ad8-4e0d-59f7-9905-ced201a5dabf', 'email',
       jsonb_build_object('sub', 'bd871ad8-4e0d-59f7-9905-ced201a5dabf', 'email', 'demo_hliu@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'bd871ad8-4e0d-59f7-9905-ced201a5dabf')
  and not exists (select 1 from auth.identities where user_id = 'bd871ad8-4e0d-59f7-9905-ced201a5dabf' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'bd871ad8-4e0d-59f7-9905-ced201a5dabf', 'demo_hliu@users.invalid', 'demo_hliu', 'Hank Liu', 'player',
       (select id from public.teams where name = 'Demo: Sandbaggers' or id = '2642c12e-8a60-5015-998f-8b2019512a07' limit 1),
       12, false, true
where exists (select 1 from auth.users where id = 'bd871ad8-4e0d-59f7-9905-ced201a5dabf')
  and not exists (select 1 from public.profiles where id = 'bd871ad8-4e0d-59f7-9905-ced201a5dabf' or username = 'demo_hliu')
  and lower('demo_hliu') <> 'jpcoughlin';

insert into public.teams (id, name, join_code, is_example)
select '9da33111-90f5-5329-9440-4a3f26e60576', 'Demo: The Divoteers', 'DEMO05', true
where not exists (select 1 from public.teams where id = '9da33111-90f5-5329-9440-4a3f26e60576' or name = 'Demo: The Divoteers');

-- player demo_inakamura
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '3b437a4f-4d6f-5df1-981b-01dcf1ebb949', 'authenticated', 'authenticated',
       'demo_inakamura@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '3b437a4f-4d6f-5df1-981b-01dcf1ebb949' or email = 'demo_inakamura@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '3b437a4f-4d6f-5df1-981b-01dcf1ebb949', '3b437a4f-4d6f-5df1-981b-01dcf1ebb949', 'email',
       jsonb_build_object('sub', '3b437a4f-4d6f-5df1-981b-01dcf1ebb949', 'email', 'demo_inakamura@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '3b437a4f-4d6f-5df1-981b-01dcf1ebb949')
  and not exists (select 1 from auth.identities where user_id = '3b437a4f-4d6f-5df1-981b-01dcf1ebb949' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '3b437a4f-4d6f-5df1-981b-01dcf1ebb949', 'demo_inakamura@users.invalid', 'demo_inakamura', 'Ivy Nakamura', 'player',
       (select id from public.teams where name = 'Demo: The Divoteers' or id = '9da33111-90f5-5329-9440-4a3f26e60576' limit 1),
       10, false, true
where exists (select 1 from auth.users where id = '3b437a4f-4d6f-5df1-981b-01dcf1ebb949')
  and not exists (select 1 from public.profiles where id = '3b437a4f-4d6f-5df1-981b-01dcf1ebb949' or username = 'demo_inakamura')
  and lower('demo_inakamura') <> 'jpcoughlin';

-- player demo_jpike
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '2ee31a6c-9fee-5c23-bdb6-c3f74c337183', 'authenticated', 'authenticated',
       'demo_jpike@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '2ee31a6c-9fee-5c23-bdb6-c3f74c337183' or email = 'demo_jpike@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '2ee31a6c-9fee-5c23-bdb6-c3f74c337183', '2ee31a6c-9fee-5c23-bdb6-c3f74c337183', 'email',
       jsonb_build_object('sub', '2ee31a6c-9fee-5c23-bdb6-c3f74c337183', 'email', 'demo_jpike@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '2ee31a6c-9fee-5c23-bdb6-c3f74c337183')
  and not exists (select 1 from auth.identities where user_id = '2ee31a6c-9fee-5c23-bdb6-c3f74c337183' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '2ee31a6c-9fee-5c23-bdb6-c3f74c337183', 'demo_jpike@users.invalid', 'demo_jpike', 'Jordan Pike', 'player',
       (select id from public.teams where name = 'Demo: The Divoteers' or id = '9da33111-90f5-5329-9440-4a3f26e60576' limit 1),
       5, false, true
where exists (select 1 from auth.users where id = '2ee31a6c-9fee-5c23-bdb6-c3f74c337183')
  and not exists (select 1 from public.profiles where id = '2ee31a6c-9fee-5c23-bdb6-c3f74c337183' or username = 'demo_jpike')
  and lower('demo_jpike') <> 'jpcoughlin';

insert into public.teams (id, name, join_code, is_example)
select '2dc20113-233a-5919-84d1-c6e42043b8b3', 'Demo: Cart Path Kids', 'DEMO06', true
where not exists (select 1 from public.teams where id = '2dc20113-233a-5919-84d1-c6e42043b8b3' or name = 'Demo: Cart Path Kids');

-- player demo_qavery
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '00f6c9c4-0945-566a-9c42-c7ba87b8f057', 'authenticated', 'authenticated',
       'demo_qavery@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '00f6c9c4-0945-566a-9c42-c7ba87b8f057' or email = 'demo_qavery@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '00f6c9c4-0945-566a-9c42-c7ba87b8f057', '00f6c9c4-0945-566a-9c42-c7ba87b8f057', 'email',
       jsonb_build_object('sub', '00f6c9c4-0945-566a-9c42-c7ba87b8f057', 'email', 'demo_qavery@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '00f6c9c4-0945-566a-9c42-c7ba87b8f057')
  and not exists (select 1 from auth.identities where user_id = '00f6c9c4-0945-566a-9c42-c7ba87b8f057' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '00f6c9c4-0945-566a-9c42-c7ba87b8f057', 'demo_qavery@users.invalid', 'demo_qavery', 'Quinn Avery', 'player',
       (select id from public.teams where name = 'Demo: Cart Path Kids' or id = '2dc20113-233a-5919-84d1-c6e42043b8b3' limit 1),
       15, false, true
where exists (select 1 from auth.users where id = '00f6c9c4-0945-566a-9c42-c7ba87b8f057')
  and not exists (select 1 from public.profiles where id = '00f6c9c4-0945-566a-9c42-c7ba87b8f057' or username = 'demo_qavery')
  and lower('demo_qavery') <> 'jpcoughlin';

-- player demo_rdalton
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '541967b6-8917-527e-8908-b3f71d2e0d78', 'authenticated', 'authenticated',
       'demo_rdalton@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '541967b6-8917-527e-8908-b3f71d2e0d78' or email = 'demo_rdalton@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '541967b6-8917-527e-8908-b3f71d2e0d78', '541967b6-8917-527e-8908-b3f71d2e0d78', 'email',
       jsonb_build_object('sub', '541967b6-8917-527e-8908-b3f71d2e0d78', 'email', 'demo_rdalton@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '541967b6-8917-527e-8908-b3f71d2e0d78')
  and not exists (select 1 from auth.identities where user_id = '541967b6-8917-527e-8908-b3f71d2e0d78' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '541967b6-8917-527e-8908-b3f71d2e0d78', 'demo_rdalton@users.invalid', 'demo_rdalton', 'Reese Dalton', 'player',
       (select id from public.teams where name = 'Demo: Cart Path Kids' or id = '2dc20113-233a-5919-84d1-c6e42043b8b3' limit 1),
       9, false, true
where exists (select 1 from auth.users where id = '541967b6-8917-527e-8908-b3f71d2e0d78')
  and not exists (select 1 from public.profiles where id = '541967b6-8917-527e-8908-b3f71d2e0d78' or username = 'demo_rdalton')
  and lower('demo_rdalton') <> 'jpcoughlin';

insert into public.teams (id, name, join_code, is_example)
select '4bbb0587-8432-5720-865b-99cc16f0eea0', 'Demo: Birdie Bureau', 'DEMO07', true
where not exists (select 1 from public.teams where id = '4bbb0587-8432-5720-865b-99cc16f0eea0' or name = 'Demo: Birdie Bureau');

-- player demo_sortega
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '3810ff64-51d7-5300-9746-68416179a932', 'authenticated', 'authenticated',
       'demo_sortega@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '3810ff64-51d7-5300-9746-68416179a932' or email = 'demo_sortega@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '3810ff64-51d7-5300-9746-68416179a932', '3810ff64-51d7-5300-9746-68416179a932', 'email',
       jsonb_build_object('sub', '3810ff64-51d7-5300-9746-68416179a932', 'email', 'demo_sortega@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '3810ff64-51d7-5300-9746-68416179a932')
  and not exists (select 1 from auth.identities where user_id = '3810ff64-51d7-5300-9746-68416179a932' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '3810ff64-51d7-5300-9746-68416179a932', 'demo_sortega@users.invalid', 'demo_sortega', 'Sam Ortega', 'player',
       (select id from public.teams where name = 'Demo: Birdie Bureau' or id = '4bbb0587-8432-5720-865b-99cc16f0eea0' limit 1),
       3, false, true
where exists (select 1 from auth.users where id = '3810ff64-51d7-5300-9746-68416179a932')
  and not exists (select 1 from public.profiles where id = '3810ff64-51d7-5300-9746-68416179a932' or username = 'demo_sortega')
  and lower('demo_sortega') <> 'jpcoughlin';

-- player demo_tking
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'a51e7f43-7604-5eaa-9667-8594ce5c9ce0', 'authenticated', 'authenticated',
       'demo_tking@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'a51e7f43-7604-5eaa-9667-8594ce5c9ce0' or email = 'demo_tking@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'a51e7f43-7604-5eaa-9667-8594ce5c9ce0', 'a51e7f43-7604-5eaa-9667-8594ce5c9ce0', 'email',
       jsonb_build_object('sub', 'a51e7f43-7604-5eaa-9667-8594ce5c9ce0', 'email', 'demo_tking@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'a51e7f43-7604-5eaa-9667-8594ce5c9ce0')
  and not exists (select 1 from auth.identities where user_id = 'a51e7f43-7604-5eaa-9667-8594ce5c9ce0' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'a51e7f43-7604-5eaa-9667-8594ce5c9ce0', 'demo_tking@users.invalid', 'demo_tking', 'Tessa King', 'player',
       (select id from public.teams where name = 'Demo: Birdie Bureau' or id = '4bbb0587-8432-5720-865b-99cc16f0eea0' limit 1),
       8, false, true
where exists (select 1 from auth.users where id = 'a51e7f43-7604-5eaa-9667-8594ce5c9ce0')
  and not exists (select 1 from public.profiles where id = 'a51e7f43-7604-5eaa-9667-8594ce5c9ce0' or username = 'demo_tking')
  and lower('demo_tking') <> 'jpcoughlin';

insert into public.teams (id, name, join_code, is_example)
select 'bdbd58fc-b477-57fe-b8b8-0c2cd502d83b', 'Demo: Rough & Ready', 'DEMO08', true
where not exists (select 1 from public.teams where id = 'bdbd58fc-b477-57fe-b8b8-0c2cd502d83b' or name = 'Demo: Rough & Ready');

-- player demo_ushah
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '60571327-0080-5ec7-b21b-64cbe0576401', 'authenticated', 'authenticated',
       'demo_ushah@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '60571327-0080-5ec7-b21b-64cbe0576401' or email = 'demo_ushah@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '60571327-0080-5ec7-b21b-64cbe0576401', '60571327-0080-5ec7-b21b-64cbe0576401', 'email',
       jsonb_build_object('sub', '60571327-0080-5ec7-b21b-64cbe0576401', 'email', 'demo_ushah@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '60571327-0080-5ec7-b21b-64cbe0576401')
  and not exists (select 1 from auth.identities where user_id = '60571327-0080-5ec7-b21b-64cbe0576401' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '60571327-0080-5ec7-b21b-64cbe0576401', 'demo_ushah@users.invalid', 'demo_ushah', 'Uma Shah', 'player',
       (select id from public.teams where name = 'Demo: Rough & Ready' or id = 'bdbd58fc-b477-57fe-b8b8-0c2cd502d83b' limit 1),
       13, false, true
where exists (select 1 from auth.users where id = '60571327-0080-5ec7-b21b-64cbe0576401')
  and not exists (select 1 from public.profiles where id = '60571327-0080-5ec7-b21b-64cbe0576401' or username = 'demo_ushah')
  and lower('demo_ushah') <> 'jpcoughlin';

-- player demo_vnguyen
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'ac1110f2-b41a-5eae-bca8-81d30a4a2143', 'authenticated', 'authenticated',
       'demo_vnguyen@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'ac1110f2-b41a-5eae-bca8-81d30a4a2143' or email = 'demo_vnguyen@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'ac1110f2-b41a-5eae-bca8-81d30a4a2143', 'ac1110f2-b41a-5eae-bca8-81d30a4a2143', 'email',
       jsonb_build_object('sub', 'ac1110f2-b41a-5eae-bca8-81d30a4a2143', 'email', 'demo_vnguyen@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'ac1110f2-b41a-5eae-bca8-81d30a4a2143')
  and not exists (select 1 from auth.identities where user_id = 'ac1110f2-b41a-5eae-bca8-81d30a4a2143' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'ac1110f2-b41a-5eae-bca8-81d30a4a2143', 'demo_vnguyen@users.invalid', 'demo_vnguyen', 'Vic Nguyen', 'player',
       (select id from public.teams where name = 'Demo: Rough & Ready' or id = 'bdbd58fc-b477-57fe-b8b8-0c2cd502d83b' limit 1),
       7, false, true
where exists (select 1 from auth.users where id = 'ac1110f2-b41a-5eae-bca8-81d30a4a2143')
  and not exists (select 1 from public.profiles where id = 'ac1110f2-b41a-5eae-bca8-81d30a4a2143' or username = 'demo_vnguyen')
  and lower('demo_vnguyen') <> 'jpcoughlin';

insert into public.teams (id, name, join_code, is_example)
select '3d4e3ee4-be01-52a8-b77b-a555073e3c7a', 'Demo: Green Jacket Adjacent', 'DEMO09', true
where not exists (select 1 from public.teams where id = '3d4e3ee4-be01-52a8-b77b-a555073e3c7a' or name = 'Demo: Green Jacket Adjacent');

-- player demo_wbailey
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '26ba9dab-cf27-58a9-8748-44e109f11d0c', 'authenticated', 'authenticated',
       'demo_wbailey@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '26ba9dab-cf27-58a9-8748-44e109f11d0c' or email = 'demo_wbailey@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '26ba9dab-cf27-58a9-8748-44e109f11d0c', '26ba9dab-cf27-58a9-8748-44e109f11d0c', 'email',
       jsonb_build_object('sub', '26ba9dab-cf27-58a9-8748-44e109f11d0c', 'email', 'demo_wbailey@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '26ba9dab-cf27-58a9-8748-44e109f11d0c')
  and not exists (select 1 from auth.identities where user_id = '26ba9dab-cf27-58a9-8748-44e109f11d0c' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '26ba9dab-cf27-58a9-8748-44e109f11d0c', 'demo_wbailey@users.invalid', 'demo_wbailey', 'Wren Bailey', 'player',
       (select id from public.teams where name = 'Demo: Green Jacket Adjacent' or id = '3d4e3ee4-be01-52a8-b77b-a555073e3c7a' limit 1),
       11, false, true
where exists (select 1 from auth.users where id = '26ba9dab-cf27-58a9-8748-44e109f11d0c')
  and not exists (select 1 from public.profiles where id = '26ba9dab-cf27-58a9-8748-44e109f11d0c' or username = 'demo_wbailey')
  and lower('demo_wbailey') <> 'jpcoughlin';

-- player demo_xcole
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'd02e6049-de15-5efd-9bd4-86e98752d76b', 'authenticated', 'authenticated',
       'demo_xcole@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'd02e6049-de15-5efd-9bd4-86e98752d76b' or email = 'demo_xcole@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'd02e6049-de15-5efd-9bd4-86e98752d76b', 'd02e6049-de15-5efd-9bd4-86e98752d76b', 'email',
       jsonb_build_object('sub', 'd02e6049-de15-5efd-9bd4-86e98752d76b', 'email', 'demo_xcole@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'd02e6049-de15-5efd-9bd4-86e98752d76b')
  and not exists (select 1 from auth.identities where user_id = 'd02e6049-de15-5efd-9bd4-86e98752d76b' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'd02e6049-de15-5efd-9bd4-86e98752d76b', 'demo_xcole@users.invalid', 'demo_xcole', 'Xander Cole', 'player',
       (select id from public.teams where name = 'Demo: Green Jacket Adjacent' or id = '3d4e3ee4-be01-52a8-b77b-a555073e3c7a' limit 1),
       16, false, true
where exists (select 1 from auth.users where id = 'd02e6049-de15-5efd-9bd4-86e98752d76b')
  and not exists (select 1 from public.profiles where id = 'd02e6049-de15-5efd-9bd4-86e98752d76b' or username = 'demo_xcole')
  and lower('demo_xcole') <> 'jpcoughlin';

insert into public.teams (id, name, join_code, is_example)
select 'fb249527-aa51-5139-9454-ed593fcbb889', 'Demo: Tempo Twins', 'DEMO10', true
where not exists (select 1 from public.teams where id = 'fb249527-aa51-5139-9454-ed593fcbb889' or name = 'Demo: Tempo Twins');

-- player demo_ysingh
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'cf8f8c02-5e95-5990-babf-f05d14dbe155', 'authenticated', 'authenticated',
       'demo_ysingh@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'cf8f8c02-5e95-5990-babf-f05d14dbe155' or email = 'demo_ysingh@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'cf8f8c02-5e95-5990-babf-f05d14dbe155', 'cf8f8c02-5e95-5990-babf-f05d14dbe155', 'email',
       jsonb_build_object('sub', 'cf8f8c02-5e95-5990-babf-f05d14dbe155', 'email', 'demo_ysingh@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'cf8f8c02-5e95-5990-babf-f05d14dbe155')
  and not exists (select 1 from auth.identities where user_id = 'cf8f8c02-5e95-5990-babf-f05d14dbe155' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'cf8f8c02-5e95-5990-babf-f05d14dbe155', 'demo_ysingh@users.invalid', 'demo_ysingh', 'Yara Singh', 'player',
       (select id from public.teams where name = 'Demo: Tempo Twins' or id = 'fb249527-aa51-5139-9454-ed593fcbb889' limit 1),
       5, false, true
where exists (select 1 from auth.users where id = 'cf8f8c02-5e95-5990-babf-f05d14dbe155')
  and not exists (select 1 from public.profiles where id = 'cf8f8c02-5e95-5990-babf-f05d14dbe155' or username = 'demo_ysingh')
  and lower('demo_ysingh') <> 'jpcoughlin';

-- player demo_zbrooks
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'da84f323-40bf-5798-a0c5-933d190a7e57', 'authenticated', 'authenticated',
       'demo_zbrooks@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'da84f323-40bf-5798-a0c5-933d190a7e57' or email = 'demo_zbrooks@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'da84f323-40bf-5798-a0c5-933d190a7e57', 'da84f323-40bf-5798-a0c5-933d190a7e57', 'email',
       jsonb_build_object('sub', 'da84f323-40bf-5798-a0c5-933d190a7e57', 'email', 'demo_zbrooks@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'da84f323-40bf-5798-a0c5-933d190a7e57')
  and not exists (select 1 from auth.identities where user_id = 'da84f323-40bf-5798-a0c5-933d190a7e57' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'da84f323-40bf-5798-a0c5-933d190a7e57', 'demo_zbrooks@users.invalid', 'demo_zbrooks', 'Zane Brooks', 'player',
       (select id from public.teams where name = 'Demo: Tempo Twins' or id = 'fb249527-aa51-5139-9454-ed593fcbb889' limit 1),
       10, false, true
where exists (select 1 from auth.users where id = 'da84f323-40bf-5798-a0c5-933d190a7e57')
  and not exists (select 1 from public.profiles where id = 'da84f323-40bf-5798-a0c5-933d190a7e57' or username = 'demo_zbrooks')
  and lower('demo_zbrooks') <> 'jpcoughlin';

insert into public.teams (id, name, join_code, is_example)
select '68ab2d7a-fc02-55e5-9c87-83797ad8b65d', 'Demo: Range Rats', 'DEMO11', true
where not exists (select 1 from public.teams where id = '68ab2d7a-fc02-55e5-9c87-83797ad8b65d' or name = 'Demo: Range Rats');

-- player demo_mhale
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '00c23e85-2b0e-599d-9297-42354e1b9d9f', 'authenticated', 'authenticated',
       'demo_mhale@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '00c23e85-2b0e-599d-9297-42354e1b9d9f' or email = 'demo_mhale@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '00c23e85-2b0e-599d-9297-42354e1b9d9f', '00c23e85-2b0e-599d-9297-42354e1b9d9f', 'email',
       jsonb_build_object('sub', '00c23e85-2b0e-599d-9297-42354e1b9d9f', 'email', 'demo_mhale@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '00c23e85-2b0e-599d-9297-42354e1b9d9f')
  and not exists (select 1 from auth.identities where user_id = '00c23e85-2b0e-599d-9297-42354e1b9d9f' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '00c23e85-2b0e-599d-9297-42354e1b9d9f', 'demo_mhale@users.invalid', 'demo_mhale', 'Morgan Hale', 'player',
       (select id from public.teams where name = 'Demo: Range Rats' or id = '68ab2d7a-fc02-55e5-9c87-83797ad8b65d' limit 1),
       8, false, true
where exists (select 1 from auth.users where id = '00c23e85-2b0e-599d-9297-42354e1b9d9f')
  and not exists (select 1 from public.profiles where id = '00c23e85-2b0e-599d-9297-42354e1b9d9f' or username = 'demo_mhale')
  and lower('demo_mhale') <> 'jpcoughlin';

-- player demo_npratt
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'e37bdb4d-c2d6-551c-a25e-9f41b8e91b85', 'authenticated', 'authenticated',
       'demo_npratt@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'e37bdb4d-c2d6-551c-a25e-9f41b8e91b85' or email = 'demo_npratt@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'e37bdb4d-c2d6-551c-a25e-9f41b8e91b85', 'e37bdb4d-c2d6-551c-a25e-9f41b8e91b85', 'email',
       jsonb_build_object('sub', 'e37bdb4d-c2d6-551c-a25e-9f41b8e91b85', 'email', 'demo_npratt@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'e37bdb4d-c2d6-551c-a25e-9f41b8e91b85')
  and not exists (select 1 from auth.identities where user_id = 'e37bdb4d-c2d6-551c-a25e-9f41b8e91b85' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'e37bdb4d-c2d6-551c-a25e-9f41b8e91b85', 'demo_npratt@users.invalid', 'demo_npratt', 'Nico Pratt', 'player',
       (select id from public.teams where name = 'Demo: Range Rats' or id = '68ab2d7a-fc02-55e5-9c87-83797ad8b65d' limit 1),
       12, false, true
where exists (select 1 from auth.users where id = 'e37bdb4d-c2d6-551c-a25e-9f41b8e91b85')
  and not exists (select 1 from public.profiles where id = 'e37bdb4d-c2d6-551c-a25e-9f41b8e91b85' or username = 'demo_npratt')
  and lower('demo_npratt') <> 'jpcoughlin';

insert into public.teams (id, name, join_code, is_example)
select '99799748-a82f-5022-a866-b47a51b92876', 'Demo: Lip-Outs', 'DEMO12', true
where not exists (select 1 from public.teams where id = '99799748-a82f-5022-a866-b47a51b92876' or name = 'Demo: Lip-Outs');

-- player demo_pdas
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', '8adbc163-e828-5b82-bb9d-f8dadd4506b7', 'authenticated', 'authenticated',
       'demo_pdas@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = '8adbc163-e828-5b82-bb9d-f8dadd4506b7' or email = 'demo_pdas@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), '8adbc163-e828-5b82-bb9d-f8dadd4506b7', '8adbc163-e828-5b82-bb9d-f8dadd4506b7', 'email',
       jsonb_build_object('sub', '8adbc163-e828-5b82-bb9d-f8dadd4506b7', 'email', 'demo_pdas@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = '8adbc163-e828-5b82-bb9d-f8dadd4506b7')
  and not exists (select 1 from auth.identities where user_id = '8adbc163-e828-5b82-bb9d-f8dadd4506b7' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select '8adbc163-e828-5b82-bb9d-f8dadd4506b7', 'demo_pdas@users.invalid', 'demo_pdas', 'Priya Das', 'player',
       (select id from public.teams where name = 'Demo: Lip-Outs' or id = '99799748-a82f-5022-a866-b47a51b92876' limit 1),
       6, false, true
where exists (select 1 from auth.users where id = '8adbc163-e828-5b82-bb9d-f8dadd4506b7')
  and not exists (select 1 from public.profiles where id = '8adbc163-e828-5b82-bb9d-f8dadd4506b7' or username = 'demo_pdas')
  and lower('demo_pdas') <> 'jpcoughlin';

-- player demo_rfox
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new,
  email_change, phone, phone_change, phone_change_token,
  email_change_token_current, reauthentication_token,
  is_sso_user, is_anonymous, email_change_confirm_status
)
select '00000000-0000-0000-0000-000000000000', 'aea3008f-a692-5c35-aa0b-f18920fc961c', 'authenticated', 'authenticated',
       'demo_rfox@users.invalid', crypt(gen_random_uuid()::text, gen_salt('bf')),
       now(), now(), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '', '', '', '', null, '', '', '', '', false, false, 0
where not exists (select 1 from auth.users where id = 'aea3008f-a692-5c35-aa0b-f18920fc961c' or email = 'demo_rfox@users.invalid')
  and true;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), 'aea3008f-a692-5c35-aa0b-f18920fc961c', 'aea3008f-a692-5c35-aa0b-f18920fc961c', 'email',
       jsonb_build_object('sub', 'aea3008f-a692-5c35-aa0b-f18920fc961c', 'email', 'demo_rfox@users.invalid'), now(), now(), now()
where exists (select 1 from auth.users where id = 'aea3008f-a692-5c35-aa0b-f18920fc961c')
  and not exists (select 1 from auth.identities where user_id = 'aea3008f-a692-5c35-aa0b-f18920fc961c' and provider = 'email');

insert into public.profiles (id, email, username, name, role, team_id, starting_handicap, must_reset, is_example)
select 'aea3008f-a692-5c35-aa0b-f18920fc961c', 'demo_rfox@users.invalid', 'demo_rfox', 'Remy Fox', 'player',
       (select id from public.teams where name = 'Demo: Lip-Outs' or id = '99799748-a82f-5022-a866-b47a51b92876' limit 1),
       9, false, true
where exists (select 1 from auth.users where id = 'aea3008f-a692-5c35-aa0b-f18920fc961c')
  and not exists (select 1 from public.profiles where id = 'aea3008f-a692-5c35-aa0b-f18920fc961c' or username = 'demo_rfox')
  and lower('demo_rfox') <> 'jpcoughlin';

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', t.id, '{"players": [{"id": "a41f357d-09b1-5264-a735-e2874a2c351a", "name": "Alex Rivera", "holes": [5, 5, 4, 4, 5, 4, 5, 5, 5]}, {"id": "ecebcf06-87fd-51bf-9c75-0b08c19a75fd", "name": "Blair Chen", "holes": [4, 5, 6, 6, 5, 4, 6, 4, 5]}]}'::jsonb, 'a41f357d-09b1-5264-a735-e2874a2c351a', now()
from public.teams t
where (t.id = '8a26788d-2970-5e8c-ae93-c34160ea258d' or t.name = 'Demo: Fairway Friends') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff')
  and not exists (select 1 from public.scores s where s.week_id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'e3332827-4e47-5660-9119-e5d3357f5366', t.id, '{"players": [{"id": "a41f357d-09b1-5264-a735-e2874a2c351a", "name": "Alex Rivera", "holes": [3, 5, 5, 5, 4, 4, 8, 4, 5]}, {"id": "ecebcf06-87fd-51bf-9c75-0b08c19a75fd", "name": "Blair Chen", "holes": [4, 5, 3, 5, 7, 5, 6, 6, 6]}]}'::jsonb, 'a41f357d-09b1-5264-a735-e2874a2c351a', now()
from public.teams t
where (t.id = '8a26788d-2970-5e8c-ae93-c34160ea258d' or t.name = 'Demo: Fairway Friends') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'e3332827-4e47-5660-9119-e5d3357f5366')
  and not exists (select 1 from public.scores s where s.week_id = 'e3332827-4e47-5660-9119-e5d3357f5366' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "a41f357d-09b1-5264-a735-e2874a2c351a", "name": "Alex Rivera", "holes": [5, 4, 2, 3, 5, 6, 7, 4, 6]}, {"id": "ecebcf06-87fd-51bf-9c75-0b08c19a75fd", "name": "Blair Chen", "holes": [6, 5, 3, 6, 5, 7, 6, 4, 7]}]}'::jsonb, 'a41f357d-09b1-5264-a735-e2874a2c351a', now()
from public.teams t
where (t.id = '8a26788d-2970-5e8c-ae93-c34160ea258d' or t.name = 'Demo: Fairway Friends') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', t.id, '{"players": [{"id": "a41f357d-09b1-5264-a735-e2874a2c351a", "name": "Alex Rivera", "holes": [6, 6, 6, 7, 3, 3, 4, 3, 7]}, {"id": "ecebcf06-87fd-51bf-9c75-0b08c19a75fd", "name": "Blair Chen", "holes": [8, 7, 4, 4, 3, 3, 6, 4, 8]}]}'::jsonb, 'a41f357d-09b1-5264-a735-e2874a2c351a', now()
from public.teams t
where (t.id = '8a26788d-2970-5e8c-ae93-c34160ea258d' or t.name = 'Demo: Fairway Friends') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d')
  and not exists (select 1 from public.scores s where s.week_id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', t.id, '{"players": [{"id": "2c6fc91e-9f96-516f-8505-5da5c721fe60", "name": "Casey Brooks", "holes": [4, 5, 5, 4, 5, 4, 4, 4, 5]}, {"id": "f4cddcab-fc27-5081-bd95-47d360a0b7ee", "name": "Drew Patel", "holes": [5, 6, 5, 3, 5, 4, 6, 5, 6]}]}'::jsonb, '2c6fc91e-9f96-516f-8505-5da5c721fe60', now()
from public.teams t
where (t.id = '9701efe4-34f0-51cb-b418-f4ceb60e8f17' or t.name = 'Demo: Pin Seekers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff')
  and not exists (select 1 from public.scores s where s.week_id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'e3332827-4e47-5660-9119-e5d3357f5366', t.id, '{"players": [{"id": "2c6fc91e-9f96-516f-8505-5da5c721fe60", "name": "Casey Brooks", "holes": [3, 3, 2, 4, 6, 3, 6, 7, 4]}, {"id": "f4cddcab-fc27-5081-bd95-47d360a0b7ee", "name": "Drew Patel", "holes": [6, 6, 6, 4, 5, 4, 6, 4, 4]}]}'::jsonb, '2c6fc91e-9f96-516f-8505-5da5c721fe60', now()
from public.teams t
where (t.id = '9701efe4-34f0-51cb-b418-f4ceb60e8f17' or t.name = 'Demo: Pin Seekers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'e3332827-4e47-5660-9119-e5d3357f5366')
  and not exists (select 1 from public.scores s where s.week_id = 'e3332827-4e47-5660-9119-e5d3357f5366' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "2c6fc91e-9f96-516f-8505-5da5c721fe60", "name": "Casey Brooks", "holes": [6, 7, 3, 3, 4, 4, 4, 3, 4]}, {"id": "f4cddcab-fc27-5081-bd95-47d360a0b7ee", "name": "Drew Patel", "holes": [7, 5, 4, 5, 6, 3, 5, 3, 6]}]}'::jsonb, '2c6fc91e-9f96-516f-8505-5da5c721fe60', now()
from public.teams t
where (t.id = '9701efe4-34f0-51cb-b418-f4ceb60e8f17' or t.name = 'Demo: Pin Seekers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', t.id, '{"players": [{"id": "2c6fc91e-9f96-516f-8505-5da5c721fe60", "name": "Casey Brooks", "holes": [4, 4, 4, 4, 5, 3, 4, 5, 7]}, {"id": "f4cddcab-fc27-5081-bd95-47d360a0b7ee", "name": "Drew Patel", "holes": [8, 4, 5, 5, 4, 3, 5, 3, 7]}]}'::jsonb, '2c6fc91e-9f96-516f-8505-5da5c721fe60', now()
from public.teams t
where (t.id = '9701efe4-34f0-51cb-b418-f4ceb60e8f17' or t.name = 'Demo: Pin Seekers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d')
  and not exists (select 1 from public.scores s where s.week_id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', t.id, '{"players": [{"id": "c1c4f465-4f24-5709-91f9-56ede41b6de9", "name": "Emery Walsh", "holes": [5, 5, 7, 6, 8, 6, 5, 3, 6]}, {"id": "602edb0a-7ed3-5885-a8fe-839a6b89fe80", "name": "Fin Jones", "holes": [6, 5, 4, 4, 5, 5, 7, 4, 4]}]}'::jsonb, 'c1c4f465-4f24-5709-91f9-56ede41b6de9', now()
from public.teams t
where (t.id = 'b5dc703b-d4cd-5091-bf8a-d23266395233' or t.name = 'Demo: Mulligan & Co.') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff')
  and not exists (select 1 from public.scores s where s.week_id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'e3332827-4e47-5660-9119-e5d3357f5366', t.id, '{"players": [{"id": "c1c4f465-4f24-5709-91f9-56ede41b6de9", "name": "Emery Walsh", "holes": [6, 7, 4, 7, 4, 6, 5, 4, 6]}, {"id": "602edb0a-7ed3-5885-a8fe-839a6b89fe80", "name": "Fin Jones", "holes": [5, 5, 4, 4, 4, 6, 8, 4, 4]}]}'::jsonb, 'c1c4f465-4f24-5709-91f9-56ede41b6de9', now()
from public.teams t
where (t.id = 'b5dc703b-d4cd-5091-bf8a-d23266395233' or t.name = 'Demo: Mulligan & Co.') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'e3332827-4e47-5660-9119-e5d3357f5366')
  and not exists (select 1 from public.scores s where s.week_id = 'e3332827-4e47-5660-9119-e5d3357f5366' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "c1c4f465-4f24-5709-91f9-56ede41b6de9", "name": "Emery Walsh", "holes": [7, 8, 3, 7, 6, 5, 6, 3, 7]}, {"id": "602edb0a-7ed3-5885-a8fe-839a6b89fe80", "name": "Fin Jones", "holes": [5, 5, 5, 6, 7, 4, 5, 3, 4]}]}'::jsonb, 'c1c4f465-4f24-5709-91f9-56ede41b6de9', now()
from public.teams t
where (t.id = 'b5dc703b-d4cd-5091-bf8a-d23266395233' or t.name = 'Demo: Mulligan & Co.') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', t.id, '{"players": [{"id": "3765a601-4581-5cc2-825d-ced24b6faf1c", "name": "Gia Morales", "holes": [4, 6, 5, 5, 6, 4, 4, 3, 4]}, {"id": "bd871ad8-4e0d-59f7-9905-ced201a5dabf", "name": "Hank Liu", "holes": [7, 3, 7, 4, 5, 7, 4, 6, 5]}]}'::jsonb, '3765a601-4581-5cc2-825d-ced24b6faf1c', now()
from public.teams t
where (t.id = '2642c12e-8a60-5015-998f-8b2019512a07' or t.name = 'Demo: Sandbaggers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff')
  and not exists (select 1 from public.scores s where s.week_id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'e3332827-4e47-5660-9119-e5d3357f5366', t.id, '{"players": [{"id": "3765a601-4581-5cc2-825d-ced24b6faf1c", "name": "Gia Morales", "holes": [5, 4, 3, 6, 4, 4, 4, 3, 6]}, {"id": "bd871ad8-4e0d-59f7-9905-ced201a5dabf", "name": "Hank Liu", "holes": [3, 7, 6, 6, 5, 5, 8, 4, 4]}]}'::jsonb, '3765a601-4581-5cc2-825d-ced24b6faf1c', now()
from public.teams t
where (t.id = '2642c12e-8a60-5015-998f-8b2019512a07' or t.name = 'Demo: Sandbaggers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'e3332827-4e47-5660-9119-e5d3357f5366')
  and not exists (select 1 from public.scores s where s.week_id = 'e3332827-4e47-5660-9119-e5d3357f5366' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "3765a601-4581-5cc2-825d-ced24b6faf1c", "name": "Gia Morales", "holes": [5, 5, 3, 5, 5, 5, 5, 4, 6]}, {"id": "bd871ad8-4e0d-59f7-9905-ced201a5dabf", "name": "Hank Liu", "holes": [6, 6, 3, 5, 4, 6, 6, 5, 6]}]}'::jsonb, '3765a601-4581-5cc2-825d-ced24b6faf1c', now()
from public.teams t
where (t.id = '2642c12e-8a60-5015-998f-8b2019512a07' or t.name = 'Demo: Sandbaggers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', t.id, '{"players": [{"id": "3765a601-4581-5cc2-825d-ced24b6faf1c", "name": "Gia Morales", "holes": [6, 5, 5, 4, 6, 4, 4, 3, 5]}, {"id": "bd871ad8-4e0d-59f7-9905-ced201a5dabf", "name": "Hank Liu", "holes": [6, 4, 6, 6, 5, 4, 6, 5, 6]}]}'::jsonb, '3765a601-4581-5cc2-825d-ced24b6faf1c', now()
from public.teams t
where (t.id = '2642c12e-8a60-5015-998f-8b2019512a07' or t.name = 'Demo: Sandbaggers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d')
  and not exists (select 1 from public.scores s where s.week_id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', t.id, '{"players": [{"id": "3b437a4f-4d6f-5df1-981b-01dcf1ebb949", "name": "Ivy Nakamura", "holes": [7, 5, 7, 5, 5, 4, 5, 3, 6]}, {"id": "2ee31a6c-9fee-5c23-bdb6-c3f74c337183", "name": "Jordan Pike", "holes": [6, 4, 4, 4, 5, 3, 4, 3, 6]}]}'::jsonb, '3b437a4f-4d6f-5df1-981b-01dcf1ebb949', now()
from public.teams t
where (t.id = '9da33111-90f5-5329-9440-4a3f26e60576' or t.name = 'Demo: The Divoteers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff')
  and not exists (select 1 from public.scores s where s.week_id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'e3332827-4e47-5660-9119-e5d3357f5366', t.id, '{"players": [{"id": "3b437a4f-4d6f-5df1-981b-01dcf1ebb949", "name": "Ivy Nakamura", "holes": [5, 6, 3, 5, 5, 4, 5, 4, 7]}, {"id": "2ee31a6c-9fee-5c23-bdb6-c3f74c337183", "name": "Jordan Pike", "holes": [6, 4, 4, 6, 5, 2, 4, 5, 5]}]}'::jsonb, '3b437a4f-4d6f-5df1-981b-01dcf1ebb949', now()
from public.teams t
where (t.id = '9da33111-90f5-5329-9440-4a3f26e60576' or t.name = 'Demo: The Divoteers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'e3332827-4e47-5660-9119-e5d3357f5366')
  and not exists (select 1 from public.scores s where s.week_id = 'e3332827-4e47-5660-9119-e5d3357f5366' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "3b437a4f-4d6f-5df1-981b-01dcf1ebb949", "name": "Ivy Nakamura", "holes": [3, 6, 2, 6, 4, 5, 6, 6, 7]}, {"id": "2ee31a6c-9fee-5c23-bdb6-c3f74c337183", "name": "Jordan Pike", "holes": [4, 8, 3, 5, 4, 4, 5, 3, 3]}]}'::jsonb, '3b437a4f-4d6f-5df1-981b-01dcf1ebb949', now()
from public.teams t
where (t.id = '9da33111-90f5-5329-9440-4a3f26e60576' or t.name = 'Demo: The Divoteers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', t.id, '{"players": [{"id": "3b437a4f-4d6f-5df1-981b-01dcf1ebb949", "name": "Ivy Nakamura", "holes": [7, 4, 4, 7, 4, 3, 4, 5, 7]}, {"id": "2ee31a6c-9fee-5c23-bdb6-c3f74c337183", "name": "Jordan Pike", "holes": [4, 6, 4, 7, 5, 3, 4, 3, 6]}]}'::jsonb, '3b437a4f-4d6f-5df1-981b-01dcf1ebb949', now()
from public.teams t
where (t.id = '9da33111-90f5-5329-9440-4a3f26e60576' or t.name = 'Demo: The Divoteers') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d')
  and not exists (select 1 from public.scores s where s.week_id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'e3332827-4e47-5660-9119-e5d3357f5366', t.id, '{"players": [{"id": "00f6c9c4-0945-566a-9c42-c7ba87b8f057", "name": "Quinn Avery", "holes": [5, 5, 3, 7, 5, 5, 7, 7, 6]}, {"id": "541967b6-8917-527e-8908-b3f71d2e0d78", "name": "Reese Dalton", "holes": [5, 5, 3, 5, 4, 5, 7, 6, 4]}]}'::jsonb, '00f6c9c4-0945-566a-9c42-c7ba87b8f057', now()
from public.teams t
where (t.id = '2dc20113-233a-5919-84d1-c6e42043b8b3' or t.name = 'Demo: Cart Path Kids') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'e3332827-4e47-5660-9119-e5d3357f5366')
  and not exists (select 1 from public.scores s where s.week_id = 'e3332827-4e47-5660-9119-e5d3357f5366' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "00f6c9c4-0945-566a-9c42-c7ba87b8f057", "name": "Quinn Avery", "holes": [7, 8, 5, 5, 7, 4, 5, 5, 4]}, {"id": "541967b6-8917-527e-8908-b3f71d2e0d78", "name": "Reese Dalton", "holes": [6, 6, 3, 5, 7, 5, 5, 3, 4]}]}'::jsonb, '00f6c9c4-0945-566a-9c42-c7ba87b8f057', now()
from public.teams t
where (t.id = '2dc20113-233a-5919-84d1-c6e42043b8b3' or t.name = 'Demo: Cart Path Kids') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', t.id, '{"players": [{"id": "00f6c9c4-0945-566a-9c42-c7ba87b8f057", "name": "Quinn Avery", "holes": [7, 7, 6, 6, 5, 3, 4, 4, 7]}, {"id": "541967b6-8917-527e-8908-b3f71d2e0d78", "name": "Reese Dalton", "holes": [6, 6, 4, 5, 4, 5, 5, 4, 6]}]}'::jsonb, '00f6c9c4-0945-566a-9c42-c7ba87b8f057', now()
from public.teams t
where (t.id = '2dc20113-233a-5919-84d1-c6e42043b8b3' or t.name = 'Demo: Cart Path Kids') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d')
  and not exists (select 1 from public.scores s where s.week_id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', t.id, '{"players": [{"id": "3810ff64-51d7-5300-9746-68416179a932", "name": "Sam Ortega", "holes": [4, 6, 3, 5, 5, 4, 5, 3, 4]}, {"id": "a51e7f43-7604-5eaa-9667-8594ce5c9ce0", "name": "Tessa King", "holes": [5, 6, 7, 5, 5, 3, 5, 4, 5]}]}'::jsonb, '3810ff64-51d7-5300-9746-68416179a932', now()
from public.teams t
where (t.id = '4bbb0587-8432-5720-865b-99cc16f0eea0' or t.name = 'Demo: Birdie Bureau') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff')
  and not exists (select 1 from public.scores s where s.week_id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'e3332827-4e47-5660-9119-e5d3357f5366', t.id, '{"players": [{"id": "3810ff64-51d7-5300-9746-68416179a932", "name": "Sam Ortega", "holes": [4, 3, 3, 4, 4, 4, 5, 6, 5]}, {"id": "a51e7f43-7604-5eaa-9667-8594ce5c9ce0", "name": "Tessa King", "holes": [6, 6, 6, 6, 4, 3, 5, 5, 3]}]}'::jsonb, '3810ff64-51d7-5300-9746-68416179a932', now()
from public.teams t
where (t.id = '4bbb0587-8432-5720-865b-99cc16f0eea0' or t.name = 'Demo: Birdie Bureau') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'e3332827-4e47-5660-9119-e5d3357f5366')
  and not exists (select 1 from public.scores s where s.week_id = 'e3332827-4e47-5660-9119-e5d3357f5366' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "3810ff64-51d7-5300-9746-68416179a932", "name": "Sam Ortega", "holes": [4, 6, 3, 4, 6, 4, 4, 2, 5]}, {"id": "a51e7f43-7604-5eaa-9667-8594ce5c9ce0", "name": "Tessa King", "holes": [7, 7, 3, 6, 5, 4, 6, 3, 5]}]}'::jsonb, '3810ff64-51d7-5300-9746-68416179a932', now()
from public.teams t
where (t.id = '4bbb0587-8432-5720-865b-99cc16f0eea0' or t.name = 'Demo: Birdie Bureau') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', t.id, '{"players": [{"id": "3810ff64-51d7-5300-9746-68416179a932", "name": "Sam Ortega", "holes": [5, 4, 4, 4, 6, 3, 5, 5, 5]}, {"id": "a51e7f43-7604-5eaa-9667-8594ce5c9ce0", "name": "Tessa King", "holes": [6, 7, 4, 5, 4, 3, 6, 3, 7]}]}'::jsonb, '3810ff64-51d7-5300-9746-68416179a932', now()
from public.teams t
where (t.id = '4bbb0587-8432-5720-865b-99cc16f0eea0' or t.name = 'Demo: Birdie Bureau') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d')
  and not exists (select 1 from public.scores s where s.week_id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', t.id, '{"players": [{"id": "60571327-0080-5ec7-b21b-64cbe0576401", "name": "Uma Shah", "holes": [7, 4, 5, 7, 7, 6, 6, 4, 5]}, {"id": "ac1110f2-b41a-5eae-bca8-81d30a4a2143", "name": "Vic Nguyen", "holes": [6, 4, 4, 4, 5, 6, 5, 5, 4]}]}'::jsonb, '60571327-0080-5ec7-b21b-64cbe0576401', now()
from public.teams t
where (t.id = 'bdbd58fc-b477-57fe-b8b8-0c2cd502d83b' or t.name = 'Demo: Rough & Ready') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff')
  and not exists (select 1 from public.scores s where s.week_id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'e3332827-4e47-5660-9119-e5d3357f5366', t.id, '{"players": [{"id": "60571327-0080-5ec7-b21b-64cbe0576401", "name": "Uma Shah", "holes": [6, 4, 5, 5, 7, 4, 5, 4, 7]}, {"id": "ac1110f2-b41a-5eae-bca8-81d30a4a2143", "name": "Vic Nguyen", "holes": [5, 6, 5, 3, 4, 3, 5, 7, 4]}]}'::jsonb, '60571327-0080-5ec7-b21b-64cbe0576401', now()
from public.teams t
where (t.id = 'bdbd58fc-b477-57fe-b8b8-0c2cd502d83b' or t.name = 'Demo: Rough & Ready') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'e3332827-4e47-5660-9119-e5d3357f5366')
  and not exists (select 1 from public.scores s where s.week_id = 'e3332827-4e47-5660-9119-e5d3357f5366' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "60571327-0080-5ec7-b21b-64cbe0576401", "name": "Uma Shah", "holes": [7, 7, 4, 6, 5, 5, 8, 3, 5]}, {"id": "ac1110f2-b41a-5eae-bca8-81d30a4a2143", "name": "Vic Nguyen", "holes": [6, 5, 6, 4, 6, 4, 7, 3, 4]}]}'::jsonb, '60571327-0080-5ec7-b21b-64cbe0576401', now()
from public.teams t
where (t.id = 'bdbd58fc-b477-57fe-b8b8-0c2cd502d83b' or t.name = 'Demo: Rough & Ready') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', t.id, '{"players": [{"id": "60571327-0080-5ec7-b21b-64cbe0576401", "name": "Uma Shah", "holes": [7, 7, 5, 4, 4, 6, 7, 5, 5]}, {"id": "ac1110f2-b41a-5eae-bca8-81d30a4a2143", "name": "Vic Nguyen", "holes": [7, 4, 5, 6, 5, 3, 4, 4, 5]}]}'::jsonb, '60571327-0080-5ec7-b21b-64cbe0576401', now()
from public.teams t
where (t.id = 'bdbd58fc-b477-57fe-b8b8-0c2cd502d83b' or t.name = 'Demo: Rough & Ready') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d')
  and not exists (select 1 from public.scores s where s.week_id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', t.id, '{"players": [{"id": "26ba9dab-cf27-58a9-8748-44e109f11d0c", "name": "Wren Bailey", "holes": [7, 4, 6, 4, 8, 6, 5, 2, 4]}, {"id": "d02e6049-de15-5efd-9bd4-86e98752d76b", "name": "Xander Cole", "holes": [6, 6, 7, 4, 8, 7, 5, 5, 5]}]}'::jsonb, '26ba9dab-cf27-58a9-8748-44e109f11d0c', now()
from public.teams t
where (t.id = '3d4e3ee4-be01-52a8-b77b-a555073e3c7a' or t.name = 'Demo: Green Jacket Adjacent') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff')
  and not exists (select 1 from public.scores s where s.week_id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "26ba9dab-cf27-58a9-8748-44e109f11d0c", "name": "Wren Bailey", "holes": [4, 8, 3, 4, 4, 4, 5, 6, 7]}, {"id": "d02e6049-de15-5efd-9bd4-86e98752d76b", "name": "Xander Cole", "holes": [6, 8, 6, 6, 7, 4, 5, 3, 7]}]}'::jsonb, '26ba9dab-cf27-58a9-8748-44e109f11d0c', now()
from public.teams t
where (t.id = '3d4e3ee4-be01-52a8-b77b-a555073e3c7a' or t.name = 'Demo: Green Jacket Adjacent') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', t.id, '{"players": [{"id": "26ba9dab-cf27-58a9-8748-44e109f11d0c", "name": "Wren Bailey", "holes": [8, 7, 4, 5, 7, 4, 4, 5, 5]}, {"id": "d02e6049-de15-5efd-9bd4-86e98752d76b", "name": "Xander Cole", "holes": [6, 6, 6, 7, 5, 6, 5, 6, 6]}]}'::jsonb, '26ba9dab-cf27-58a9-8748-44e109f11d0c', now()
from public.teams t
where (t.id = '3d4e3ee4-be01-52a8-b77b-a555073e3c7a' or t.name = 'Demo: Green Jacket Adjacent') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d')
  and not exists (select 1 from public.scores s where s.week_id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', t.id, '{"players": [{"id": "cf8f8c02-5e95-5990-babf-f05d14dbe155", "name": "Yara Singh", "holes": [3, 3, 6, 6, 5, 6, 4, 6, 4]}, {"id": "da84f323-40bf-5798-a0c5-933d190a7e57", "name": "Zane Brooks", "holes": [6, 7, 4, 7, 6, 5, 5, 3, 4]}]}'::jsonb, 'cf8f8c02-5e95-5990-babf-f05d14dbe155', now()
from public.teams t
where (t.id = 'fb249527-aa51-5139-9454-ed593fcbb889' or t.name = 'Demo: Tempo Twins') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff')
  and not exists (select 1 from public.scores s where s.week_id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'e3332827-4e47-5660-9119-e5d3357f5366', t.id, '{"players": [{"id": "cf8f8c02-5e95-5990-babf-f05d14dbe155", "name": "Yara Singh", "holes": [4, 7, 3, 4, 5, 3, 6, 3, 5]}, {"id": "da84f323-40bf-5798-a0c5-933d190a7e57", "name": "Zane Brooks", "holes": [6, 5, 5, 4, 5, 3, 6, 4, 6]}]}'::jsonb, 'cf8f8c02-5e95-5990-babf-f05d14dbe155', now()
from public.teams t
where (t.id = 'fb249527-aa51-5139-9454-ed593fcbb889' or t.name = 'Demo: Tempo Twins') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'e3332827-4e47-5660-9119-e5d3357f5366')
  and not exists (select 1 from public.scores s where s.week_id = 'e3332827-4e47-5660-9119-e5d3357f5366' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "cf8f8c02-5e95-5990-babf-f05d14dbe155", "name": "Yara Singh", "holes": [4, 7, 3, 4, 4, 4, 5, 3, 6]}, {"id": "da84f323-40bf-5798-a0c5-933d190a7e57", "name": "Zane Brooks", "holes": [4, 6, 4, 5, 5, 4, 8, 5, 7]}]}'::jsonb, 'cf8f8c02-5e95-5990-babf-f05d14dbe155', now()
from public.teams t
where (t.id = 'fb249527-aa51-5139-9454-ed593fcbb889' or t.name = 'Demo: Tempo Twins') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', t.id, '{"players": [{"id": "cf8f8c02-5e95-5990-babf-f05d14dbe155", "name": "Yara Singh", "holes": [5, 4, 3, 5, 4, 3, 6, 4, 8]}, {"id": "da84f323-40bf-5798-a0c5-933d190a7e57", "name": "Zane Brooks", "holes": [7, 7, 6, 5, 6, 3, 4, 4, 5]}]}'::jsonb, 'cf8f8c02-5e95-5990-babf-f05d14dbe155', now()
from public.teams t
where (t.id = 'fb249527-aa51-5139-9454-ed593fcbb889' or t.name = 'Demo: Tempo Twins') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d')
  and not exists (select 1 from public.scores s where s.week_id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', t.id, '{"players": [{"id": "00c23e85-2b0e-599d-9297-42354e1b9d9f", "name": "Morgan Hale", "holes": [4, 6, 5, 4, 7, 4, 4, 5, 4]}, {"id": "e37bdb4d-c2d6-551c-a25e-9f41b8e91b85", "name": "Nico Pratt", "holes": [7, 6, 4, 4, 8, 5, 6, 4, 5]}]}'::jsonb, '00c23e85-2b0e-599d-9297-42354e1b9d9f', now()
from public.teams t
where (t.id = '68ab2d7a-fc02-55e5-9c87-83797ad8b65d' or t.name = 'Demo: Range Rats') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff')
  and not exists (select 1 from public.scores s where s.week_id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'e3332827-4e47-5660-9119-e5d3357f5366', t.id, '{"players": [{"id": "00c23e85-2b0e-599d-9297-42354e1b9d9f", "name": "Morgan Hale", "holes": [6, 4, 3, 4, 4, 6, 5, 4, 5]}, {"id": "e37bdb4d-c2d6-551c-a25e-9f41b8e91b85", "name": "Nico Pratt", "holes": [6, 6, 3, 7, 4, 3, 5, 7, 5]}]}'::jsonb, '00c23e85-2b0e-599d-9297-42354e1b9d9f', now()
from public.teams t
where (t.id = '68ab2d7a-fc02-55e5-9c87-83797ad8b65d' or t.name = 'Demo: Range Rats') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'e3332827-4e47-5660-9119-e5d3357f5366')
  and not exists (select 1 from public.scores s where s.week_id = 'e3332827-4e47-5660-9119-e5d3357f5366' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "00c23e85-2b0e-599d-9297-42354e1b9d9f", "name": "Morgan Hale", "holes": [4, 5, 3, 7, 4, 5, 5, 5, 6]}, {"id": "e37bdb4d-c2d6-551c-a25e-9f41b8e91b85", "name": "Nico Pratt", "holes": [7, 6, 4, 5, 4, 4, 8, 3, 6]}]}'::jsonb, '00c23e85-2b0e-599d-9297-42354e1b9d9f', now()
from public.teams t
where (t.id = '68ab2d7a-fc02-55e5-9c87-83797ad8b65d' or t.name = 'Demo: Range Rats') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', t.id, '{"players": [{"id": "00c23e85-2b0e-599d-9297-42354e1b9d9f", "name": "Morgan Hale", "holes": [6, 6, 5, 5, 6, 4, 4, 5, 4]}, {"id": "e37bdb4d-c2d6-551c-a25e-9f41b8e91b85", "name": "Nico Pratt", "holes": [6, 4, 7, 6, 7, 3, 4, 4, 5]}]}'::jsonb, '00c23e85-2b0e-599d-9297-42354e1b9d9f', now()
from public.teams t
where (t.id = '68ab2d7a-fc02-55e5-9c87-83797ad8b65d' or t.name = 'Demo: Range Rats') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d')
  and not exists (select 1 from public.scores s where s.week_id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'f3615595-2fe7-5a55-a99f-19e41027b0ff', t.id, '{"players": [{"id": "8adbc163-e828-5b82-bb9d-f8dadd4506b7", "name": "Priya Das", "holes": [5, 4, 4, 5, 8, 6, 4, 3, 4]}, {"id": "aea3008f-a692-5c35-aa0b-f18920fc961c", "name": "Remy Fox", "holes": [6, 4, 5, 4, 6, 4, 4, 6, 5]}]}'::jsonb, '8adbc163-e828-5b82-bb9d-f8dadd4506b7', now()
from public.teams t
where (t.id = '99799748-a82f-5022-a866-b47a51b92876' or t.name = 'Demo: Lip-Outs') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff')
  and not exists (select 1 from public.scores s where s.week_id = 'f3615595-2fe7-5a55-a99f-19e41027b0ff' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'e3332827-4e47-5660-9119-e5d3357f5366', t.id, '{"players": [{"id": "8adbc163-e828-5b82-bb9d-f8dadd4506b7", "name": "Priya Das", "holes": [5, 4, 4, 6, 7, 3, 5, 4, 4]}, {"id": "aea3008f-a692-5c35-aa0b-f18920fc961c", "name": "Remy Fox", "holes": [4, 4, 3, 5, 4, 4, 6, 6, 7]}]}'::jsonb, '8adbc163-e828-5b82-bb9d-f8dadd4506b7', now()
from public.teams t
where (t.id = '99799748-a82f-5022-a866-b47a51b92876' or t.name = 'Demo: Lip-Outs') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'e3332827-4e47-5660-9119-e5d3357f5366')
  and not exists (select 1 from public.scores s where s.week_id = 'e3332827-4e47-5660-9119-e5d3357f5366' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select '60cc1a76-f229-5fbf-b60f-2164a343fcf2', t.id, '{"players": [{"id": "8adbc163-e828-5b82-bb9d-f8dadd4506b7", "name": "Priya Das", "holes": [3, 5, 4, 5, 5, 7, 6, 4, 4]}, {"id": "aea3008f-a692-5c35-aa0b-f18920fc961c", "name": "Remy Fox", "holes": [5, 7, 5, 6, 4, 4, 5, 5, 6]}]}'::jsonb, '8adbc163-e828-5b82-bb9d-f8dadd4506b7', now()
from public.teams t
where (t.id = '99799748-a82f-5022-a866-b47a51b92876' or t.name = 'Demo: Lip-Outs') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2')
  and not exists (select 1 from public.scores s where s.week_id = '60cc1a76-f229-5fbf-b60f-2164a343fcf2' and s.team_id = t.id);

insert into public.scores (week_id, team_id, payload, submitted_by, updated_at)
select 'ddd582b8-237c-5653-a6fa-9f7b1244165d', t.id, '{"players": [{"id": "8adbc163-e828-5b82-bb9d-f8dadd4506b7", "name": "Priya Das", "holes": [5, 3, 6, 6, 7, 3, 3, 5, 5]}, {"id": "aea3008f-a692-5c35-aa0b-f18920fc961c", "name": "Remy Fox", "holes": [7, 6, 4, 4, 4, 4, 4, 5, 5]}]}'::jsonb, '8adbc163-e828-5b82-bb9d-f8dadd4506b7', now()
from public.teams t
where (t.id = '99799748-a82f-5022-a866-b47a51b92876' or t.name = 'Demo: Lip-Outs') and t.is_example = true
  and exists (select 1 from public.weeks w where w.id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d')
  and not exists (select 1 from public.scores s where s.week_id = 'ddd582b8-237c-5653-a6fa-9f7b1244165d' and s.team_id = t.id);


-- Attach auto-created demo profiles to teams and flag them as demo.
-- Never updates jpcoughlin or any non-demo username.
update public.profiles
   set name = 'Alex Rivera',
       team_id = '8a26788d-2970-5e8c-ae93-c34160ea258d',
       starting_handicap = 7,
       role = 'player',
       is_example = true
 where id = 'a41f357d-09b1-5264-a735-e2874a2c351a'
   and username = 'demo_arivera'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Blair Chen',
       team_id = '8a26788d-2970-5e8c-ae93-c34160ea258d',
       starting_handicap = 11,
       role = 'player',
       is_example = true
 where id = 'ecebcf06-87fd-51bf-9c75-0b08c19a75fd'
   and username = 'demo_bchen'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Casey Brooks',
       team_id = '9701efe4-34f0-51cb-b418-f4ceb60e8f17',
       starting_handicap = 4,
       role = 'player',
       is_example = true
 where id = '2c6fc91e-9f96-516f-8505-5da5c721fe60'
   and username = 'demo_cbrooks'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Drew Patel',
       team_id = '9701efe4-34f0-51cb-b418-f4ceb60e8f17',
       starting_handicap = 9,
       role = 'player',
       is_example = true
 where id = 'f4cddcab-fc27-5081-bd95-47d360a0b7ee'
   and username = 'demo_dpatel'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Emery Walsh',
       team_id = 'b5dc703b-d4cd-5091-bf8a-d23266395233',
       starting_handicap = 14,
       role = 'player',
       is_example = true
 where id = 'c1c4f465-4f24-5709-91f9-56ede41b6de9'
   and username = 'demo_ewalsh'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Fin Jones',
       team_id = 'b5dc703b-d4cd-5091-bf8a-d23266395233',
       starting_handicap = 8,
       role = 'player',
       is_example = true
 where id = '602edb0a-7ed3-5885-a8fe-839a6b89fe80'
   and username = 'demo_fjones'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Gia Morales',
       team_id = '2642c12e-8a60-5015-998f-8b2019512a07',
       starting_handicap = 6,
       role = 'player',
       is_example = true
 where id = '3765a601-4581-5cc2-825d-ced24b6faf1c'
   and username = 'demo_gmorales'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Hank Liu',
       team_id = '2642c12e-8a60-5015-998f-8b2019512a07',
       starting_handicap = 12,
       role = 'player',
       is_example = true
 where id = 'bd871ad8-4e0d-59f7-9905-ced201a5dabf'
   and username = 'demo_hliu'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Ivy Nakamura',
       team_id = '9da33111-90f5-5329-9440-4a3f26e60576',
       starting_handicap = 10,
       role = 'player',
       is_example = true
 where id = '3b437a4f-4d6f-5df1-981b-01dcf1ebb949'
   and username = 'demo_inakamura'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Jordan Pike',
       team_id = '9da33111-90f5-5329-9440-4a3f26e60576',
       starting_handicap = 5,
       role = 'player',
       is_example = true
 where id = '2ee31a6c-9fee-5c23-bdb6-c3f74c337183'
   and username = 'demo_jpike'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Quinn Avery',
       team_id = '2dc20113-233a-5919-84d1-c6e42043b8b3',
       starting_handicap = 15,
       role = 'player',
       is_example = true
 where id = '00f6c9c4-0945-566a-9c42-c7ba87b8f057'
   and username = 'demo_qavery'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Reese Dalton',
       team_id = '2dc20113-233a-5919-84d1-c6e42043b8b3',
       starting_handicap = 9,
       role = 'player',
       is_example = true
 where id = '541967b6-8917-527e-8908-b3f71d2e0d78'
   and username = 'demo_rdalton'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Sam Ortega',
       team_id = '4bbb0587-8432-5720-865b-99cc16f0eea0',
       starting_handicap = 3,
       role = 'player',
       is_example = true
 where id = '3810ff64-51d7-5300-9746-68416179a932'
   and username = 'demo_sortega'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Tessa King',
       team_id = '4bbb0587-8432-5720-865b-99cc16f0eea0',
       starting_handicap = 8,
       role = 'player',
       is_example = true
 where id = 'a51e7f43-7604-5eaa-9667-8594ce5c9ce0'
   and username = 'demo_tking'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Uma Shah',
       team_id = 'bdbd58fc-b477-57fe-b8b8-0c2cd502d83b',
       starting_handicap = 13,
       role = 'player',
       is_example = true
 where id = '60571327-0080-5ec7-b21b-64cbe0576401'
   and username = 'demo_ushah'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Vic Nguyen',
       team_id = 'bdbd58fc-b477-57fe-b8b8-0c2cd502d83b',
       starting_handicap = 7,
       role = 'player',
       is_example = true
 where id = 'ac1110f2-b41a-5eae-bca8-81d30a4a2143'
   and username = 'demo_vnguyen'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Wren Bailey',
       team_id = '3d4e3ee4-be01-52a8-b77b-a555073e3c7a',
       starting_handicap = 11,
       role = 'player',
       is_example = true
 where id = '26ba9dab-cf27-58a9-8748-44e109f11d0c'
   and username = 'demo_wbailey'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Xander Cole',
       team_id = '3d4e3ee4-be01-52a8-b77b-a555073e3c7a',
       starting_handicap = 16,
       role = 'player',
       is_example = true
 where id = 'd02e6049-de15-5efd-9bd4-86e98752d76b'
   and username = 'demo_xcole'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Yara Singh',
       team_id = 'fb249527-aa51-5139-9454-ed593fcbb889',
       starting_handicap = 5,
       role = 'player',
       is_example = true
 where id = 'cf8f8c02-5e95-5990-babf-f05d14dbe155'
   and username = 'demo_ysingh'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Zane Brooks',
       team_id = 'fb249527-aa51-5139-9454-ed593fcbb889',
       starting_handicap = 10,
       role = 'player',
       is_example = true
 where id = 'da84f323-40bf-5798-a0c5-933d190a7e57'
   and username = 'demo_zbrooks'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Morgan Hale',
       team_id = '68ab2d7a-fc02-55e5-9c87-83797ad8b65d',
       starting_handicap = 8,
       role = 'player',
       is_example = true
 where id = '00c23e85-2b0e-599d-9297-42354e1b9d9f'
   and username = 'demo_mhale'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Nico Pratt',
       team_id = '68ab2d7a-fc02-55e5-9c87-83797ad8b65d',
       starting_handicap = 12,
       role = 'player',
       is_example = true
 where id = 'e37bdb4d-c2d6-551c-a25e-9f41b8e91b85'
   and username = 'demo_npratt'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Priya Das',
       team_id = '99799748-a82f-5022-a866-b47a51b92876',
       starting_handicap = 6,
       role = 'player',
       is_example = true
 where id = '8adbc163-e828-5b82-bb9d-f8dadd4506b7'
   and username = 'demo_pdas'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

update public.profiles
   set name = 'Remy Fox',
       team_id = '99799748-a82f-5022-a866-b47a51b92876',
       starting_handicap = 9,
       role = 'player',
       is_example = true
 where id = 'aea3008f-a692-5c35-aa0b-f18920fc961c'
   and username = 'demo_rfox'
   and lower(username) like 'demo_%'
   and lower(username) <> 'jpcoughlin'
   and coalesce(role, 'player') <> 'commissioner';

