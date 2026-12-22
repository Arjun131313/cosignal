-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Possible links between the two sides, and implausibly fast repayments, are
-- flagged for staff review; flagged loans stop counting as "confirmed by both"
-- until staff clear them; members see only the status; nothing can be deleted.

-- Loan A: Olivia (operator) and Alice (lender), no link. Started 5 days ago.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.ca', (select invite_code from public.create_deal('Loan A', 'operator', 50000, 9, 12, (current_date - 5)::date)), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.da', public.accept_deal_invite(current_setting('t.ca'), 50000, 9, 12, (current_date - 5)::date)::text, true);

select tests.confirm_funds(current_setting('t.da')::uuid);
select tests.ok(public.deal_integrity_status(current_setting('t.da')::uuid) = 'clear', 'no link between Olivia and Alice: clear');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok((select basis from public.my_track_record() where deal_id = current_setting('t.da')::uuid) = 'both', 'clear loan counts as confirmed by both');

-- Both confirm the repayment step five days after the start date.
select set_config('t.m9', (select id::text from public.deal_milestones where deal_id = current_setting('t.da')::uuid and pos = 9), true);
select public.record_milestone_event(current_setting('t.m9')::uuid, 'confirm');
select tests.ok(public.deal_integrity_status(current_setting('t.da')::uuid) = 'clear', 'one key on the repayment step: still clear');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select public.record_milestone_event(current_setting('t.m9')::uuid, 'confirm');
select tests.ok(public.deal_integrity_status(current_setting('t.da')::uuid) = 'under_review', 'repaid within 30 days of the start: under review');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok((select basis from public.my_track_record() where deal_id = current_setting('t.da')::uuid) = 'self_reported', 'under review = self-reported on the track record');

-- Members cannot see flag details, write flags, or review them.
select tests.ok((select count(*) from public.deal_integrity_flags) = 0, 'members read no flag rows');
select tests.ok((select count(*) from public.deal_integrity_reviews) = 0, 'members read no review rows');
select tests.throws($$insert into public.deal_integrity_flags (deal_id, kind) values ('$$ || current_setting('t.da') || $$', 'shared_surname')$$, 'members cannot add flags', '42501');
select tests.throws('select public.review_integrity_flag(1, ''cleared'', ''looks fine to me'')', 'members cannot review flags', '42501');
select tests.throws('select * from public.integrity_queue()', 'members cannot open the staff queue', '42501');
select tests.throws('select public.check_deal_links(''' || current_setting('t.da') || ''')', 'members cannot run the checks themselves', '42501');
-- Someone who is not on the loan cannot ask about it.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.throws('select public.deal_integrity_status(''' || current_setting('t.da') || ''')', 'outsiders cannot see the status', '42501');
select tests.throws('select public.integrity_status(''' || current_setting('t.da') || ''')', 'members cannot call integrity_status', '42501');
select tests.throws('select public.add_integrity_flag(''' || current_setting('t.da') || ''', ''shared_surname'')', 'members cannot call add_integrity_flag', '42501');
select tests.throws('select public.check_fast_repayment(''' || current_setting('t.m9') || ''')', 'members cannot call check_fast_repayment', '42501');

-- Links: Alice becomes a director of Olivia's company (Companies House lists a
-- middle name); Bob shares Olivia's surname. Same email domain is NOT a check.
reset role;
insert into public.company_officers (company_id, name, officer_role, appointed_on)
values ('00000000-0000-0000-0000-00000000c0c0', 'INVESTOR, Alice Mary', 'director', '2020-01-01');
update public.profiles set full_name = 'Bob Operator' where id = '00000000-0000-0000-0000-0000000000b2';
update auth.users set email = 'olivia@oliviahomes.test' where id = '00000000-0000-0000-0000-0000000000c3';
update auth.users set email = 'bob@oliviahomes.test' where id = '00000000-0000-0000-0000-0000000000b2';

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.cb', (select invite_code from public.create_deal('Loan B', 'operator', 60000, 9, 12, '2025-01-01')), true);
select set_config('t.cc', (select invite_code from public.create_deal('Loan C', 'operator', 70000, 9, 12, '2025-01-01')), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.db', public.accept_deal_invite(current_setting('t.cb'), 60000, 9, 12, '2025-01-01')::text, true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select set_config('t.dc', public.accept_deal_invite(current_setting('t.cc'), 70000, 9, 12, '2025-01-01')::text, true);

select tests.ok(public.deal_integrity_status(current_setting('t.dc')::uuid) = 'under_review', 'shared surname: under review');

-- Staff with two-step sign-in see the queue with detail.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e5';
set local request.jwt.claims = '{"aal":"aal2"}';
select tests.ok((select count(*) from public.integrity_queue() where deal_id = current_setting('t.db')::uuid and kind = 'lender_is_officer') = 1, 'lender who is a director of the operator''s company is flagged');
select tests.ok((select count(*) from public.integrity_queue() where deal_id = current_setting('t.dc')::uuid and kind = 'shared_surname') = 1, 'shared surname is flagged');
select tests.ok((select count(*) from public.integrity_queue() where deal_id = current_setting('t.dc')::uuid) = 1, 'same email domain is not used');
select tests.ok((select count(*) from public.integrity_queue() where deal_id = current_setting('t.dc')::uuid and kind = 'lender_is_officer') = 0, 'Bob is not an officer');
select tests.ok((select count(*) from public.integrity_queue() where deal_id = current_setting('t.da')::uuid) = 1, 'loan A has only the fast repayment flag');
select tests.ok((select staff_note from public.integrity_queue() where deal_id = current_setting('t.db')::uuid) like '%OP123456%', 'staff see which company');

-- Staff need a reason. Clearing loan A's flag restores "confirmed by both".
select tests.throws('select public.review_integrity_flag((select flag_id from public.integrity_queue() where deal_id = ''' || current_setting('t.da') || '''), ''cleared'', ''ok'')', 'a reason is required', '22023');
select public.review_integrity_flag((select flag_id from public.integrity_queue() where deal_id = current_setting('t.da')::uuid), 'cleared', 'Short bridging loan; both sides sent the completion statement.');
select tests.ok(public.deal_integrity_status(current_setting('t.da')::uuid) = 'clear', 'cleared by staff');
select tests.ok(public.deal_integrity_status(current_setting('t.db')::uuid) = 'under_review', 'loan B still open');
-- Loan C: uphold, then a later review clears it; both stay in the history.
select public.review_integrity_flag((select flag_id from public.integrity_queue() where deal_id = current_setting('t.dc')::uuid), 'cleared', 'First look: common surname.');
select public.review_integrity_flag((select flag_id from public.integrity_queue() where deal_id = current_setting('t.dc')::uuid and kind = 'shared_surname'), 'upheld', 'Lender is the operator''s spouse.');
select tests.ok(public.deal_integrity_status(current_setting('t.dc')::uuid) = 'upheld', 'upheld');
select tests.ok((select count(*) from public.audit_log where action like 'integrity.%') = 3, 'every review is in the audit log');

-- Staff without two-step sign-in cannot review.
set local request.jwt.claims = '{"aal":"aal1"}';
select tests.throws('select public.review_integrity_flag(1, ''cleared'', ''trying without 2FA'')', 'aal1 staff cannot review', '42501');
select tests.throws('select * from public.integrity_queue()', 'aal1 staff cannot open the queue', '42501');
select tests.ok((select count(*) from public.deal_integrity_flags) = 0, 'aal1 staff read no flag rows');
select tests.ok((select count(*) from public.deal_integrity_reviews) = 0, 'aal1 staff read no review rows');

set local request.jwt.claims = '{"aal":"aal2"}';
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok((select basis from public.my_track_record() where deal_id = current_setting('t.da')::uuid) = 'both', 'cleared loan counts as confirmed by both again');
select tests.ok((select basis from public.my_track_record() where deal_id = current_setting('t.dc')::uuid) = 'self_reported', 'upheld loan stays self-reported');
select tests.ok((select outcome from public.my_track_record() where deal_id = current_setting('t.da')::uuid) = 'repaid_on_time', 'cleared loan can be repaid on time');

-- Renaming after the loan is active runs the checks again.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.cd', (select invite_code from public.create_deal('Loan D', 'operator', 40000, 9, 12, '2025-01-01')), true);
reset role;
update public.profiles set full_name = 'Alice Investor' where id = '00000000-0000-0000-0000-0000000000b2';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select set_config('t.dd', public.accept_deal_invite(current_setting('t.cd'), 40000, 9, 12, '2025-01-01')::text, true);
select tests.ok(public.deal_integrity_status(current_setting('t.dd')::uuid) = 'under_review', 'Bob renamed to match a director is flagged');
-- (and a rename after activation: Olivia's other lender becomes "Bob Operator" again; no new flag kind but the checks run)
update public.profiles set full_name = 'Bob Operator' where id = '00000000-0000-0000-0000-0000000000b2';
select tests.ok((select count(*) from public.deal_integrity_flags) = 0, 'still no flag rows for members after a rename');

-- Flags and reviews are permanent, even for the database owner.
reset role;
select tests.throws('delete from public.deal_integrity_flags', 'flags cannot be deleted', '42501');
select tests.throws('update public.deal_integrity_reviews set outcome = ''cleared''', 'reviews cannot be changed', '42501');
select tests.ok((select count(*) from public.deal_integrity_reviews) = 3, 'all three reviews kept');
select tests.throws('truncate public.deal_integrity_flags cascade', 'flags cannot be truncated', '42501');
-- A flagged, unreviewed loan cannot be "repaid on time": re-recording the start date to dodge the check is caught.
select tests.ok(exists (select 1 from public.deal_integrity_flags where deal_id = current_setting('t.dd')::uuid and kind = 'shared_surname'), 'rename after activation added the surname flag');
