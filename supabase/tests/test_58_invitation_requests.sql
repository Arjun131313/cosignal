-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Visitors ask for an invitation: off by default, the same answer to everyone, staff decide.
set local role anon;
select tests.ok(not public.invitation_requests_open(), 'starts off');
select tests.throws('select public.request_invitation(''a@example.test'', ''operator'', '''')', 'refused while off', '42501');
reset role;
update public.platform_switches set enabled = true where key in ('invitation_requests', 'email_sending');
select tests.ok(not public.invitation_requests_open(), 'nor until old ones are being deleted');
update public.retention_periods set enabled = true where kind = 'invitation_requests';
set local role anon;
select tests.throws('select public.request_invitation(''nonsense'', ''operator'', '''')', 'needs an address', '22023');
select tests.throws('select public.request_invitation(''a@example.test'', ''staff'', '''')', 'only two roles', '22023');
select public.request_invitation('a@example.test', 'investor', 'First go, wrong role');
select public.request_invitation(' A@Example.test ', 'operator', 'Three loans running');
select public.request_invitation('b@example.test', 'investor', '');
select tests.throws('select * from public.invitation_requests', 'visitors cannot read them', '42501');
reset role;
select public.request_invitation((select email from auth.users where id = '00000000-0000-0000-0000-0000000000c3'), 'operator', '');
select tests.ok((select count(*) from public.invitation_requests) = 2, 'one for each new address, none for a member');
select tests.ok((select side = 'operator' and about = 'Three loans running' from public.invitation_requests where email = 'a@example.test'), 'a mistake can be put right until the address is confirmed');
select set_config('t.a', (select id::text from public.invitation_requests where email = 'a@example.test'), true),
       set_config('t.b', (select id::text from public.invitation_requests where email = 'b@example.test'), true);

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
set local request.jwt.claims = '{"aal":"aal2"}';
select tests.ok((select count(*) from public.invitation_requests) = 0, 'members see none');
select tests.throws('select public.answer_invitation_request(current_setting(''t.a'')::uuid, true)', 'nor answer them', '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
set local request.jwt.claims = '{"aal":"aal1"}';
select tests.throws('select public.answer_invitation_request(current_setting(''t.a'')::uuid, true)', 'staff need two steps', '42501');
set local request.jwt.claims = '{"aal":"aal2"}';
select tests.throws('select public.answer_invitation_request(current_setting(''t.a'')::uuid, true)', 'nor before the address is confirmed', '22023');
reset role;
select set_config('t.link', (select details ->> 'code' from public.email_outbox where to_email = 'a@example.test' and kind = 'confirm_application'), true);
set local role anon;
select tests.ok(public.my_early_access(current_setting('t.link')) ->> 'state' = 'unconfirmed', 'opening the link changes nothing');
select tests.ok(public.confirm_early_access(current_setting('t.link')) and public.confirm_early_access(current_setting('t.link')), 'the button confirms, and twice does no harm');
select public.request_invitation('a@example.test', 'investor', 'Somebody else typing my address');
select tests.ok(public.my_early_access(current_setting('t.link')) ->> 'state' = 'waiting', 'and shows where it has got to');
select tests.ok(public.my_early_access('0000000000000000') is null and not public.confirm_early_access('0000000000000000') and not public.withdraw_early_access('0000000000000000'), 'a made-up link does nothing');
set local role authenticated;
select set_config('t.code', public.answer_invitation_request(current_setting('t.a')::uuid, true), true);
select tests.throws('select public.answer_invitation_request(current_setting(''t.a'')::uuid, true)', 'one code each', 'P0002');
select tests.ok(public.answer_invitation_request(current_setting('t.b')::uuid, false) is null, 'no gives no code');
select tests.ok((select array_agg(email) from public.invitation_requests) = array['a@example.test'], 'and deletes the request');
select public.update_invitation_request(current_setting('t.a')::uuid, '00000000-0000-0000-0000-0000000000d4', 'Spoke on the phone');
select tests.throws('select public.update_invitation_request(current_setting(''t.a'')::uuid, ''00000000-0000-0000-0000-0000000000c3'', '''')', 'only staff look after one', '22023');
select tests.ok(not exists (select 1 from public.beta_invites where label like '%@%'), 'no address in the label');
reset role;
select tests.ok(not exists (select 1 from public.audit_log where action like 'invite.request%' and (coalesce(target, '') || coalesce(reason, '')) like '%@%'), 'nor in the log');

-- The code ran out: they can ask again.
update public.invitation_requests set invited_at = now() - interval '15 days';
select public.request_invitation('a@example.test', 'operator', 'Again', 'Asha');
select tests.ok((select invited_at is null and confirmed_at is null and about = 'Again' and name = 'Asha' and times_asked = 4 from public.invitation_requests), 'asks again once the code has run out');

-- Joining removes it.
insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'A@example.test', jsonb_build_object('full_name', 'New', 'invite_code', current_setting('t.code')));
select tests.ok((select count(*) from public.invitation_requests) = 0, 'gone once they join');
select tests.ok(exists (select 1 from public.email_outbox where kind = 'already_member' and member_id = '00000000-0000-0000-0000-0000000000c3'), 'a member who applies is told by email, not on the page');

-- Withdrawing takes the invitation and any waiting email with it.
select public.request_invitation('w@example.test', 'operator', '');
select set_config('t.w', (select details ->> 'code' from public.email_outbox where to_email = 'w@example.test'), true);
select public.confirm_early_access(current_setting('t.w'));
set local role authenticated;
select public.answer_invitation_request((select id from public.invitation_requests where email = 'w@example.test'), true);
set local role anon;
select tests.ok(public.my_early_access(current_setting('t.w')) ->> 'state' = 'invited', 'they can see they are invited');
select tests.ok(public.withdraw_early_access(current_setting('t.w')), 'withdrawn');
reset role;
select tests.ok(not exists (select 1 from public.beta_invites where email = 'w@example.test') and not exists (select 1 from public.email_outbox where to_email = 'w@example.test'), 'and nothing is left with the address');

-- Old ones are deleted.
insert into public.invitation_requests (email, side, created_at) values ('old@example.test', 'investor', now() - interval '7 months');
select tests.ok(public.run_retention() = '{"invitation_requests": 1}', 'deleted after the period');

-- An address with an account uses up the limit like any other, so the limit gives nothing away.
delete from public.invitation_request_attempts;
do $$ begin
  for n in 1..60 loop perform public.request_invitation((select email from auth.users where id = '00000000-0000-0000-0000-0000000000c3'), 'operator', ''); end loop;
end $$;
select tests.ok((select count(*) from public.invitation_requests) = 0, 'nothing kept');
select tests.throws('select public.request_invitation(''z@example.test'', ''operator'', '''')', 'a limit on the hour', '54000');
