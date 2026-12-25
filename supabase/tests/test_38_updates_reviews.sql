-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Updates are the operator's, corrected but never edited; reviews come only from a loan both confirmed as repaid.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
select tests.approve('00000000-0000-0000-0000-0000000000b2', 'investor'), tests.approve('00000000-0000-0000-0000-0000000000c3', 'operator');
set local role authenticated;
select pg_temp.act('c3');
select set_config('t.c', (select invite_code from public.create_deal('Loan U', 'operator', 50000, 9, 12, (current_date - 200)::date)), true);
select pg_temp.act('a1', 'aal1');
select set_config('t.d', public.accept_deal_invite(current_setting('t.c'), 50000, 9, 12, (current_date - 200)::date)::text, true);

-- Updates
select tests.throws(format('select public.post_deal_update(%L, 10, 0, ''The investor cannot write this one.'')', current_setting('t.d')), 'investor cannot post', '42501');
select pg_temp.act('c3', 'aal1');
select tests.throws(format('select public.post_deal_update(%L, 10, 0, ''No second step on this session.'')', current_setting('t.d')), 'needs two-step sign-in', '42501');
select pg_temp.act('c3');
select tests.throws(format('select public.post_deal_update(%L, 10, 0, ''Short'')', current_setting('t.d')), 'too short', '22023');
select set_config('t.u', public.post_deal_update(current_setting('t.d')::uuid, 40, 2, 'Roof is on; windows are two months late.')::text, true);
select tests.throws(format('select public.post_deal_update(%L, 30, 0, ''Going backwards is not allowed.'')', current_setting('t.d')), 'progress cannot go backwards', '22023');
select public.correct_deal_update(current_setting('t.u')::uuid, 'The windows are three months late.');
select tests.throws('update public.deal_updates set delay_months = 0', 'operator cannot edit', '42501');
select tests.throws('delete from public.deal_updates', 'operator cannot delete', '42501');
select pg_temp.act('a1', 'aal1');
select tests.ok((select count(*) from public.deal_updates) = 2, 'investor reads both');
select tests.throws(format('select public.correct_deal_update(%L, ''Investor correcting this'')', current_setting('t.u')), 'investor cannot correct', '42501');
select pg_temp.act('b2');
select tests.ok((select count(*) from public.deal_updates) = 0, 'outsiders read none');
select tests.throws(format('select public.report_update_or_review(''update'', %L, ''nosy report'')', current_setting('t.u')), 'outsiders cannot report', 'P0002');
reset role;
select tests.throws('update public.deal_updates set percent_done = 100 where corrects is null', 'not even the owner of the table can change figures', '42501');
set local role authenticated;

-- Staff can blank wording after a report; the delay stays.
select pg_temp.act('a1', 'aal1');
select public.report_update_or_review('update', current_setting('t.u')::uuid, 'Names a neighbour (fictional).');
select pg_temp.act('d4');
select tests.ok((select quoted like 'Roof is on%' from public.content_reports), 'staff see the words reported');
select public.decide_report((select id from public.content_reports), 'removed', 'Personal details (fictional).');
select pg_temp.act('a1', 'aal1');
select tests.ok((select body = '' and removed_at is not null and delay_months = 2 and percent_done = 40 from public.deal_updates where id = current_setting('t.u')::uuid), 'wording gone, delay kept');

-- Reviews: only after both confirm repayment, once each.
select tests.ok(not public.can_review_deal(current_setting('t.d')::uuid), 'not before repayment');
select tests.throws(format('select public.write_deal_review(%L, 5, ''Everything went well and was on time.'', ''{"communication":2,"transparency":3,"professionalism":3,"accurate_reporting":2,"kept_to_terms":4,"repaid_on_time":4}'')', current_setting('t.d')), 'too early', '22023');
select set_config('t.m', (select id::text from public.deal_milestones where deal_id = current_setting('t.d')::uuid and pos = 9), true);
select tests.confirm_funds(current_setting('t.d')::uuid);
select public.record_milestone_event(current_setting('t.m')::uuid, 'confirm');
select tests.ok(not public.can_review_deal(current_setting('t.d')::uuid), 'not on one key');
select pg_temp.act('c3');
select public.record_milestone_event(current_setting('t.m')::uuid, 'confirm');
select pg_temp.act('a1', 'aal1');
select tests.ok(public.can_review_deal(current_setting('t.d')::uuid), 'open to both now');
select public.write_deal_review(current_setting('t.d')::uuid, 2, 'Repaid in the end, but updates were slow to come.', '{"communication":2,"transparency":3,"professionalism":3,"accurate_reporting":2,"kept_to_terms":4,"repaid_on_time":4}');
select tests.throws(format('select public.write_deal_review(%L, 5, ''Changing my mind about all of this.'', ''{"communication":2,"transparency":3,"professionalism":3,"accurate_reporting":2,"kept_to_terms":4,"repaid_on_time":4}'')', current_setting('t.d')), 'one review each', '22023');
select set_config('t.r', (select id::text from public.deal_reviews), true);
select tests.throws(format('select public.reply_to_review(%L, ''Replying to my own review'')', current_setting('t.r')), 'cannot reply to yourself', '42501');
select pg_temp.act('b2');
select tests.throws(format('select public.reply_to_review(%L, ''A stranger replying here'')', current_setting('t.r')), 'strangers cannot reply', '42501');
select tests.ok((select count(*) from public.operator_reviews('00000000-0000-0000-0000-0000000000c3')) = 0, 'not shown to others while listings are off');
select pg_temp.act('c3');
select public.write_deal_review(current_setting('t.d')::uuid, 5, 'Quick to answer and clear about everything.', '{"reliability":5,"communication":5,"professionalism":5,"timeliness":5,"kept_commitments":5}'); -- opens both
select public.reply_to_review(current_setting('t.r')::uuid, 'Fair point. We now post monthly.');
select tests.throws(format('select public.reply_to_review(%L, ''And another thing to add'')', current_setting('t.r')), 'one reply', '22023');
select tests.throws('delete from public.deal_reviews', 'operator cannot delete a review', '42501');
select tests.ok((select rating = 2 and reply like 'Fair point%' from public.operator_reviews('00000000-0000-0000-0000-0000000000c3')), 'operator sees own reviews');
reset role; set local role service_role;
update public.platform_switches set enabled = true where key = 'listings';
reset role; set local role authenticated;
select pg_temp.act('b2');
select tests.ok((select rating = 2 from public.operator_reviews('00000000-0000-0000-0000-0000000000c3')), 'shown to investors once listings are open');
select public.report_update_or_review('review', current_setting('t.r')::uuid, 'Names a person (fictional).');
select pg_temp.act('d4');
select tests.throws(format('select public.remove_reported_wording(''review'', %L)', current_setting('t.r')), 'internal function closed', '42501');
select public.decide_report((select id from public.content_reports where status = 'open'), 'removed', 'Personal details (fictional).');
select pg_temp.act('b2');
select tests.ok((select rating = 2 and body = '' and wording_removed and reply_removed from public.operator_reviews('00000000-0000-0000-0000-0000000000c3')), 'the low rating stays when wording goes');
