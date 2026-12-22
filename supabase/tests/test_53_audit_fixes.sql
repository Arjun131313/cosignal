-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Name changes reach the other side; both sides see one outcome; "both" needs the funds step; dates, role and codes.
select set_config('t.op', '00000000-0000-0000-0000-0000000000c3', true), set_config('t.inv', '00000000-0000-0000-0000-0000000000a1', true), set_config('t.out', '00000000-0000-0000-0000-0000000000b2', true);
set local role authenticated;

-- Dates.
select set_config('request.jwt.claim.sub', current_setting('t.op'), true);
select tests.throws('select public.create_deal(''Slip'', ''operator'', 25000, 9, 12, ''1026-03-03'')', 'a mistyped year is refused', '22023');
select tests.throws('select public.create_deal(''Slip'', ''operator'', 25000, 9, 12, ''2206-03-03'')', 'a far future year is refused', '22023');

-- A replaced code: the old one stops, the new one joins.
select set_config('t.d', deal_id::text, true), set_config('t.old', invite_code, true) from public.create_deal('Renewed', 'operator', 25000, 9, 12, '2026-03-03');
select set_config('t.new', public.renew_deal_invite(current_setting('t.d')::uuid), true);
select set_config('request.jwt.claim.sub', current_setting('t.inv'), true);
select tests.throws(format('select public.renew_deal_invite(%L)', current_setting('t.d')), 'only the person who started it', 'P0002');
select tests.throws(format('select public.accept_deal_invite(%L, 25000, 9, 12, ''2026-03-03'')', current_setting('t.old')), 'the old code stops', 'P0002');
select public.accept_deal_invite(current_setting('t.new'), 25000, 9, 12, '2026-03-03');
select set_config('request.jwt.claim.sub', current_setting('t.op'), true);
select tests.throws(format('select public.renew_deal_invite(%L)', current_setting('t.d')), 'not once joined', 'P0002');

-- "Both" needs the funds step from each side.
select tests.ok((select basis from public.my_track_record() where deal_id = current_setting('t.d')::uuid) = 'self_reported', 'terms alone are not enough');
select public.record_milestone_event((select id from public.my_milestone_states() where deal_id = current_setting('t.d')::uuid and pos = 5), 'confirm');
select tests.ok((select basis from public.my_track_record() where deal_id = current_setting('t.d')::uuid) = 'self_reported', 'one side is not enough');
select set_config('request.jwt.claim.sub', current_setting('t.inv'), true);
select public.record_milestone_event((select id from public.my_milestone_states() where deal_id = current_setting('t.d')::uuid and pos = 5), 'confirm');
select set_config('request.jwt.claim.sub', current_setting('t.op'), true);
select tests.ok((select basis from public.my_track_record() where deal_id = current_setting('t.d')::uuid) = 'both', 'both confirmed the funds');
select tests.ok((select count(*) from public.my_milestone_states() where deal_id = current_setting('t.d')::uuid) = 10, 'every step in one call');

-- The operator role stays.
delete from public.member_roles where user_id = current_setting('t.op')::uuid and role = 'operator';
select tests.ok(exists (select 1 from public.member_roles where user_id = current_setting('t.op')::uuid and role = 'operator'), 'the operator role stays with loan records');

-- Names.
update public.profiles set full_name = 'Olivia Renamed' where id = current_setting('t.op')::uuid;
update public.profiles set full_name = 'Olivia Again' where id = current_setting('t.op')::uuid;
select tests.throws('select * from public.name_changes', 'nobody reads the table', '42501');
select set_config('request.jwt.claim.sub', current_setting('t.inv'), true);
select tests.ok((select count(*) from public.deal_name_changes(current_setting('t.d')::uuid) where party = 'operator') = 2, 'the lender sees both changes');
select tests.ok((select count(*) from public.notifications where kind = 'loan_name_changed') = 1, 'one unread alert');
select set_config('request.jwt.claim.sub', current_setting('t.out'), true);
select tests.ok((select count(*) from public.deal_name_changes(current_setting('t.d')::uuid)) = 0, 'an outsider sees none');
select tests.ok((select count(*) from public.my_milestone_states() where deal_id = current_setting('t.d')::uuid) = 0, 'or any steps');
select set_config('request.jwt.claim.sub', current_setting('t.op'), true);
select tests.ok(jsonb_array_length(public.export_my_data() -> 'earlier_names') = 2, 'in the data copy');

-- A name used before joining is not shown; the operator's, on the invitation, is.
reset role;
alter table public.deals disable trigger user;
update public.deals set accepted_at = created_at + interval '2 hours' where id = current_setting('t.d')::uuid;
insert into public.name_changes (user_id, old_name, new_name, changed_at)
  select u::uuid, 'Before joining', 'Later', now() + interval '1 hour' from unnest(array[current_setting('t.op'), current_setting('t.inv')]) u;
set local role authenticated;
select tests.ok((select count(*) from public.deal_name_changes(current_setting('t.d')::uuid) where party = 'investor') = 0, 'a name used before joining stays private');
select tests.ok((select count(*) from public.deal_name_changes(current_setting('t.d')::uuid) where party = 'operator' and old_name = 'Before joining') = 1, 'the name on the invitation is followed');
reset role;
update public.deals set accepted_at = created_at where id = current_setting('t.d')::uuid;
alter table public.deals enable trigger user;
set local role authenticated;

-- One outcome for both sides while under review.
select public.record_milestone_event((select id from public.my_milestone_states() where deal_id = current_setting('t.d')::uuid and pos = 9), 'confirm');
select set_config('request.jwt.claim.sub', current_setting('t.inv'), true);
select public.record_milestone_event((select id from public.my_milestone_states() where deal_id = current_setting('t.d')::uuid and pos = 9), 'confirm');
reset role;
insert into public.deal_integrity_flags (deal_id, kind) select current_setting('t.d')::uuid, 'fast_repayment'
 where not exists (select 1 from public.deal_integrity_flags where deal_id = current_setting('t.d')::uuid);
set local role authenticated;
select tests.ok((select outcome from public.my_repayments() where deal_id = current_setting('t.d')::uuid) = 'repaid', 'the lender is not told "on time" during a review');
select set_config('request.jwt.claim.sub', current_setting('t.op'), true);
select tests.ok((select outcome from public.my_track_record() where deal_id = current_setting('t.d')::uuid) = 'repaid', 'nor the track record');

-- Permanent until the account closes.
reset role;
select tests.throws('delete from public.name_changes', 'the history cannot be deleted', '42501');
select public.close_account(current_setting('t.op')::uuid);
select tests.ok((select count(*) from public.name_changes where user_id = current_setting('t.op')::uuid) = 0, 'closing removes it, and "Former member" is not recorded');
