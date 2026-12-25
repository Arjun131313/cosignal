-- Discovery waitlist: anyone can join, nobody can read it through the API.
set local role anon;
select tests.throws('select public.join_discovery_waitlist(''a@example.test'', ''lender'', true, ''v1'')', 'paused: visitors cannot join', '42501');
set local role authenticated;
select tests.throws('select public.join_discovery_waitlist(''a@example.test'', ''lender'', true, ''v1'')', 'paused: members cannot join', '42501');

-- The rules that apply when the list is open again.
reset role;
update public.platform_switches set enabled = true where key in ('pilot_list', 'email_sending');
update public.retention_periods set enabled = true where kind = 'pilot_list';
set local role anon;
select public.join_discovery_waitlist('  Someone@Example.test ', 'lender', true, 'v1');
select public.join_discovery_waitlist('someone@example.test', 'lender', true, 'v1');
select tests.throws('select public.join_discovery_waitlist(''a@example.test'', ''lender'', false, ''v1'')', 'consent is required', '22023');
select tests.throws('select public.join_discovery_waitlist(''a@example.test'', ''investor'', true, ''v1'')', 'only operator or lender', '22023');
select tests.throws('select public.join_discovery_waitlist(''not-an-email'', ''operator'', true, ''v1'')', 'needs an email address', '22023');
select tests.throws('select public.join_discovery_waitlist(''a@example.test'', null, true, ''v1'')', 'missing side gives the same error', '22023');
select tests.throws('select * from public.discovery_waitlist', 'visitors cannot read the list', '42501');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.throws('select * from public.discovery_waitlist', 'members cannot read the list', '42501');
select tests.throws('insert into public.discovery_waitlist (email, side, consent_version) values (''x@example.test'', ''lender'', ''v1'')', 'no direct inserts', '42501');
reset role;
select tests.ok((select count(*) from public.discovery_waitlist where email = 'someone@example.test') = 1, 'stored once, lower-cased and trimmed');
select tests.ok((select consent_version from public.discovery_waitlist where email = 'someone@example.test') = 'v1', 'records which wording was agreed');
insert into public.discovery_waitlist (email, side, consent_version, consented_at)
  select 'bulk' || g || '@example.test', 'lender', 'v1', now() from generate_series(1, 200) g;
set local role anon;
select tests.throws('select public.join_discovery_waitlist(''late@example.test'', ''lender'', true, ''v1'')', 'flooding is capped at 200 an hour', '54000');
reset role;
