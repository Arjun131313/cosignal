-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- An email held back by the email service's limits waits, and nobody comes off the list for it.
update public.platform_switches set enabled = true where key in ('pilot_list', 'email_sending');
update public.retention_periods set enabled = true where kind = 'pilot_list';
delete from public.email_outbox;
set local role anon;
select public.join_discovery_waitlist('ada@example.test', 'lender', true, 'v1');
select tests.throws('select public.hold_email(gen_random_uuid(), ''x'')', 'visitors cannot hold an email', '42501');
reset role;

do $$ begin
  for i in 1..12 loop
    perform public.take_emails(5);
    perform public.hold_email((select id from public.email_outbox), 'email service answered 429');
    update public.email_outbox set send_after = now();
  end loop;
end $$;
select tests.ok((select status = 'waiting' and attempts = 0 and to_email = 'ada@example.test' and problem = 'email service answered 429' from public.email_outbox), 'held twelve times: still waiting, no try used');
select tests.ok(exists (select 1 from public.discovery_waitlist where email = 'ada@example.test'), 'and still on the list');

select count(*) from public.take_emails(5);
select public.hold_email((select id from public.email_outbox), 'busy');
select tests.ok((select send_after > now() + interval '50 minutes' from public.email_outbox), 'tried again in an hour');
select public.hold_email((select id from public.email_outbox), 'other');
select tests.ok((select problem = 'busy' from public.email_outbox), 'only an email being sent can be held');

-- Not for ever.
update public.email_outbox set created_at = now() - interval '36 days', attempts = 4, send_after = now();
select count(*) from public.take_emails(5);
select public.hold_email((select id from public.email_outbox), 'busy');
select tests.ok((select status = 'failed' from public.email_outbox) and not exists (select 1 from public.discovery_waitlist where email = 'ada@example.test'), 'given up on after 35 days, and off the list');
