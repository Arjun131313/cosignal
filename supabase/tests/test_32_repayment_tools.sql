-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Repayment tools: each side sees only their own loans, due dates from their own terms, and the month's history.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.c1', (select invite_code from public.create_deal('Repay 1', 'operator', 60000, 9.5, 12, '2024-01-15')), true);
select set_config('t.c2', (select invite_code from public.create_deal('Repay 2', 'operator', 42000, 8, 24, '2026-06-01')), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.d1', public.accept_deal_invite(current_setting('t.c1'), 60000, 9.5, 12, '2024-01-15')::text, true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select set_config('t.d2', public.accept_deal_invite(current_setting('t.c2'), 40000, 8, 18, '2026-06-01')::text, true);

-- Step 1 confirmed by both on loan 1; a delay on step 9.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.m1', (select id::text from public.deal_milestones where deal_id = current_setting('t.d1')::uuid and pos = 1), true);
select set_config('t.m9', (select id::text from public.deal_milestones where deal_id = current_setting('t.d1')::uuid and pos = 9), true);
select public.record_milestone_event(current_setting('t.m1')::uuid, 'confirm');
select public.record_milestone_event(current_setting('t.m9')::uuid, 'delay', 'Sale delayed (fictional)');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select public.record_milestone_event(current_setting('t.m1')::uuid, 'confirm');

-- Operator sees both loans, as the operator.
select tests.ok((select count(*) from public.my_repayments()) = 2, 'operator sees both loans');
select tests.ok((select bool_and(my_side = 'operator') from public.my_repayments()), 'operator side');
select tests.ok((select outcome from public.my_repayments() where deal_id = current_setting('t.d1')::uuid) = 'overdue', 'past due and not repaid = overdue');
select tests.ok((select next_step_pos from public.my_repayments() where deal_id = current_setting('t.d1')::uuid) = 2, 'next step skips the one confirmed by both');
select tests.ok((select delay_reported from public.my_repayments() where deal_id = current_setting('t.d1')::uuid), 'delay shown');
select tests.ok((select due_on from public.my_repayments() where deal_id = current_setting('t.d2')::uuid) = '2028-06-01', 'operator due date from operator terms');
select tests.ok((select terms_match from public.my_repayments() where deal_id = current_setting('t.d2')::uuid) = false, 'differing terms flagged');
select tests.ok(not exists (
  select 1 from information_schema.routines r join information_schema.parameters p on p.specific_name = r.specific_name
  where r.routine_name in ('my_repayments', 'my_monthly_report') and p.parameter_mode = 'OUT' and p.parameter_name in ('rate_pct', 'investor_id', 'operator_id')
), 'no rates or the other party''s id');

-- Each lender sees only their own loan, with their own due date.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.ok((select count(*) from public.my_repayments()) = 1, 'lender sees only their loan');
select tests.ok((select due_on from public.my_repayments()) = '2027-12-01', 'lender due date from lender terms');
select tests.ok((select my_side from public.my_repayments()) = 'investor', 'lender side');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f6';
select tests.ok((select count(*) from public.my_repayments()) = 0, 'a member with no loans sees nothing');
select tests.ok((select count(*) from public.my_monthly_report(current_date)) = 0, 'and no report rows');

-- Monthly report: this month's events on my loans only.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok((select count(*) from public.my_monthly_report(current_date)) = 3, 'three things recorded this month on loan 1');
select tests.ok((select count(*) from public.my_monthly_report((current_date - interval '1 month')::date)) = 0, 'nothing last month');
select tests.ok((select note from public.my_monthly_report(current_date) where kind = 'delay') = 'Sale delayed (fictional)', 'delay note included');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.ok((select count(*) from public.my_monthly_report(current_date)) = 0, 'another lender sees none of it');

set local role anon;
select tests.throws('select * from public.my_repayments()', 'signed-out visitors cannot call it', '42501');
