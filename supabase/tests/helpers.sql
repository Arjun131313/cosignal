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
