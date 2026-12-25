-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Share links: operators only, signed-in viewers only, rounded figures, no lender or title, can be turned off, never deleted.
select tests.approve('00000000-0000-0000-0000-0000000000b2', 'investor');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.c1', (select invite_code from public.create_deal('Loan at 12 Secret Road for Alice', 'operator', 62400, 9.5, 12, '2026-03-17')), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.confirm_funds(public.accept_deal_invite(current_setting('t.c1'), 62400, 9.5, 12, '2026-03-17'));
-- Only operators can make links.
select tests.throws('select * from public.create_track_record_share(''For Bob'')', 'investors cannot create links', '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.throws('select * from public.create_track_record_share('''')', 'label required', '22023');
select set_config('t.tok', (select token from public.create_track_record_share('For a prospective partner')), true);
select tests.ok(length(current_setting('t.tok')) = 32, 'token is 32 characters');
select tests.ok((select count(*) from public.track_record_shares) = 1, 'operator sees their link');
select tests.throws('select token_hash from public.track_record_shares', 'nobody reads token hashes', '42501');
select tests.throws('insert into public.track_record_shares (operator_id, token_hash, label) values (''00000000-0000-0000-0000-0000000000c3'', ''x'', ''y'')', 'no direct inserts', '42501');

-- Another member opens it: rounded amount, month dates, no title, no lender.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.ok((select count(*) from public.track_record_shares) = 0, 'others cannot list links');
select tests.ok((select amount_pounds from public.track_record_for_share(current_setting('t.tok'))) = 60000, 'amount rounded to nearest £5,000');
select tests.ok((select start_month from public.track_record_for_share(lower(current_setting('t.tok')))) = '2026-03-01', 'dates rounded to the month; token case-insensitive');
select tests.ok((select basis from public.track_record_for_share(current_setting('t.tok'))) = 'both', 'basis shown');
select tests.ok(not exists (
  select 1 from information_schema.routines r join information_schema.parameters p on p.specific_name = r.specific_name
  where r.routine_name = 'track_record_for_share' and p.parameter_mode = 'OUT' and p.parameter_name in ('title', 'investor_id', 'rate_pct', 'deal_id', 'lender_ref', 'terms_match')
), 'viewer output has no title, lender, lender number, per-loan terms check, rate or deal id');
select tests.ok((select repeat_lenders from public.track_record_for_share(current_setting('t.tok')) limit 1) = 0, 'repeat lenders given only as a total');
select tests.ok((select terms_differ from public.track_record_for_share(current_setting('t.tok')) limit 1) = 0, 'differing terms given only as a total');
select tests.throws('select * from public.track_record_for_share(''NOT-A-REAL-TOKEN'')', 'unknown link', 'P0002');
reset role;
select tests.ok((select count(*) from public.audit_log where action = 'track_record.viewed' and actor_id = '00000000-0000-0000-0000-0000000000b2') >= 1, 'views are logged');
set local role authenticated;

-- Signed-out visitors get nothing.
set local role anon;
select tests.throws(format('select * from public.track_record_for_share(%L)', current_setting('t.tok')), 'anon cannot open links', '42501');
set local role authenticated;

-- Operator sees view counts, turns the link off; it stops working and cannot be turned back on or deleted.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok((select views from public.my_track_record_share_views()) >= 1, 'operator sees how often it was opened');
select tests.ok(not exists (
  select 1 from information_schema.routines r join information_schema.parameters p on p.specific_name = r.specific_name
  where r.routine_name = 'my_track_record_share_views' and p.parameter_mode = 'OUT' and p.parameter_name like '%viewed_at%'
), 'operator does not see when a link was opened');
select public.revoke_track_record_share((select id from public.track_record_shares limit 1));
select tests.throws('select public.revoke_track_record_share((select id from public.track_record_shares limit 1))', 'cannot turn off twice', 'P0002');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.throws(format('select * from public.track_record_for_share(%L)', current_setting('t.tok')), 'turned-off link stops working', 'P0002');
reset role;
select tests.throws('update public.track_record_shares set revoked_at = null', 'cannot turn a link back on', '42501');
select tests.throws('delete from public.track_record_shares', 'links are never deleted', '42501');
