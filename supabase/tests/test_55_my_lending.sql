-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- An investor's private notes: work before the operator joins, seen by nobody else, gone when the account closes.
create function pg_temp.act(who text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true), set_config('request.jwt.claims', '{"aal":"aal2"}', true) $$;
grant execute on function pg_temp.act(text) to public;
set local role authenticated;
select pg_temp.act('a1');
select set_config('t.c', (select invite_code from public.create_deal('Lent to a builder', 'investor', 20000, 8, 6, (current_date - 300)::date)), true);
select set_config('t.d', (select id::text from public.deals where title = 'Lent to a builder'), true);
select public.name_my_operator(current_setting('t.d')::uuid, 'Fictional Homes Ltd');
select public.name_my_operator(current_setting('t.d')::uuid, 'Fictional Homes (2) Ltd');
select set_config('t.r', public.add_lender_receipt(current_setting('t.d')::uuid, current_date - 10, 2000000, 80050)::text, true);
select tests.throws(format('select public.add_lender_receipt(%L, current_date + 1, 100, 0)', current_setting('t.d')), 'not in the future', '22023');
select tests.throws(format('select public.add_lender_receipt(%L, current_date, 0, 0)', current_setting('t.d')), 'something was received', '22023');
select tests.throws('insert into public.lender_receipts (deal_id, lender_id, received_on, capital_pence) select deal_id, lender_id, received_on, 1 from public.lender_receipts', 'functions only', '42501');
select tests.ok(jsonb_array_length(public.export_my_data() -> 'payments_received') = 1, 'in a copy of your data');
select tests.ok((select outcome = 'overdue' from public.my_repayments() where deal_id = current_setting('t.d')::uuid), 'the loan record itself does not count it');

select public.name_my_operator(current_setting('t.d')::uuid, ' ');
select tests.ok((select count(*) from public.lender_loan_names) = 0, 'an empty name takes it off');
select public.name_my_operator(current_setting('t.d')::uuid, 'Fictional Homes Ltd');

select pg_temp.act('c3');
select public.accept_deal_invite(current_setting('t.c'), 20000, 8, 6, (current_date - 300)::date);
select tests.ok((select count(*) from public.lender_receipts) + (select count(*) from public.lender_loan_names) = 0, 'the operator sees neither');
select tests.throws(format('select public.add_lender_receipt(%L, current_date, 100, 0)', current_setting('t.d')), 'the operator cannot add one', '42501');
select tests.throws(format('select public.remove_lender_receipt(%L)', current_setting('t.r')), 'or remove one', 'P0002');
select tests.ok(jsonb_array_length(public.export_my_data() -> 'payments_received') = 0, 'or export one');

select pg_temp.act('a1');
select tests.ok((select count(*) from public.lender_loan_names) = 0, 'the typed name goes once they join');
select public.remove_lender_receipt(current_setting('t.r')::uuid);
select public.add_lender_receipt(current_setting('t.d')::uuid, current_date, 100, 0);
reset role;
insert into public.closed_accounts (user_id) values ('00000000-0000-0000-0000-0000000000a1');
select tests.ok((select count(*) from public.lender_receipts) + (select count(*) from public.lender_loan_names) = 0, 'gone when the account closes');
