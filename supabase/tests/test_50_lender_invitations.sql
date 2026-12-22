-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- An operator's loan code opens one lender account and joins that one loan.
update public.platform_switches set enabled = false where key = 'open_sign_up';
select set_config('t.op', (select user_id::text from public.member_roles where role = 'operator' limit 1), true);
select set_config('t.inv', (select user_id::text from public.member_roles m where role = 'investor' and not exists (select 1 from public.member_roles o where o.user_id = m.user_id and o.role = 'operator') limit 1), true);

create function pg_temp.sign_up(id uuid, code text) returns void language sql as
$$ insert into auth.users (id, email, raw_user_meta_data) values ($1, $1 || '@example.test', jsonb_build_object('full_name', 'New Lender', 'invite_code', $2)) $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.op'), true);
select set_config('t.d1', deal_id::text, true), set_config('t.c1', invite_code, true) from public.create_deal('Loan one', 'operator', 20000, 9, 12, '2026-03-01');
select set_config('t.d2', deal_id::text, true), set_config('t.c2', invite_code, true) from public.create_deal('Loan two', 'operator', 20000, 9, 12, '2026-03-01');
select set_config('request.jwt.claim.sub', current_setting('t.inv'), true);
select set_config('t.c3', invite_code, true) from public.create_deal('Lender started', 'investor', 20000, 9, 12, '2026-03-01');
select tests.throws('select public.loan_code_opens_account(''x'')', 'internal check not callable', '42501');
select tests.throws('select invite_reserved_for from public.deals', 'members cannot read who an invitation is kept for', '42501');

set local role anon;
select tests.ok(public.can_sign_up(current_setting('t.c1')), 'operator loan code opens an account');
select tests.ok(not public.can_sign_up(current_setting('t.c3')), 'a lender cannot let an operator in');

reset role;
select pg_temp.sign_up('00000000-0000-0000-0000-0000000000e1', current_setting('t.c1'));
select tests.ok((select array_agg(role) from public.member_roles where user_id = '00000000-0000-0000-0000-0000000000e1') = array['investor'], 'joins as an investor only');
select tests.ok((select invited_by::text from public.beta_invites where used_by = '00000000-0000-0000-0000-0000000000e1') = current_setting('t.op'), 'staff can see who sent it');
select tests.throws(format('select pg_temp.sign_up(gen_random_uuid(), %L)', current_setting('t.c1')), 'one account for each code', '42501');
select tests.throws(format('select pg_temp.sign_up(gen_random_uuid(), %L)', current_setting('t.c3')), 'lender-made code opens nothing', '42501');

-- Someone else holding the code can no longer take the loan.
set local role authenticated;
select tests.throws(format('select public.accept_deal_invite(%L, 20000, 9, 12, ''2026-03-01'')', current_setting('t.c1')), 'kept for the new lender', 'P0002');
select tests.throws(format('select public.accept_my_loan_invite(%L, 20000, 9, 12, ''2026-03-01'')', current_setting('t.d1')), 'not their invitation', 'P0002');
select tests.throws(format('select public.decline_my_loan_invite(%L)', current_setting('t.d1')), 'cannot end it for them', 'P0002');
select tests.ok((select count(*) from public.my_loan_invites()) = 0, 'others see nothing waiting');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', true);
select tests.ok((select title from public.my_loan_invites()) = 'Loan one', 'only their own loan is waiting');
select tests.ok((select count(*) from public.deal_terms) = 0, 'the operator''s terms stay hidden until they record their own');
select public.accept_my_loan_invite(current_setting('t.d1')::uuid, 20000, 9, 12, '2026-03-01');
select tests.ok((select status from public.my_deals where id = current_setting('t.d1')::uuid) = 'active', 'joined');
select tests.ok((select count(*) from public.my_loan_invites()) = 0, 'nothing left waiting');

select tests.throws('insert into public.member_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000e1'', ''operator'')', 'cannot make themselves an operator', '42501');
insert into public.member_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000e1', 'builder');

-- "I do not recognise this loan", and closing an account.
reset role;
select pg_temp.sign_up('00000000-0000-0000-0000-0000000000e2', current_setting('t.c2'));
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e2', true);
select public.decline_my_loan_invite(current_setting('t.d2')::uuid);
reset role;
select tests.ok((select status from public.deals where id = current_setting('t.d2')::uuid) = 'withdrawn', 'declined');

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.op'), true);
select set_config('t.d4', deal_id::text, true), set_config('t.c4', invite_code, true) from public.create_deal('Loan four', 'operator', 20000, 9, 12, '2026-03-01');
select set_config('t.c5', invite_code, true) from public.create_deal('Loan five', 'operator', 20000, 9, 12, '2026-03-01');
reset role;
select pg_temp.sign_up('00000000-0000-0000-0000-0000000000e4', current_setting('t.c4'));
select public.close_account('00000000-0000-0000-0000-0000000000e4');
select tests.ok((select status from public.deals where id = current_setting('t.d4')::uuid) = 'withdrawn', 'closing ends an invitation kept for them');

-- The operator withdraws after the lender signed up: the lender's login can still be deleted.
set local role authenticated;
select set_config('t.d6', deal_id::text, true), set_config('t.c6', invite_code, true) from public.create_deal('Loan six', 'operator', 20000, 9, 12, '2026-03-01');
reset role;
select pg_temp.sign_up('00000000-0000-0000-0000-0000000000e6', current_setting('t.c6'));
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e6', true);
select tests.ok(public.export_my_data() -> 'loan_invitations_waiting' -> 0 ->> 'loan' = 'Loan six', 'waiting invitation is in the data copy');
select set_config('request.jwt.claim.sub', current_setting('t.op'), true);
select tests.ok(jsonb_array_length(public.export_my_data() -> 'accounts_opened_by_your_invitations') >= 3, 'accounts opened are in the data copy, as dates');
select public.withdraw_deal_invite(current_setting('t.d6')::uuid);
reset role;
select tests.ok((select invite_reserved_for from public.deals where id = current_setting('t.d6')::uuid) is null, 'withdrawing releases the hold');

-- Limit: 25 new people from one operator in 30 days.
insert into public.beta_invites (code_hash, label, side, used_at, invited_by)
select 'h' || n, 'Loan invitation', 'investor', now(), current_setting('t.op')::uuid from generate_series(1, 21) n;
select tests.ok(not public.can_sign_up(current_setting('t.c5')), 'monthly limit reached');
select tests.throws(format('select pg_temp.sign_up(gen_random_uuid(), %L)', current_setting('t.c5')), 'limit holds where logins are made', '42501');
update public.beta_invites set used_at = now() - interval '31 days' where code_hash = 'h1';
select tests.ok(public.can_sign_up(current_setting('t.c5')), 'opens again as the month moves on');
select public.close_account(current_setting('t.op')::uuid);
select tests.ok(not exists (select 1 from public.beta_invites where invited_by::text = current_setting('t.op')), 'closing forgets who they invited');
