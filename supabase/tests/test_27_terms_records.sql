-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Each side records its own terms; corrections add a row and keep the old one.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.code', (select invite_code from public.create_deal('Loan E', 'operator', 25000, 9.5, 12, '2027-03-03')), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.deal', public.accept_deal_invite(current_setting('t.code'), 20000, 9.5, 12, '2027-03-03')::text, true);
select tests.ok((select count(*) from public.deal_terms where deal_id = current_setting('t.deal')::uuid) = 2, 'one record per side');
select tests.ok((select amount_pounds from public.deal_terms where party = 'investor') = 20000, 'investor''s own amount kept as typed');
select tests.throws('insert into public.deal_terms (deal_id, party, recorded_by, amount_pounds, rate_pct, term_months, start_on) select id, ''operator'', ''00000000-0000-0000-0000-0000000000a1'', 1, 1, 1, ''2027-01-01'' from public.deals', 'cannot write terms directly', '42501');
select public.record_deal_terms(current_setting('t.deal')::uuid, 25000, 9.5, 12, '2027-03-03');
select tests.ok((select count(*) from public.deal_terms where party = 'investor') = 2, 'correction adds a row');
select tests.ok((select amount_pounds from public.deal_terms where party = 'investor' order by id desc limit 1) = 25000, 'latest row is the correction');
select tests.ok((select recorded_by from public.deal_terms where party = 'investor' order by id desc limit 1) = '00000000-0000-0000-0000-0000000000a1', 'recorded by the signed-in member');
