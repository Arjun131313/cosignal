-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Past loans: brought in by the operator, answered blind by the lender, kept apart from loan records.
update public.platform_switches set enabled = false where key = 'open_sign_up';
select set_config('t.op', (select user_id::text from public.member_roles where role = 'operator' limit 1), true);
select set_config('t.inv', (select user_id::text from public.member_roles m where role = 'investor' and not exists (select 1 from public.member_roles o where o.user_id = m.user_id and o.role = 'operator') order by user_id limit 1), true);
create function pg_temp.sign_up(id uuid, code text, name text) returns void language sql as
$$ insert into auth.users (id, email, raw_user_meta_data) values ($1, $1 || '@example.test', jsonb_build_object('full_name', $3, 'invite_code', $2)) $$;
create function pg_temp.loans(d date) returns jsonb language sql as
$$ select jsonb_build_array(
  jsonb_build_object('title', 'First terrace', 'amount', 21000, 'start_on', '2024-01-10', 'due_on', '2025-01-10', 'outcome', 'repaid', 'repaid_on', $1),
  jsonb_build_object('title', 'Second terrace', 'amount', 40000, 'start_on', '2024-02-10', 'due_on', '2025-02-10', 'outcome', 'not_repaid')) $$;
create function pg_temp.as_member(id text) returns void language sql as $$ select set_config('request.jwt.claim.sub', $1, true) $$;

set local role authenticated;
select pg_temp.as_member(current_setting('t.inv'));
select tests.throws('select * from public.add_past_loans(''X'', pg_temp.loans(''2025-01-05''))', 'operators only', '42501');
select tests.throws('select * from public.past_loans', 'tables are not readable', '42501');
select tests.throws('select * from public.past_loan_results(gen_random_uuid())', 'internal', '42501');
select pg_temp.as_member(current_setting('t.op'));
select tests.throws('select * from public.add_past_loans(''X'', ''[]'')', 'at least one', '22023');
select tests.throws('select * from public.add_past_loans(''X'', pg_temp.loans(current_date + 1))', 'not repaid in the future', '22023');
select tests.throws('select * from public.add_past_loans(''X'', jsonb_build_array(jsonb_build_object(''title'', ''Running'', ''amount'', 1000, ''start_on'', ''2024-01-01'', ''due_on'', current_date + 90, ''outcome'', ''not_repaid'')))', 'running loans do not belong here', '22023');
select set_config('t.g', group_id::text, true), set_config('t.c', invite_code, true) from public.add_past_loans('Lender A', pg_temp.loans('2025-01-05'));
select set_config('t.g2', group_id::text, true), set_config('t.c2', invite_code, true) from public.add_past_loans('Lender B', pg_temp.loans('2025-03-05'));
select tests.ok((select count(*) from public.my_past_loans() where state = 'self_reported') = 4, 'unanswered loans are self-reported');
select tests.ok((select count(*) from public.my_track_record() where title like '%terrace') = 0, 'never mixed with loan records');

-- The invitation opens an account, once.
set local role anon;
select tests.ok(public.can_sign_up(current_setting('t.c')), 'code opens an account');
reset role;
select pg_temp.sign_up('00000000-0000-0000-0000-0000000000f1', current_setting('t.c'), 'Fresh Lender');
select tests.throws(format('select pg_temp.sign_up(gen_random_uuid(), %L, ''Second'')', current_setting('t.c')), 'once only', '42501');
select tests.ok((select from_loan from public.beta_invites where used_by = '00000000-0000-0000-0000-0000000000f1'), 'listed for staff');

set local role authenticated;
select pg_temp.as_member('00000000-0000-0000-0000-0000000000f1');
select tests.ok((select count(*) from public.my_past_loans()) = 2 and not exists (select 1 from public.my_past_loans() where their_outcome is not null or result is not null or label is not null), 'asked before being told, and the private note stays private');
select set_config('t.l1', loan_id::text, true) from public.my_past_loans() where title = 'First terrace';
select set_config('t.l2', loan_id::text, true) from public.my_past_loans() where title = 'Second terrace';
select tests.ok(public.export_my_data()::text not like '%2025-01-05%', 'the data copy does not give the operator''s answer away');
select tests.throws(format('select public.answer_past_loan(%L, ''repaid'', null)', current_setting('t.l1')), 'needs a date', '22023');
select tests.throws(format('select public.remove_past_loans(%L)', current_setting('t.g')), 'the lender cannot remove', '42501');
select public.answer_past_loan(current_setting('t.l1')::uuid, 'repaid', '2025-01-15');
select tests.ok((select state = 'both' and result = 'repaid_late' and their_repaid_on = '2025-01-05' from public.my_past_loans() where title = 'First terrace'), 'dates within 14 days agree; the lender''s date decides lateness');
select public.answer_past_loan(current_setting('t.l2')::uuid, 'repaid', '2025-02-10');
select tests.ok((select state from public.my_past_loans() where title = 'Second terrace') = 'differ', 'different answers show as differing');

-- History stays.
select pg_temp.as_member(current_setting('t.op'));
select tests.throws(format('select public.remove_past_loans(%L)', current_setting('t.g')), 'answered loans cannot be removed', '42501');
select tests.throws(format('select public.renew_past_loans_code(%L)', current_setting('t.g')), 'or given to someone else', 'P0002');
select tests.throws(format('select public.answer_past_loan(%L, ''not_recognised'', null)', current_setting('t.l2')), 'only a lender can say that', '22023');
select public.answer_past_loan(current_setting('t.l2')::uuid, 'repaid', '2025-02-12');
select tests.ok((select state = 'both' and changes = 1 from public.my_past_loans() where title = 'Second terrace' and group_id::text = current_setting('t.g')), 'a correction counts and is visible');
-- Bad news both sides agree on cannot be improved or removed by the operator.
select tests.throws(format('select public.answer_past_loan(%L, ''repaid'', ''2024-12-01'')', current_setting('t.l1')), 'no more favourable date once the lender has answered', '42501');
select public.answer_past_loan(current_setting('t.l1')::uuid, 'not_repaid', null);
select tests.ok((select state from public.my_past_loans() where loan_id::text = current_setting('t.l1')) = 'differ', 'something worse is allowed');
select public.answer_past_loan(current_setting('t.l1')::uuid, 'repaid', '2025-01-15');
select tests.throws(format('select public.remove_past_loans(%L)', current_setting('t.g2')), 'bad news listed by the operator stays, answered or not', '42501');
select tests.throws((select format('select public.answer_past_loan(%L, ''repaid'', ''2025-02-01'')', loan_id) from public.my_past_loans() where group_id::text = current_setting('t.g2') and title = 'Second terrace'), 'nor improved to on time', '42501');
select set_config('t.g4', group_id::text, true) from public.add_past_loans('Typed wrong', jsonb_build_array(pg_temp.loans('2025-01-05') -> 0));
select public.remove_past_loans(current_setting('t.g4')::uuid);
select tests.ok(not exists (select 1 from public.my_past_loans() where group_id::text = current_setting('t.g4')), 'good news with no answer can be taken out');
reset role;
select tests.throws('update public.past_loan_answers set outcome = ''repaid''', 'answers never edited', '42501');
select tests.throws('delete from public.past_loans', 'loans never deleted directly', '42501');

-- A shared link: rounded, no titles or names. Other people get nothing.
set local role authenticated;
select pg_temp.as_member(current_setting('t.op'));
select set_config('t.token', token, true) from public.create_track_record_share('Bank');
select pg_temp.as_member(current_setting('t.inv'));
select tests.ok((select count(*) from public.past_loans_for_share(current_setting('t.token'))) = 0, 'nothing for someone we have not approved');
reset role;
select tests.approve(current_setting('t.inv')::uuid, 'investor');
set local role authenticated;
select tests.ok((select count(*) from public.past_loans_for_share(current_setting('t.token'))) = 4, 'shared');
select tests.ok((select bool_and(amount_pounds in (20000, 40000)) from public.past_loans_for_share(current_setting('t.token'))), 'rounded');
select tests.ok((select count(*) from public.past_loans_for_share('nope')) = 0, 'wrong link shows nothing');
select tests.ok((select count(*) from public.my_past_loans()) = 0, 'other members see nothing');
select tests.throws(format('select public.answer_past_loan(%L, ''repaid'', ''2025-01-15'')', current_setting('t.l1')), 'or answer', '42501');

-- An existing member opens a code; a shared surname needs staff.
reset role;
update public.profiles set full_name = 'Ann Samesurname' where id::text in (current_setting('t.inv'));
update public.profiles set full_name = 'Bob Samesurname' where id::text = current_setting('t.op');
set local role authenticated;
select public.open_past_loans(current_setting('t.c2'));
select tests.throws(format('select public.open_past_loans(%L)', current_setting('t.c2')), 'once only', 'P0002');
select tests.ok((select count(*) from public.past_loans_for_share(current_setting('t.token')) where result is null) = 2, 'a share link does not give the operator''s answer away to a lender still to answer');
select public.answer_past_loan(loan_id, 'repaid', '2025-03-05') from public.my_past_loans() where title = 'First terrace';
select tests.ok((select state from public.my_past_loans() where title = 'First terrace') = 'review', 'looks connected: not counted yet');
select tests.ok((select count(*) from public.past_loan_links()) = 0, 'members cannot see the staff list');
select pg_temp.as_member('00000000-0000-0000-0000-0000000000d4');
select set_config('t.f', flag_id::text, true) from public.past_loan_links();
select public.decide_past_loan_link(current_setting('t.f')::bigint, 'cleared', 'Different families, checked');
select tests.throws(format('select public.decide_past_loan_link(%L, ''upheld'', ''Changed my mind'')', current_setting('t.f')), 'decided once', 'P0002');
select pg_temp.as_member(current_setting('t.inv'));
select tests.ok((select state from public.my_past_loans() where title = 'First terrace') = 'both', 'counts once cleared');

reset role;
select tests.throws('delete from public.past_loan_flags', 'a flag is never deleted', '42501');
select tests.throws('update public.past_loan_flags set outcome = ''upheld''', 'or decided again', '42501');
update public.profiles set full_name = 'Renamed Samesurname' where id = '00000000-0000-0000-0000-0000000000f1';
select tests.ok((select count(*) from public.past_loan_flags) = 2, 'changing a name runs the check again');
select tests.ok((select bool_or(state = 'review') from public.past_loan_results(current_setting('t.g')::uuid)), 'and the loans wait for staff');
set local role authenticated;

-- Closing accounts, and the clean-up job.
select pg_temp.as_member(current_setting('t.op'));
select set_config('t.g3', group_id::text, true) from public.add_past_loans('Lender C', pg_temp.loans('2025-01-05'));
reset role;
select public.close_account(current_setting('t.op')::uuid);
select tests.ok(not exists (select 1 from public.past_loan_groups where id::text = current_setting('t.g3')), 'unanswered loans go with the account');
select tests.ok((select label is null from public.past_loan_groups where id::text = current_setting('t.g')), 'answered ones stay, without the private note');
select tests.ok((select (x ->> 'keep_profile')::boolean from jsonb_array_elements(public.clean_up_queue() -> 'logins') x where x ->> 'user_id' = current_setting('t.op')), 'the profile stays while past loans point at it');
select tests.ok((public.run_retention() ? 'past_loans') is false, 'no period decided, nothing deleted');
update public.retention_periods set keep_for = interval '1 year', enabled = true where kind = 'past_loans';
select set_config('session_replication_role', 'replica', true);
update public.past_loan_groups set created_at = now() - interval '2 years' where id::text = current_setting('t.g');
select set_config('session_replication_role', 'origin', true);
select tests.ok(public.run_retention() ->> 'past_loans' = '1', 'the job can delete them once a period is set');
select tests.ok(not exists (select 1 from public.past_loan_flags where group_id::text = current_setting('t.g')), 'flags go with the loans then');
