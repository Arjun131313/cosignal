-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Deleting old data: off until switched on, only past the period, and history stays closed to everything else.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;

-- Three loans that ended eight years ago (repaid on time; repaid with a delay; never confirmed as repaid) and one that is running.
create function pg_temp.loan(p_title text, p_repaid boolean, p_delay boolean, p_start date) returns uuid language plpgsql as $$
declare d uuid := gen_random_uuid(); m uuid; r record;
begin
  insert into public.deals (id, created_by, creator_side, operator_id, investor_id, title, status, accepted_at)
  values (d, '00000000-0000-0000-0000-0000000000c3', 'operator', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000a1', p_title, 'active', p_start);
  insert into public.deal_terms (deal_id, party, recorded_by, amount_pounds, rate_pct, term_months, start_on, created_at) values
    (d, 'operator', '00000000-0000-0000-0000-0000000000c3', 50000, 9, 12, p_start, p_start), (d, 'investor', '00000000-0000-0000-0000-0000000000a1', 50000, 9, 12, p_start, p_start);
  if not exists (select 1 from public.deal_milestones x where x.deal_id = d) then
    insert into public.deal_milestones (deal_id, pos, title) values (d, 5, 'Works'), (d, 9, 'Repaid');
  end if;
  if p_delay then
    insert into public.milestone_events (milestone_id, deal_id, actor_id, party, kind, note, created_at)
    select x.id, d, '00000000-0000-0000-0000-0000000000c3', 'operator', 'delay', 'Late.', p_start + 100 from public.deal_milestones x where x.deal_id = d and x.pos = 5;
  end if;
  if p_repaid then
    insert into public.milestone_events (milestone_id, deal_id, actor_id, party, kind, created_at)
    select x.id, d, s.who, s.side, 'confirm', p_start + 360 from public.deal_milestones x,
      (values ('00000000-0000-0000-0000-0000000000c3'::uuid, 'operator'), ('00000000-0000-0000-0000-0000000000a1', 'investor')) s(who, side)
     where x.deal_id = d and x.pos in (5, 9);
  end if;
  return d;
end $$;
select pg_temp.loan('Clean', true, false, (current_date - interval '9 years')::date);
select pg_temp.loan('Delayed', true, true, (current_date - interval '9 years')::date);
select pg_temp.loan('Unpaid', false, false, (current_date - interval '9 years')::date);
select pg_temp.loan('Running', false, false, current_date - 30);
insert into public.audit_log (action, created_at) values ('old.entry', now() - interval '3 years');
insert into public.discovery_waitlist (email, side, consent_version, consented_at) values ('old@example.test', 'lender', 'v1', now() - interval '2 years'), ('new@example.test', 'lender', 'v1', now());

-- Every period starts off, so nothing goes.
select tests.ok((select bool_and(not enabled) from public.retention_periods), 'all off');
set local role service_role;
select tests.ok(public.run_retention() = '{}', 'off means nothing is deleted');
select tests.throws('update public.retention_periods set enabled = true where kind = ''loan_records_negative''', 'no period, cannot be switched on', '23514');
select tests.throws('update public.retention_periods set keep_for = ''6'' where kind = ''loan_records''', 'six seconds is a slip', '23514');
select tests.throws('delete from public.audit_log', 'server key cannot delete the log', '42501');

-- Staff see what each would delete. Members do not.
reset role; set local role authenticated;
select pg_temp.act('d4', 'aal1');
select tests.throws('select * from public.retention_preview()', 'staff need two steps', '42501');
select pg_temp.act('a1');
select tests.throws('select * from public.retention_preview()', 'members refused', '42501');
select tests.throws('update public.retention_periods set enabled = true', 'members cannot change periods', '42501');
select pg_temp.act('d4');
select tests.throws('update public.retention_periods set enabled = true', 'nor can staff', '42501');
select tests.ok((select due = 1 from public.retention_preview() where kind = 'loan_records'), 'one clean loan due');
select tests.ok((select due is null from public.retention_preview() where kind = 'loan_records_negative'), 'undecided, so nothing due');
select tests.ok((select due = 1 from public.retention_preview() where kind = 'pilot_list'), 'one old address due');

-- Switched on: the clean loan goes, whole. Delays, unpaid and running loans stay.
reset role; set local role service_role;
update public.retention_periods set enabled = true where kind in ('loan_records', 'audit_log', 'pilot_list');
select tests.ok(public.run_retention() = '{"loan_records": 1, "audit_log": 1, "pilot_list": 1}', 'one of each');
select tests.ok(public.run_retention() = '{}', 'and then nothing');
reset role;
select tests.ok((select array_agg(title order by title) from public.deals) = array['Delayed', 'Running', 'Unpaid'], 'negative history stays');
select tests.ok((select count(*) from public.deal_terms) = 6, 'its terms went with it');
select tests.ok((select count(*) from public.audit_log where action = 'retention.deleted') = 3, 'each deletion is logged');

-- Afterwards history is as closed as before, even to the owner of the tables.
select tests.throws('delete from public.deal_terms', 'terms closed', '42501');
select tests.throws('delete from public.milestone_events', 'history closed', '42501');
select tests.throws('delete from public.audit_log', 'log closed', '42501');
select set_config('cosignal.erasing_deal', (select id::text from public.deals where title = 'Unpaid'), true);
select tests.throws('delete from public.milestone_events where deal_id = (select id from public.deals where title = ''Delayed'')', 'opening one loan does not open another', '42501');
select set_config('cosignal.pruning_audit_before', now()::text, true);
select tests.throws('delete from public.audit_log', 'recent log entries never go', '42501');

-- If the founder decides negative history has a limit, one update does it.
select set_config('cosignal.erasing_deal', '', true);
set local role service_role;
update public.retention_periods set keep_for = '6 years', enabled = true where kind = 'loan_records_negative';
select tests.ok(public.run_retention() ->> 'loan_records_negative' = '2', 'both old ones');
reset role;
select tests.ok((select array_agg(title) from public.deals) = array['Running'], 'the running loan stays');
