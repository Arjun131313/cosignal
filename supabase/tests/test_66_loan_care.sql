-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- A repayment needs a transfer, two more answers to a step, reasons, alerts before the due date, and private labels.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
create function pg_temp.loan(name text, start date, months int) returns uuid language plpgsql as $$
declare code text; d uuid;
begin
  perform pg_temp.act('c3');
  select invite_code into code from public.create_deal(name, 'operator', 50000, 9, months, start);
  perform pg_temp.act('a1', 'aal1');
  d := public.accept_deal_invite(code, 50000, 9, months, start);
  return d;
end $$;
create function pg_temp.step(d uuid, n int) returns uuid language sql as $$ select id from public.deal_milestones where deal_id = d and pos = n $$;
grant execute on all functions in schema pg_temp to public;
set local role authenticated;

-- A repayment before the transfer is refused, for either side
select set_config('t.d', pg_temp.loan('Loan early', current_date - 100, 12)::text, true);
select tests.throws(format('select public.record_milestone_event(%L, ''confirm'')', pg_temp.step(current_setting('t.d')::uuid, 9)), 'the lender cannot confirm repayment before the transfer', '22023');
select pg_temp.act('c3');
select tests.throws(format('select public.record_milestone_event(%L, ''confirm'')', pg_temp.step(current_setting('t.d')::uuid, 9)), 'nor the operator', '22023');
-- One side's word on the transfer is not enough
select public.record_milestone_event(pg_temp.step(current_setting('t.d')::uuid, 5), 'confirm');
select tests.throws(format('select public.record_milestone_event(%L, ''confirm'')', pg_temp.step(current_setting('t.d')::uuid, 9)), 'one side is not enough', '22023');

-- The exception: evidence first. It never counts.
select public.record_milestone_event(pg_temp.step(current_setting('t.d')::uuid, 9), 'evidence', 'Completion statement (fictional).');
select public.record_milestone_event(pg_temp.step(current_setting('t.d')::uuid, 9), 'confirm');
select pg_temp.act('a1', 'aal1');
select tests.throws(format('select public.record_milestone_event(%L, ''confirm'')', pg_temp.step(current_setting('t.d')::uuid, 9)), 'the other side''s evidence is not mine', '22023');
select public.record_milestone_event(pg_temp.step(current_setting('t.d')::uuid, 9), 'evidence', 'Bank statement entry (fictional).');
select public.record_milestone_event(pg_temp.step(current_setting('t.d')::uuid, 9), 'confirm');
select tests.ok((select outcome from public.my_repayments() where deal_id = current_setting('t.d')::uuid) = 'repaid', 'an exception is never on time');
select tests.ok(not public.can_review_deal(current_setting('t.d')::uuid), 'and opens no reviews');
select tests.throws(format('select public.write_deal_review(%L, 5, ''Everything went well and was on time.'', ''{}'')', current_setting('t.d')), 'nor through the back door', '22023');
select pg_temp.act('c3');
select tests.ok((select basis = 'self_reported' and outcome = 'repaid' from public.my_track_record() where deal_id = current_setting('t.d')::uuid), 'nor counts on the track record');
-- Once both confirm the transfer it is an ordinary repaid loan, even early
select pg_temp.act('a1', 'aal1');
select public.record_milestone_event(pg_temp.step(current_setting('t.d')::uuid, 5), 'confirm');
select tests.ok((select outcome from public.my_repayments() where deal_id = current_setting('t.d')::uuid) = 'repaid_on_time', 'an early repayment is on time once the transfer is confirmed');
select tests.ok(public.can_review_deal(current_setting('t.d')::uuid), 'reviews open');

-- Two more answers
select set_config('t.e', pg_temp.loan('Loan answers', current_date - 10, 12)::text, true);
select tests.throws(format('select public.record_milestone_event(%L, ''seen'')', pg_temp.step(current_setting('t.e')::uuid, 1)), 'nothing to answer yet', '22023');
select pg_temp.act('c3');
select public.record_milestone_event(pg_temp.step(current_setting('t.e')::uuid, 1), 'confirm');
select tests.throws(format('select public.record_milestone_event(%L, ''seen'')', pg_temp.step(current_setting('t.e')::uuid, 1)), 'not your own confirmation', '22023');
select pg_temp.act('a1', 'aal1');
select public.record_milestone_event(pg_temp.step(current_setting('t.e')::uuid, 1), 'seen');
select tests.throws(format('select public.record_milestone_event(%L, ''seen'')', pg_temp.step(current_setting('t.e')::uuid, 1)), 'said once', '22023');
select tests.throws(format('select public.record_milestone_event(%L, ''more_evidence'')', pg_temp.step(current_setting('t.e')::uuid, 1)), 'say what you need', '22023');
select public.record_milestone_event(pg_temp.step(current_setting('t.e')::uuid, 1), 'more_evidence', 'Which date was it?');
select tests.ok((select status from public.my_milestone_states() where deal_id = current_setting('t.e')::uuid and pos = 1) = 'one_party', 'neither is a key');
select pg_temp.act('c3');
select tests.ok(exists (select 1 from public.notifications where kind = 'loan_step_more_evidence'), 'the other side is told');
select public.record_milestone_event(pg_temp.step(current_setting('t.e')::uuid, 1), 'evidence', 'The email of 3 March (fictional).');
select pg_temp.act('a1', 'aal1');
select public.record_milestone_event(pg_temp.step(current_setting('t.e')::uuid, 1), 'more_evidence', 'The email has no date on it.');
select public.record_milestone_event(pg_temp.step(current_setting('t.e')::uuid, 1), 'confirm');
select tests.throws(format('select public.record_milestone_event(%L, ''more_evidence'', ''Again'')', pg_temp.step(current_setting('t.e')::uuid, 1)), 'not after confirming', '22023');

-- A reason beside changed terms
select public.record_deal_terms(current_setting('t.e')::uuid, 45000, 9, 12, current_date - 10, 'I typed the wrong amount.');
select pg_temp.act('c3');
select tests.ok(exists (select 1 from public.deal_terms where deal_id = current_setting('t.e')::uuid and reason = 'I typed the wrong amount.'), 'both sides see why');
select tests.throws(format('select public.record_deal_terms(%L, 45000, 9, 12, current_date, %L)', current_setting('t.e'), repeat('x', 501)), 'a reason has a limit', '22023');

-- Alerts: the closest one only, once, to both; never for a repaid loan
select set_config('t.s', pg_temp.loan('Loan soon', (current_date + 25 - interval '6 months')::date, 6)::text, true);
select set_config('t.p', pg_temp.loan('Loan past', (current_date - 3 - interval '6 months')::date, 6)::text, true);
select pg_temp.act('a1', 'aal1');
select set_config('t.own', deal_id::text, true) from public.create_deal('Nobody joined', 'investor', 20000, 9, 6, (current_date + 5 - interval '6 months')::date);
select tests.throws('select public.remind_repayments()', 'members cannot run it', '42501');
reset role;
delete from public.notifications;
select tests.ok(public.remind_repayments() = 3, 'three loans need an alert');
select tests.ok(public.remind_repayments() = 0, 'and never twice');
select tests.ok((select count(*) = 2 and bool_and(kind = 'repayment_due_30') from public.notifications where target_id = current_setting('t.s')::uuid), 'both sides, for the closest point only');
select tests.ok((select count(*) = 2 and bool_and(kind = 'repayment_overdue') from public.notifications where target_id = current_setting('t.p')::uuid), 'a date that passed');
select tests.ok((select count(*) = 1 and bool_and(kind = 'repayment_due_7') from public.notifications where target_id = current_setting('t.own')::uuid), 'an investor''s own record reminds the investor');
select tests.ok(public.alert_group('repayment_due_30') = 'loans' and public.alert_group('repayment_overdue') = 'loans', 'grouped with loans');

-- Private labels
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select public.label_my_loan(current_setting('t.e')::uuid, 'Mill Lane', 'East Midlands', 'HMO');
select tests.ok((select mine and region = 'East Midlands' from public.my_loan_labels() where deal_id = current_setting('t.e')::uuid), 'the investor sees their label');
select tests.throws(format('select public.label_my_loan(%L, null, ''Atlantis'', null)', current_setting('t.e')), 'areas come from the list', '22023');
select tests.ok(public.export_my_data()::text like '%Mill Lane%', 'the label is in their copy');
select pg_temp.act('c3');
select tests.ok((select count(*) from public.my_loan_labels()) = 0, 'the operator sees none');
select tests.throws(format('select public.label_my_loan(%L, ''Mine'', null, null)', current_setting('t.e')), 'nor can write one', '42501');
select tests.throws('select * from public.lender_loan_labels', 'the table is closed', '42501');
select tests.ok(public.export_my_data()::text not like '%Mill Lane%', 'nor finds it in their copy');
-- An empty label is taken away, and one on a withdrawn record goes with it
select pg_temp.act('a1', 'aal1');
select public.label_my_loan(current_setting('t.own')::uuid, 'Quay', null, null);
select public.withdraw_deal_invite(current_setting('t.own')::uuid);
select tests.ok(public.export_my_data()::text not like '%"Quay"%', 'withdrawn, so forgotten');
select public.label_my_loan(current_setting('t.e')::uuid, '', null, '');
select tests.ok((select count(*) from public.my_loan_labels()) = 0, 'cleared');
select public.label_my_loan(current_setting('t.e')::uuid, 'Mill Lane', null, null);
reset role;

-- An introduction, and a loan that began with it, keep the project they were about
update public.platform_switches set enabled = true where key in ('listings', 'introductions');
select tests.approve('00000000-0000-0000-0000-0000000000a1', 'investor');
insert into public.listings (id, operator_id, status, title, region, strategy) values ('00000000-0000-0000-0000-00000000aa09', '00000000-0000-0000-0000-0000000000c3', 'published', 'Seven-bed HMO', 'East Midlands', 'HMO');
insert into public.introductions (listing_id, investor_id, operator_id, investor_ref, started_by, status, accepted_at) values ('00000000-0000-0000-0000-00000000aa09', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c3', 'INV-SEVEN', 'investor', 'accepted', now());
update public.deals set introduction_id = (select id from public.introductions where investor_ref = 'INV-SEVEN') where id = current_setting('t.s')::uuid;
update public.listings set status = 'draft', title = 'Six-bed in Cardiff', region = 'Wales', strategy = 'New build' where id = '00000000-0000-0000-0000-00000000aa09';
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok((select project = 'Seven-bed HMO' and region = 'East Midlands' and strategy = 'HMO' and not mine from public.my_loan_labels() where deal_id = current_setting('t.s')::uuid), 'the loan keeps its project');
select tests.ok((select listing_title from public.my_introductions() where investor_ref = 'INV-SEVEN') = 'Seven-bed HMO', 'and so does the introduction');
select tests.ok(public.export_my_data()::text not like '%Cardiff%', 'the rewritten draft shows nowhere');
reset role;
select public.close_account('00000000-0000-0000-0000-0000000000a1');
select tests.ok(not exists (select 1 from public.lender_loan_labels), 'closing an account deletes them');
