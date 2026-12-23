-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- What secures a loan, whether a matching charge is on the register, and company changes with no names.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
update public.profiles set full_name = 'Ines Lender' where id = '00000000-0000-0000-0000-0000000000a1';
delete from public.companies where owner_id = '00000000-0000-0000-0000-0000000000c3';
insert into public.companies (id, owner_id, company_number, name, status, source) values ('00000000-0000-0000-0000-00000000cc01', '00000000-0000-0000-0000-0000000000c3', 'ZZ000091', 'MADE UP LTD', 'active', 'companies_house');
create function pg_temp.read(charges jsonb, changes jsonb default '[]') returns void language sql as $$
  select public.save_company_read('00000000-0000-0000-0000-00000000cc01', jsonb_build_object('name', 'MADE UP LTD', 'status', 'active', 'sic_codes', '["68100"]'::jsonb, 'has_insolvency_history', false,
    'has_charges', true, 'accounts_overdue', false, 'source', 'companies_house', 'checked_at', now()), '[{"name":"SAMPLE, Morgan","officer_role":"director","matches_owner":false}]', charges, changes) $$;
set local role authenticated;
select pg_temp.act('c3');
select set_config('t.c', (select invite_code from public.create_deal('Secured loan', 'operator', 50000, 9, 12, (current_date - 100)::date)), true);
select pg_temp.act('a1');
select set_config('t.d', public.accept_deal_invite(current_setting('t.c'), 50000, 9, 12, (current_date - 100)::date)::text, true);

select tests.throws(format('select public.record_loan_security(%L, array[''none'', ''first_charge''], null)', current_setting('t.d')), 'none stands alone', '22023');
select tests.throws(format('select public.record_loan_security(%L, array[''personal_guarantee''], current_date)', current_setting('t.d')), 'a date needs a charge', '22023');
select tests.throws(format('select public.record_loan_security(%L, array[''first_charge''], current_date + 1)', current_setting('t.d')), 'not in the future', '22023');
select public.record_loan_security(current_setting('t.d')::uuid, array['personal_guarantee', 'first_charge', 'first_charge'], current_date - 100);
select public.record_loan_security(current_setting('t.d')::uuid, array['first_charge', 'personal_guarantee'], current_date - 100);
select tests.ok((select count(*) from public.loan_security) = 1, 'the same again adds nothing');
select pg_temp.act('c3', 'aal1');
select tests.throws(format('select public.record_loan_security(%L, array[''none''], null)', current_setting('t.d')), 'operators need two-step sign-in', '42501');
select pg_temp.act('b2');
select tests.throws(format('select public.record_loan_security(%L, array[''none''], null)', current_setting('t.d')), 'nobody else', '42501');
select tests.ok((select count(*) from public.loan_company_record(current_setting('t.d')::uuid)) + (select count(*) from public.loan_company_changes(current_setting('t.d')::uuid)) = 0, 'nobody else sees the check');
select tests.throws('select public.companies_to_watch(5)', 'server only', '42501');
select tests.throws('select public.save_company_read(null, ''{}'', ''[]'', ''[]'', ''[]'')', 'members cannot write a read', '42501');

-- The register: another lender's charge near the date, and this lender's own two days later.
reset role;
select pg_temp.read(jsonb_build_array(
  jsonb_build_object('charge_ref', 'A', 'status', 'outstanding', 'created_on', current_date - 100, 'persons_entitled', '["Somebody Else"]'::jsonb),
  jsonb_build_object('charge_ref', 'B', 'status', 'outstanding', 'created_on', current_date - 98, 'delivered_on', current_date - 90, 'persons_entitled', '["INES MARY LENDER"]'::jsonb),
  jsonb_build_object('charge_ref', 'C', 'status', 'fully-satisfied', 'created_on', current_date - 900)));
set local role authenticated;
select pg_temp.act('a1');
select tests.ok((select charge_on is null and found_created_on is null from public.loan_company_record(current_setting('t.d')::uuid)), 'one side''s date is not enough');
select tests.ok((select count(*) from public.company_charges) = 0, 'the lender cannot read the charges themselves');
select pg_temp.act('c3');
select public.record_loan_security(current_setting('t.d')::uuid, array['first_charge', 'personal_guarantee'], current_date - 100);
select pg_temp.act('a1');
select tests.ok((select found_created_on = current_date - 98 and lender_named and other_outstanding = 1 and charges_read and not watching from public.loan_company_record(current_setting('t.d')::uuid)), 'their own charge is preferred, and others are only counted');

-- One side cannot switch the check off by clearing the date, and a second company is shown beside the first, not instead.
select pg_temp.act('c3');
select public.record_loan_security(current_setting('t.d')::uuid, array['none'], null);
select pg_temp.act('a1');
select tests.ok((select date_changed and found_created_on = current_date - 98 from public.loan_company_record(current_setting('t.d')::uuid)), 'the agreed date still counts');
reset role;
insert into public.companies (owner_id, company_number, name, status, source, checked_at) values ('00000000-0000-0000-0000-0000000000c3', 'ZZ000092', 'CLEAN LTD', 'active', 'companies_house', now() + interval '1 minute');
set local role authenticated;
select pg_temp.act('a1');
select tests.ok((select count(*) = 2 and count(found_created_on) = 1 and sum(other_outstanding) = 1 from public.loan_company_record(current_setting('t.d')::uuid)), 'both companies are shown');
reset role;
delete from public.companies where company_number = 'ZZ000092';
select tests.ok((select count(*) from public.notifications where kind = 'company_changed') = 1, 'the lender is told a company was unlinked');
delete from public.notifications where kind = 'company_changed';

-- Changes: kept, with alerts only while the switch is on.
reset role;
select pg_temp.read('[]', '[{"kind":"charge_added","happened_on":"2026-12-01"}]');
select tests.ok((select count(*) from public.notifications where kind = 'company_changed') = 0, 'no alert while switched off');
select tests.ok((select count(*) from public.companies_to_watch(5)) = 0, 'nothing is read on a timer while switched off');
update public.platform_switches set enabled = true where key = 'company_watch';
select pg_temp.read('[]', '[{"kind":"status_changed","detail":"liquidation"}]');
select pg_temp.read('[]', '[{"kind":"accounts_overdue"}]');
select tests.ok((select count(*) from public.notifications where kind = 'company_changed') = 1 and (select count(*) from public.notifications where kind = 'my_company_changed') = 1, 'one unread alert each');
select tests.ok((select count(*) from public.companies_to_watch(5)) = 0, 'read today already');
update public.companies set checked_at = now() - interval '2 days' where company_number = 'ZZ000091';
select tests.ok((select count(*) from public.companies_to_watch(5)) = 1, 'read again the next day');
select tests.ok((select count(*) from public.companies_to_watch(5)) = 0, 'one that failed waits its turn');
delete from public.companies where company_number = 'ZZ000091';
set local role authenticated;
select pg_temp.act('a1');
select tests.ok((select count(*) from public.loan_company_changes(current_setting('t.d')::uuid) where kind not in ('linked', 'unlinked')) = 3, 'unlinking the company does not hide what changed');
select tests.ok((select count(*) from public.loan_company_changes(current_setting('t.d')::uuid) where kind = 'unlinked' and company_number = 'ZZ000091') = 1, 'and is itself on the record');
select tests.ok(jsonb_array_length(public.export_my_data() -> 'loan_security') = 3, 'in a copy of your data');
reset role;
select tests.throws('update public.loan_security set kinds = array[''none''], charge_on = null', 'never edited', '42501');
select public.erase_loan_record(current_setting('t.d')::uuid);
select tests.ok((select count(*) from public.loan_security) = 0, 'goes with the loan record');
