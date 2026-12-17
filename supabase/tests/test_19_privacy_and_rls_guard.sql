-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Privacy guard: no document, image, balance or account-number columns anywhere; RLS on every table.
select tests.ok(not exists (
  select 1 from information_schema.columns
  where table_schema = 'public'
    and column_name ~* '(document|passport|licence|license|image|photo|selfie|balance|account_number|sort_code|iban|card)'),
  'no sensitive document/financial columns in public schema');
select tests.ok(
  (select array_agg(column_name::text order by ordinal_position) from information_schema.columns
    where table_schema = 'public' and table_name = 'verification_checks')
  = array['id','user_id','kind','status','provider','provider_ref','checked_at','expires_at','created_at'],
  'verification_checks has exactly the agreed columns');
select tests.ok(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  'RLS enabled on every public table');
select tests.ok(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef
    and not coalesce(p.proconfig @> array['search_path=""'], false)),
  'every security definer function pins search_path to empty');
