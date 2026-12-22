-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Audit entries cannot be made up, an overdue loan cannot be hidden, messages are rate limited.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.throws('select public.log_event(''integrity.cleared'', ''deal:x'', null)', 'cannot fake a staff decision', '42501');
select tests.throws('select public.log_event(''track_record.viewed'', ''share:x'', null)', 'cannot fake link views', '42501');
select tests.throws('select public.write_audit(''integrity.cleared'', ''deal:x'', null)', 'write_audit is internal', '42501');
select tests.throws(format('select public.log_event(''profile.updated'', ''x'', %L)', repeat('x', 501)), 'long entries refused', '22023');
select public.log_event('profile.updated', 'user:x', 'ok');

-- A loan due in the past, same terms on both sides: overdue.
select set_config('t.code', (select invite_code from public.create_deal('Loan D', 'operator', 50000, 8, 6, (current_date - interval '8 months')::date)), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.deal', public.accept_deal_invite(current_setting('t.code'), 50000, 8, 6, (current_date - interval '8 months')::date)::text, true);
select tests.confirm_funds(current_setting('t.deal')::uuid);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok((select outcome = 'overdue' and basis = 'both' from public.my_track_record()), 'overdue to start with');
-- Once the date has passed, neither side can move it by correcting the terms. Other corrections still work.
select tests.throws(format('select public.record_deal_terms(%L, 50000, 8, 24, (current_date - interval ''8 months'')::date)', current_setting('t.deal')), 'the operator cannot move a date that has passed', '22023');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.throws(format('select public.record_deal_terms(%L, 50000, 8, 24, (current_date - interval ''8 months'')::date)', current_setting('t.deal')), 'nor can the lender', '22023');
select public.record_deal_terms(current_setting('t.deal')::uuid, 50000, 9, 6, (current_date - interval '8 months')::date);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok((select outcome = 'overdue' from public.my_track_record()), 'still overdue');

-- Messages: 100 an hour.
insert into public.deal_messages (deal_id, sender_id, body)
  select current_setting('t.deal')::uuid, '00000000-0000-0000-0000-0000000000c3', 'm' || g from generate_series(1, 99) g;
insert into public.deal_messages (deal_id, sender_id, body) values (current_setting('t.deal')::uuid, '00000000-0000-0000-0000-0000000000c3', 'last');
select tests.throws(format('insert into public.deal_messages (deal_id, sender_id, body) values (%L, %L, ''one more'')', current_setting('t.deal'), '00000000-0000-0000-0000-0000000000c3'), 'the 101st message is refused', '54000');
