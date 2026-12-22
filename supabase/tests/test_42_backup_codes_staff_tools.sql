-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Backup codes work once; a suspended member can do nothing; staff see a dispute and answer, never messages.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
\set olivia '00000000-0000-0000-0000-0000000000c3'
\set alice '00000000-0000-0000-0000-0000000000a1'
set local role authenticated;

-- Backup codes
select pg_temp.act('c3', 'aal1');
select tests.throws('select public.make_two_step_backup_codes()', 'codes need two-step sign-in', '42501');
select pg_temp.act('c3');
select set_config('t.codes', (select string_agg(c, ',') from public.make_two_step_backup_codes() c), true);
select tests.ok(cardinality(string_to_array(current_setting('t.codes'), ',')) = 8 and public.two_step_backup_codes_left() = 8, 'eight codes');
select tests.throws('select * from public.two_step_backup_codes', 'nobody reads the table', '42501');
select pg_temp.act('a1', 'aal1');
select tests.ok(public.use_two_step_backup_code(split_part(current_setting('t.codes'), ',', 1)) = 'wrong', 'a code works for its owner only');
select pg_temp.act('c3', 'aal1');
select tests.ok(public.use_two_step_backup_code(lower(split_part(current_setting('t.codes'), ',', 1))) = 'ok', 'works with the password only');
select tests.ok(public.use_two_step_backup_code(split_part(current_setting('t.codes'), ',', 1)) = 'wrong', 'once');
select tests.ok(not public.strong_session(), 'a code does not sign you in');
select public.use_two_step_backup_code('nope') from generate_series(1, 4);
select tests.ok(public.use_two_step_backup_code(split_part(current_setting('t.codes'), ',', 2)) = 'too_many', 'five wrong tries an hour, then even a right one waits');

-- A disputed loan, and asking for help
select pg_temp.act('c3');
select set_config('t.c', (select invite_code from public.create_deal('Loan S', 'operator', 50000, 9, 12, (current_date - 200)::date)), true);
select pg_temp.act('a1', 'aal1');
select set_config('t.d', public.accept_deal_invite(current_setting('t.c'), 50000, 9, 12, (current_date - 200)::date)::text, true);
select public.record_milestone_event((select id from public.deal_milestones where deal_id = current_setting('t.d')::uuid and pos = 5), 'dispute', 'Not sent (fictional).');
insert into public.deal_messages (deal_id, sender_id, body) values (current_setting('t.d')::uuid, auth.uid(), 'Private words');
select tests.throws('select public.ask_for_help(''loan'', ''No loan chosen here.'')', 'a loan question needs a loan', '22023');
select set_config('t.h', public.ask_for_help('loan', 'We disagree about the transfer (fictional).', current_setting('t.d')::uuid)::text, true);
select pg_temp.act('b2');
select tests.throws(format('select public.ask_for_help(''loan'', ''Someone else''''s loan entirely.'', %L)', current_setting('t.d')), 'not about a loan of others', 'P0002');
select tests.ok(tests.count_rows('select id from public.help_requests') = 0, 'private to the sender');
select pg_temp.act('c3');
select tests.ok(tests.count_rows('select id from public.help_requests') = 0, 'the other side is not shown it');
select tests.throws('select * from public.staff_disputed_loans()', 'members cannot see the staff list', '42501');
select tests.throws(format('select public.staff_loan(%L)', current_setting('t.d')), 'or the staff loan page', '42501');
select tests.throws('select * from public.staff_find_members(''alice'')', 'or search', '42501');
select tests.throws(format('select public.staff_member(%L)', :'alice'), 'or open a member', '42501');
select tests.throws('select * from public.help_queue()', 'or the queue', '42501');
select tests.throws(format('select public.answer_help_request(%L, ''Answering as a member'')', current_setting('t.h')), 'or answer', '42501');

select pg_temp.act('e5', 'aal1');
select tests.throws('select * from public.staff_disputed_loans()', 'staff need two-step sign-in', '42501');
select pg_temp.act('e5');
select tests.ok((select steps = 1 and help_open and title = 'Loan S' from public.staff_disputed_loans()), 'staff see the dispute');
select tests.ok(public.staff_loan(current_setting('t.d')::uuid)::text like '%Not sent (fictional)%' and public.staff_loan(current_setting('t.d')::uuid)::text not like '%Private words%', 'the history, not the messages');
select tests.ok((select count(*) from public.audit_log where action = 'staff.loan_opened' and target = 'deal:' || current_setting('t.d')) = 2, 'each opening is logged');
select tests.ok((select member_name = 'Alice Investor' from public.help_queue()), 'the question is in the queue');
select public.answer_help_request(current_setting('t.h')::uuid, 'Please both add an evidence note (fictional).');
select tests.throws(format('select public.answer_help_request(%L, ''Again'')', current_setting('t.h')), 'answered once', 'P0002');
select tests.throws('select * from public.staff_find_members(''al'')', 'search needs three letters', '22023');
select tests.ok((select count(*) = 1 and min(email) = 'alice@example.test' from public.staff_find_members('ALICE@')), 'finds by email');
select tests.ok((select count(*) from public.staff_find_members('%%%')) = 0, 'no wildcards');
select tests.ok((select count(*) from public.staff_find_members('rita')) = 0, 'staff are not listed');
select tests.throws(format('select public.suspend_member(%L, ''Reviewer trying this'')', :'olivia'), 'a reviewer cannot suspend', '42501');
select tests.throws(format('select public.allow_two_step_reset(%L, ''Reviewer trying this'')', :'olivia'), 'or reset two-step', '42501');

-- Suspending
select pg_temp.act('d4');
select tests.throws(format('select public.suspend_member(%L, ''short'')', :'olivia'), 'needs a reason', '22023');
select tests.throws('select public.suspend_member(''00000000-0000-0000-0000-0000000000e5'', ''Suspending a colleague'')', 'not staff', 'P0002');
select public.suspend_member(:'olivia', 'Testing a suspension (fictional).');
select tests.throws(format('select public.suspend_member(%L, ''Testing it twice over.'')', :'olivia'), 'once', '22023');
select pg_temp.act('c3');
select tests.ok(public.my_suspension() is not null and not public.strong_session(), 'told, and locked out');
select tests.ok(tests.count_rows('select id from public.deals') = 0, 'reads nothing');
select tests.throws('select public.export_my_data()', 'no functions either', '42501');
select tests.ok(tests.affected('update public.profiles set bio = ''x''') = 0, 'cannot edit');
select pg_temp.act('a1', 'aal1');
select tests.ok((select count(*) from public.operator_public_profiles where id = :'olivia') = 0, 'profile hidden from others');
select tests.ok(tests.count_rows('select id from public.deals') = 1, 'the other side keeps the loan record');
select tests.ok((select count(*) from public.notifications where kind = 'help_answered') = 1, 'and got their answer');
select pg_temp.act('d4');
select public.lift_suspension(:'olivia', 'Checked and resolved (fictional).');
select public.allow_two_step_reset(:'olivia', 'Checked on a video call (fictional).');
select pg_temp.act('c3');
select tests.ok(public.my_suspension() is null and public.strong_session() and tests.count_rows('select id from public.deals') = 1, 'back to normal');
select tests.ok(public.two_step_backup_codes_left() = 0, 'a staff reset ends old codes');
select tests.ok((public.export_my_data() -> 'suspensions') = jsonb_build_array(jsonb_build_object('suspended_at', now(), 'lifted_at', now())), 'dates of a suspension are in the copy, not the reason');

-- Closing keeps a complaint without the name, and nothing else
select pg_temp.act('a1', 'aal1');
select public.ask_for_help('complaint', 'I am unhappy with this (fictional).');
select tests.ok(jsonb_array_length(public.export_my_data() -> 'help_requests') = 2, 'both in the copy');
reset role;
select public.close_account(:'alice');
select tests.ok((select count(*) = 1 and min(kind) = 'complaint' and count(user_id) = 0 from public.help_requests), 'only the complaint stays');
