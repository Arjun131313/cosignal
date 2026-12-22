-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- The operator says how a loan will be repaid and can ask for more time; the lender answers; nothing is edited.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
set local role authenticated;
select pg_temp.act('c3');
select set_config('t.c1', (select invite_code from public.create_deal('Due soon', 'operator', 50000, 9, 12, (current_date - 320)::date)), true);
select set_config('t.c2', (select invite_code from public.create_deal('Due later', 'operator', 30000, 8, 12, (current_date - 30)::date)), true);
select pg_temp.act('a1');
select set_config('t.d1', public.accept_deal_invite(current_setting('t.c1'), 50000, 9, 12, (current_date - 320)::date)::text, true);
select set_config('t.d2', public.accept_deal_invite(current_setting('t.c2'), 30000, 8, 12, (current_date - 30)::date)::text, true);
select set_config('t.due', ((current_date - 320) + interval '12 months')::date::text, true);

-- The plan.
select tests.throws(format('select public.set_repayment_route(%L, ''sale'')', current_setting('t.d1')), 'the lender cannot write the plan', '42501');
select pg_temp.act('c3', 'aal1');
select tests.throws(format('select public.set_repayment_route(%L, ''sale'')', current_setting('t.d1')), 'needs two-step sign-in', '42501');
select pg_temp.act('c3');
select tests.throws(format('select public.set_repayment_route(%L, ''sale'')', current_setting('t.d2')), 'opens 90 days before', '22023');
select tests.throws(format('select public.set_repayment_route(%L, ''lottery'')', current_setting('t.d1')), 'known routes only', '22023');
select tests.throws(format('select public.tick_repayment_step(%L, ''valuation_booked'', true)', current_setting('t.d1')), 'no plan yet', '22023');
select public.set_repayment_route(current_setting('t.d1')::uuid, 'refinance');
select public.tick_repayment_step(current_setting('t.d1')::uuid, 'valuation_booked', true);
select public.tick_repayment_step(current_setting('t.d1')::uuid, 'valuation_booked', true);
select tests.throws(format('select public.tick_repayment_step(%L, ''contracts_exchanged'', true)', current_setting('t.d1')), 'a step of another route', '22023');
select public.tick_repayment_step(current_setting('t.d1')::uuid, 'valuation_booked', false);
select public.set_repayment_route(current_setting('t.d1')::uuid, 'sale');
select tests.ok((select count(*) from public.repayment_plan_events) = 4, 'every change is a line, and ticking twice adds nothing');
select tests.throws('delete from public.repayment_plan_events', 'no direct writes', '42501');

-- More time.
select tests.throws(format('select public.ask_for_extension(%L, %L, ''The sale fell through and a new buyer needs time.'')', current_setting('t.d1'), current_setting('t.due')), 'must be later', '22023');
select tests.throws(format('select public.ask_for_extension(%L, (current_date + 1200), ''The sale fell through and a new buyer needs time.'')', current_setting('t.d1')), 'not years away', '22023');
select tests.throws(format('select public.ask_for_extension(%L, (current_date + 150), ''Need time'')', current_setting('t.d1')), 'a real reason', '22023');
select set_config('t.x', public.ask_for_extension(current_setting('t.d1')::uuid, current_date + 150, 'The sale fell through and a new buyer needs time.')::text, true);
select tests.throws(format('select public.ask_for_extension(%L, (current_date + 160), ''The sale fell through and a new buyer needs time.'')', current_setting('t.d1')), 'one at a time', '22023');
select tests.throws(format('select public.answer_extension(%L, true)', current_setting('t.x')), 'the operator cannot accept it', 'P0002');
select pg_temp.act('b2');
select tests.ok((select count(*) from public.loan_extensions) + (select count(*) from public.repayment_plan_events) = 0, 'nobody else sees them');
select tests.throws(format('select public.answer_extension(%L, true)', current_setting('t.x')), 'nobody else can answer', 'P0002');
select pg_temp.act('a1');
select tests.ok((select count(*) from public.notifications where kind = 'repayment_plan') = 1, 'one alert, however many ticks');
select tests.ok((select count(*) from public.repayment_plan_events) = 4, 'the lender sees every line');
select public.report_extension(current_setting('t.x')::uuid, 'Testing a report');
select public.answer_extension(current_setting('t.x')::uuid, false);
select tests.throws(format('select public.answer_extension(%L, true)', current_setting('t.x')), 'one answer', 'P0002');
select pg_temp.act('c3');
select set_config('t.y', public.ask_for_extension(current_setting('t.d1')::uuid, current_date + 120, 'A buyer has been found and needs until then.')::text, true);
select pg_temp.act('a1');
select public.answer_extension(current_setting('t.y')::uuid, true);
select tests.ok((select was_due_on = current_setting('t.due')::date and new_due_on = current_date + 120 from public.loan_extensions where answer = 'accepted'), 'the original date is kept');
select tests.ok((select due_on = current_setting('t.due')::date from public.my_repayments() where deal_id = current_setting('t.d1')::uuid), 'repayments still count from the original date');
select tests.ok(jsonb_array_length(public.export_my_data() -> 'requests_for_more_time') = 2 and jsonb_array_length(public.export_my_data() -> 'repayment_plans') = 4, 'in a copy of your data');
select pg_temp.act('c3');
select tests.throws(format('select public.ask_for_extension(%L, (current_date + 119), ''Asking for an earlier date than the one agreed.'')', current_setting('t.d1')), 'counts from the agreed date', '22023');
select set_config('t.z', public.ask_for_extension(current_setting('t.d1')::uuid, current_date + 130, 'Ten more days for the searches to come back.')::text, true);
select public.withdraw_extension(current_setting('t.z')::uuid);
select tests.throws(format('select public.withdraw_extension(%L)', current_setting('t.y')), 'an accepted one cannot be withdrawn', 'P0002');

select tests.throws(format('select public.record_deal_terms(%L, 50000, 9, 24, (current_date - 320)::date)', current_setting('t.d1')), 'after asking, the date cannot be moved by correcting terms', '22023');
select public.record_deal_terms(current_setting('t.d2')::uuid, 30000, 8, 14, (current_date - 30)::date);

-- Even the owner of the database cannot edit it, except to take off reported wording.
reset role;
select tests.throws('update public.loan_extensions set new_due_on = new_due_on + 1', 'dates never change', '42501');
select tests.throws('update public.loan_extensions set answer = ''accepted''', 'answers never change', '42501');
select tests.throws('delete from public.loan_extensions', 'never deleted', '42501');
update public.content_reports set status = 'removed', staff_note = 'Removed for the test', decided_at = now() where target_type = 'extension';
select tests.ok((select reason = '' and removed_at is not null and answer = 'refused' from public.loan_extensions where id = current_setting('t.x')::uuid), 'staff take off the wording, the rest stays');
select public.erase_loan_record(current_setting('t.d1')::uuid);
select tests.ok((select count(*) from public.loan_extensions) + (select count(*) from public.repayment_plan_events) = 0, 'goes with the loan record');
