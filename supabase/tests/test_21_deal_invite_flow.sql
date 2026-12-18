-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- An operator starts a loan record, an investor joins it with the one-time code.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3'; -- olivia, operator
select set_config('t.code', (select invite_code from public.create_deal('Bridging loan, ZZ1 Test Street', 'operator', 25000, 9.5, 12, '2027-03-03')), true);
select set_config('t.deal', (select id::text from public.deals limit 1), true);
select tests.ok(current_setting('t.code') ~ '^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$', 'invite code has the agreed format');
select tests.ok((select status from public.deals where id = current_setting('t.deal')::uuid) = 'invited', 'new deal is waiting for the other party');
select tests.ok((select count(*) from public.deal_milestones where deal_id = current_setting('t.deal')::uuid) = 10, 'ten standard milestones created');
reset role;
select tests.ok((select invite_code_hash from public.deals where id = current_setting('t.deal')::uuid) = public.invite_code_hash(current_setting('t.code')), 'code stored only as a hash');
set local role authenticated;
select tests.throws(format('select public.accept_deal_invite(%L, 25000, 9.5, 12, ''2027-03-03'')', current_setting('t.code')), 'creator cannot accept own invite', '42501');
-- Alice cannot see it before accepting.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok((select count(*) from public.deals) = 0, 'invitee cannot see the deal before accepting');
select tests.throws('select public.accept_deal_invite(''0000-0000-0000-0000'', 25000, 9.5, 12, ''2027-03-03'')', 'wrong code rejected', 'P0002');
-- Nina has no roles, so she cannot join.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f6';
select tests.throws(format('select public.accept_deal_invite(%L, 25000, 9.5, 12, ''2027-03-03'')', current_setting('t.code')), 'member without investor role cannot join', '42501');
-- Alice joins, typing the code in lower case with spaces.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok(public.accept_deal_invite(lower(replace(current_setting('t.code'), '-', ' ')), 25000, 9.5, 12, '2027-03-03') = current_setting('t.deal')::uuid, 'invitee accepts with the code');
select tests.ok((select status from public.deals where id = current_setting('t.deal')::uuid) = 'active', 'deal is active');
select tests.ok((select counterparty_name from public.my_deals where id = current_setting('t.deal')::uuid) = 'Olivia Operator', 'investor sees operator name');
select tests.ok((select my_side from public.my_deals where id = current_setting('t.deal')::uuid) = 'investor', 'investor side recorded');
reset role;
select tests.ok((select invite_code_hash is null from public.deals where id = current_setting('t.deal')::uuid), 'code cleared after use');
set local role authenticated;
-- The code cannot be used twice.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.throws(format('select public.accept_deal_invite(%L, 25000, 9.5, 12, ''2027-03-03'')', current_setting('t.code')), 'used code cannot be reused', 'P0002');
select tests.ok((select count(*) from public.deals) = 0, 'another investor cannot see the deal');
select tests.ok((select count(*) from public.my_deals) = 0, 'another investor has no deals listed');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok((select counterparty_name from public.my_deals where id = current_setting('t.deal')::uuid) = 'Alice Investor', 'operator sees investor name');
-- Nobody can write deals directly.
select tests.throws('insert into public.deals (title, created_by, creator_side, operator_id) values (''x'', ''00000000-0000-0000-0000-0000000000c3'', ''operator'', ''00000000-0000-0000-0000-0000000000c3'')', 'no direct insert', '42501');
select tests.throws(format('update public.deals set title = ''changed'' where id = %L', current_setting('t.deal')), 'no direct update', '42501');
select tests.throws(format('delete from public.deals where id = %L', current_setting('t.deal')), 'no direct delete', '42501');
