-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Sign-up by invitation: enforced where logins are created, one use each, role given.
update public.platform_switches set enabled = false where key = 'open_sign_up';
select tests.throws('insert into auth.users (id, email) values (gen_random_uuid(), ''x@example.test'')', 'no code, no login', '42501');
select tests.throws('insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), ''x@example.test'', ''{"invite_code":"AAAA-BBBB-CCCC-DDDD"}'')', 'made-up code refused', '42501');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
set local request.jwt.claims = '{"aal":"aal2"}';
select tests.throws('select public.create_beta_invite(''Friend'', ''operator'')', 'members cannot invite', '42501');
select tests.throws('select public.can_sign_up(''x'')', 'signed-in members cannot test codes', '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
set local request.jwt.claims = '{"aal":"aal1"}';
select tests.throws('select public.create_beta_invite(''Operator 1'', ''operator'')', 'staff need aal2', '42501');
set local request.jwt.claims = '{"aal":"aal2"}';
select set_config('t.a', public.create_beta_invite('Operator 1', 'operator'), true);
select set_config('t.b', public.create_beta_invite('Investor 1', 'investor'), true);
select set_config('t.c', public.create_beta_invite('Investor 2', 'investor'), true);
select tests.throws('select code_hash from public.beta_invites', 'hash never readable', '42501');
select public.revoke_beta_invite((select id from public.beta_invites where label = 'Investor 1'));

set local role anon;
select tests.ok(public.can_sign_up(lower(replace(current_setting('t.a'), '-', ' '))), 'code accepted however it is typed');
select tests.ok(not public.can_sign_up(current_setting('t.b')), 'withdrawn code refused');
select tests.ok(not public.can_sign_up(null), 'empty refused');
select tests.throws('select count(*) from public.beta_invites', 'anon cannot list invites', '42501');

reset role;
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000000aa', 'new@example.test', jsonb_build_object('full_name', 'New Operator', 'invite_code', current_setting('t.a')));
select tests.ok((select role from public.member_roles where user_id = '00000000-0000-0000-0000-0000000000aa') = 'operator', 'role comes from the invitation');
select tests.throws(format('insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), ''y@example.test'', jsonb_build_object(''invite_code'', %L))', current_setting('t.a')), 'a code works once', '42501');
select tests.throws(format('insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), ''y@example.test'', jsonb_build_object(''invite_code'', %L))', current_setting('t.b')), 'withdrawn code cannot sign up', '42501');
update public.beta_invites set expires_at = now() - interval '1 minute' where label = 'Investor 2';
select tests.throws(format('insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), ''y@example.test'', jsonb_build_object(''invite_code'', %L))', current_setting('t.c')), 'expired code refused', '42501');
