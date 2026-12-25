-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Reviews hidden until both are in or 30 days pass; a pause reaches the other side; settled disputes stay; the activity log; two deletion periods.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
create function pg_temp.scores(side text, n text default '4') returns jsonb language sql as $$
  select jsonb_object_agg(k, n::jsonb) from unnest(case side when 'investor' then array['communication', 'transparency', 'professionalism', 'accurate_reporting', 'kept_to_terms', 'repaid_on_time']
    else array['reliability', 'communication', 'professionalism', 'timeliness', 'kept_commitments'] end) k $$;
create function pg_temp.kinds(who text) returns text language sql security definer as $$ select string_agg(n.kind, ',' order by n.id) from public.notifications n where n.user_id = ('00000000-0000-0000-0000-0000000000' || who)::uuid and n.kind ~ '^(review|other_side)' $$;
grant execute on function pg_temp.act(text, text), pg_temp.scores(text, text), pg_temp.kinds(text) to public;

create function pg_temp.repaid_loan(name text) returns uuid language plpgsql as $$
declare code text; d uuid; m uuid;
begin
  perform pg_temp.act('c3');
  select invite_code into code from public.create_deal(name, 'operator', 50000, 9, 12, (current_date - 200)::date);
  perform pg_temp.act('a1', 'aal1');
  d := public.accept_deal_invite(code, 50000, 9, 12, (current_date - 200)::date);
  select id into m from public.deal_milestones where deal_id = d and pos = 9;
  perform tests.confirm_funds(d);
  perform public.record_milestone_event(m, 'confirm');
  perform pg_temp.act('c3');
  perform public.record_milestone_event(m, 'confirm');
  return d;
end $$;
grant execute on function pg_temp.repaid_loan(text) to public;
select tests.approve('00000000-0000-0000-0000-0000000000b2', 'investor');
set local role authenticated;
select set_config('t.d', pg_temp.repaid_loan('Loan R')::text, true), set_config('t.e', pg_temp.repaid_loan('Loan S')::text, true);

-- Scores: every point for that side, whole numbers 1 to 5, nothing else.
select pg_temp.act('a1', 'aal1');
select tests.throws(format('select public.write_deal_review(%L, 2, ''Repaid in the end, but updates were slow.'', null)', current_setting('t.d')), 'scores needed', '22023');
select tests.throws(format('select public.write_deal_review(%L, 2, ''Repaid in the end, but updates were slow.'', pg_temp.scores(''operator''))', current_setting('t.d')), 'the points for the other side are refused', '22023');
select tests.throws(format('select public.write_deal_review(%L, 2, ''Repaid in the end, but updates were slow.'', pg_temp.scores(''investor'', ''6''))', current_setting('t.d')), 'out of range', '22023');
select tests.throws(format('select public.write_deal_review(%L, 2, ''Repaid in the end, but updates were slow.'', pg_temp.scores(''investor'', ''"5"''))', current_setting('t.d')), 'numbers, not text', '22023');
select tests.throws(format('select public.write_deal_review(%L, 2, ''Repaid in the end, but updates were slow.'', pg_temp.scores(''investor'') || ''{"extra": 1}'')', current_setting('t.d')), 'no extra points', '22023');
select public.write_deal_review(current_setting('t.d')::uuid, 2, 'Repaid in the end, but updates were slow.', pg_temp.scores('investor'));
select tests.ok((select count(*) from public.deal_reviews) = 1, 'the writer sees their own');
select set_config('t.r', (select id::text from public.deal_reviews), true);

-- Hidden from the other side by every route, though they are told one is waiting.
select pg_temp.act('c3');
select tests.ok((select count(*) from public.deal_reviews) = 0, 'hidden in the table');
select tests.ok((select count(*) from public.operator_reviews('00000000-0000-0000-0000-0000000000c3')) = 0, 'hidden from the profile, even their own');
select tests.ok(public.export_my_data()::text not like '%updates were slow%', 'hidden in their data copy');
select tests.throws(format('select public.reply_to_review(%L, ''Fair point, thank you.'')', current_setting('t.r')), 'no reply to a hidden review', '22023');
select tests.throws(format('select public.report_update_or_review(''review'', %L, ''fishing for words'')', current_setting('t.r')), 'a report cannot find it', 'P0002');
select tests.ok((select written_by = 'investor' and opens_at > now() + interval '29 days' from public.review_waiting(current_setting('t.d')::uuid)), 'told that one is waiting, and until when');
select tests.ok(pg_temp.kinds('c3') = 'review_waiting', 'alerted without the rating');
select tests.throws(format('select public.reviews_open(%L)', current_setting('t.d')), 'internal function closed', '42501');
select pg_temp.act('b2');
select tests.ok((select count(*) from public.review_waiting(current_setting('t.d')::uuid)) = 0 and not public.can_read_reviews(current_setting('t.d')::uuid), 'strangers learn nothing');

-- Both in: both open at once.
select pg_temp.act('c3');
select public.write_deal_review(current_setting('t.d')::uuid, 5, 'Clear and quick to answer all the way through.', pg_temp.scores('operator'));
select tests.ok((select count(*) from public.deal_reviews) = 2 and not exists (select 1 from public.deal_reviews where written_after_opening), 'both open, both written blind');
select tests.ok((select (scores ->> 'repaid_on_time')::int = 4 from public.operator_reviews('00000000-0000-0000-0000-0000000000c3')), 'scores shown with the review');
select tests.ok(public.export_my_data()::text like '%updates were slow%', 'now in their data copy');
select tests.ok((select count(*) from public.review_waiting(current_setting('t.d')::uuid)) = 0, 'nothing waiting');
select public.reply_to_review(current_setting('t.r')::uuid, 'Fair point, thank you.');
select pg_temp.act('a1', 'aal1');
select tests.ok(pg_temp.kinds('a1') = 'review_received', 'the first writer is told');
reset role;
select tests.throws('update public.deal_reviews set scores = null', 'scores cannot change', '42501');

-- Only one written: opens after 30 days, and a later one says so.
set local role authenticated;
select pg_temp.act('c3');
select public.write_deal_review(current_setting('t.e')::uuid, 3, 'Fine overall, but slow to sign the papers.', pg_temp.scores('operator'));
reset role;
alter table public.deal_reviews disable trigger user;
update public.deal_reviews set created_at = now() - interval '29 days' where deal_id = current_setting('t.e')::uuid;
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok((select count(*) from public.deal_reviews where deal_id = current_setting('t.e')::uuid) = 0, 'still hidden on day 29');
reset role;
update public.deal_reviews set created_at = now() - interval '30 days' where deal_id = current_setting('t.e')::uuid;
alter table public.deal_reviews enable trigger user;
set local role authenticated;
select tests.ok((select count(*) from public.deal_reviews where deal_id = current_setting('t.e')::uuid) = 1, 'open after 30 days');
select public.write_deal_review(current_setting('t.e')::uuid, 1, 'I have a very different view of how it went.', pg_temp.scores('investor', '1'));
select tests.ok((select written_after_opening from public.deal_reviews where deal_id = current_setting('t.e')::uuid and written_by = 'investor'), 'marked as written after reading');

-- A dispute that was settled stays on the record.
select public.record_milestone_event((select id from public.deal_milestones where deal_id = current_setting('t.e')::uuid and pos = 7), 'dispute', 'Not finished (fictional).');
select pg_temp.act('c3');
select tests.ok((select disputed and not dispute_settled from public.my_track_record() where deal_id = current_setting('t.e')::uuid), 'disputed now');
select set_config('t.link', (select token from public.create_track_record_share('For a lender', false)), true);
select pg_temp.act('a1', 'aal1');
select public.record_milestone_event((select id from public.deal_milestones where deal_id = current_setting('t.e')::uuid and pos = 7), 'confirm');
select pg_temp.act('c3');
select public.record_milestone_event((select id from public.deal_milestones where deal_id = current_setting('t.e')::uuid and pos = 7), 'confirm');
select tests.ok((select not disputed and dispute_settled from public.my_track_record() where deal_id = current_setting('t.e')::uuid), 'settled, and still shown');
select tests.ok((select not dispute_settled from public.my_track_record() where deal_id = current_setting('t.d')::uuid), 'a loan never disputed says nothing');
select pg_temp.act('b2');
select tests.ok((select count(*) from public.track_record_for_share(current_setting('t.link')) where dispute_settled) = 1, 'a viewer sees it too');
select tests.throws('select * from public.track_record_loans(''00000000-0000-0000-0000-0000000000c3'')', 'internal function still closed', '42501');

-- A pause: the other side is told once for each loan, never why.
select pg_temp.act('a1', 'aal1');
select tests.ok(not public.other_side_paused(current_setting('t.d')::uuid), 'not paused');
select pg_temp.act('d4');
select public.suspend_member('00000000-0000-0000-0000-0000000000c3', 'Secret reason (fictional).');
select pg_temp.act('a1', 'aal1');
select tests.ok(public.other_side_paused(current_setting('t.d')::uuid), 'paused');
select tests.ok((select count(*) from public.notifications where kind = 'other_side_paused' and target_id in (current_setting('t.d')::uuid, current_setting('t.e')::uuid)) = 2, 'told for each loan');
select tests.ok(public.export_my_data()::text not like '%Secret reason%', 'never the reason');
select pg_temp.act('b2');
select tests.ok(not public.other_side_paused(current_setting('t.d')::uuid), 'strangers learn nothing');
select pg_temp.act('d4');
select public.lift_suspension('00000000-0000-0000-0000-0000000000c3', 'Looked into it (fictional).');
select pg_temp.act('a1', 'aal1');
select tests.ok(not public.other_side_paused(current_setting('t.d')::uuid) and (select count(*) from public.notifications where kind = 'other_side_back') = 2, 'told when it opens again');

-- The activity log: administrators only, staff named, members not, and reading it is logged.
select tests.throws('select * from public.staff_activity()', 'members cannot read it', '42501');
select pg_temp.act('e5');
select tests.throws('select * from public.staff_activity()', 'reviewers cannot read it', '42501');
select pg_temp.act('d4', 'aal1');
select tests.throws('select * from public.staff_activity()', 'needs two-step sign-in', '42501');
select pg_temp.act('d4');
select tests.ok((select by_staff and staff_name is not null and reason = 'Secret reason (fictional).' from public.staff_activity() where action = 'member.suspended'), 'staff named, with the reason');
select tests.ok(not exists (select 1 from public.staff_activity() where not by_staff and staff_name is not null) and exists (select 1 from public.staff_activity() where not by_staff), 'members are not named');
select tests.ok(not exists (select 1 from public.staff_activity(null, true) where not by_staff), 'staff only');
select tests.ok((select max(id) from public.staff_activity(100)) < 100 or not exists (select 1 from public.staff_activity(100)), 'older pages');
select tests.ok(exists (select 1 from public.audit_log where action = 'staff.activity_opened'), 'reading it is logged');

-- Deletion periods: off, and only answered ones ever go.
select pg_temp.act('a1', 'aal1');
select public.ask_for_help('account', 'A question (fictional).'), public.ask_for_help('account', 'Not answered (fictional).'), public.ask_for_help('complaint', 'A complaint (fictional).');
reset role;
select tests.ok((select count(*) from public.retention_periods where kind in ('help_questions', 'complaints') and not enabled) = 2, 'both off');
update public.help_requests set answer = 'Answered (fictional).', answered_at = now() - interval '3 years', created_at = now() - interval '4 years' where body not like 'Not answered%';
update public.help_requests set created_at = now() - interval '4 years' where body like 'Not answered%';
select public.run_retention();
select tests.ok((select count(*) from public.help_requests) = 3, 'nothing goes while they are off');
update public.retention_periods set enabled = true where kind in ('help_questions', 'complaints');
select public.run_retention();
select tests.ok((select string_agg(body, ',' order by body) from public.help_requests) = 'A complaint (fictional).,Not answered (fictional).', 'the old answered question goes; the complaint and the open question stay');
