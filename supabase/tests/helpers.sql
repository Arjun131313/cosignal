-- LOCAL TESTING ONLY. NOT DEPLOYED.
-- Small assertion helpers used by the test files. They run with the rights of
-- whoever calls them (security invoker), so a test that has switched to the
-- `authenticated` or `anon` role is genuinely tested as that role.
create schema if not exists tests;
grant usage on schema tests to anon, authenticated, service_role;

-- Fail unless cond is true.
create or replace function tests.ok(cond boolean, label text)
returns void language plpgsql as $$
begin
  if cond is distinct from true then
    raise exception 'FAIL: %', label;
  end if;
end;
$$;

-- Fail unless running sql raises an error. If expected_state is given, the
-- error's SQLSTATE must match it. Returns the SQLSTATE that was raised.
create or replace function tests.throws(sql text, label text, expected_state text default null)
returns text language plpgsql as $$
declare
  state text;
  msg text;
begin
  begin
    execute sql;
  exception when others then
    get stacked diagnostics state = returned_sqlstate, msg = message_text;
    if expected_state is not null and state <> expected_state then
      raise exception 'FAIL: % (expected SQLSTATE %, got %: %)', label, expected_state, state, msg;
    end if;
    return state;
  end;
  raise exception 'FAIL: % (statement succeeded but should have failed)', label;
end;
$$;

-- Number of rows a query returns (or a DML statement with RETURNING affects).
create or replace function tests.count_rows(sql text)
returns bigint language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from (%s) q', sql) into n;
  return n;
end;
$$;

-- Number of rows an UPDATE/DELETE statement affected.
create or replace function tests.affected(sql text)
returns bigint language plpgsql as $$
declare n bigint;
begin
  execute sql;
  get diagnostics n = row_count;
  return n;
end;
$$;

grant execute on all functions in schema tests to anon, authenticated, service_role;

-- Both sides confirm step 5, "Funds transferred independently". Without it a
-- loan is never "confirmed by both". Leaves the signed-in member as it was.
create or replace function tests.confirm_funds(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  before text := current_setting('request.jwt.claim.sub', true);
  claims text := coalesce(current_setting('request.jwt.claims', true), '');
  who uuid;
begin
  perform set_config('request.jwt.claims', '{"aal":"aal2"}', true);
  foreach who in array (select array[d.operator_id, d.investor_id] from public.deals d where d.id = p_deal_id) loop
    perform set_config('request.jwt.claim.sub', who::text, true);
    perform public.record_milestone_event((select m.id from public.deal_milestones m where m.deal_id = p_deal_id and m.pos = 5), 'confirm');
  end loop;
  perform set_config('request.jwt.claims', claims, true);
  perform set_config('request.jwt.claim.sub', before, true);
end;
$$;

-- An approved member, without walking through the staff steps (test_62 covers those).
create or replace function tests.approve(p_user uuid, p_role text, p_method text default 'video_call')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a uuid;
begin
  if p_role = 'investor' then
    insert into public.investor_profiles (user_id, experience, category, capital_band) values (p_user, 'some', 'unsure', '10-50') on conflict do nothing;
  end if;
  insert into public.member_applications (user_id, role, state, decided_at) values (p_user, p_role, 'approved', now())
  on conflict (user_id, role) do update set state = 'approved' returning id into a;
  insert into public.application_checks (application_id, kind, outcome, method, scope)
  select a, r.kind, 'passed', p_method, 'Made-up check for a test' from public.check_rules r where r.role = p_role and not r.automatic
  on conflict (application_id, kind) do update set outcome = 'passed', checked_at = now();
end;
$$;
revoke all on function tests.approve(uuid, text, text) from public, anon, authenticated;
