-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- The email queue, what members choose, invitations tied to an address, and enquiries.
update public.platform_switches set enabled = false where key = 'open_sign_up';

-- 1. Nothing is queued while emails are off, and nobody but the server reads the queue.
select public.queue_email('invitation', null, 'a@example.test');
select public.notify_member('00000000-0000-0000-0000-0000000000c3', 'loan_message', null);
select tests.ok(not exists (select 1 from public.email_outbox), 'off: nothing queued');
update public.platform_switches set enabled = true where key = 'email_sending';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.throws('select * from public.email_outbox', 'members cannot read the queue', '42501');
select tests.throws('select * from public.take_emails()', 'nor take from it', '42501');
select tests.throws('select public.queue_email(''invitation'', null, ''a@example.test'')', 'nor add to it', '42501');
select tests.throws('select * from public.email_health()', 'nor see how it is doing', '42501');
reset role;

-- 2. Ten messages, one email. Never what was written.
select public.notify_member('00000000-0000-0000-0000-0000000000c3', 'loan_message', gen_random_uuid()) from generate_series(1, 10);
select tests.ok((select array_agg(details) from public.email_outbox) = array['{"alert": "loan_message"}'::jsonb], 'one email, saying only what sort of thing');
set local role authenticated;
select tests.throws('select public.save_email_choices(''hourly'', true, true, true, true)', 'a known choice', '22023');
select public.save_email_choices('immediate', true, false, true, true);
reset role;
delete from public.email_outbox;
select public.notify_member('00000000-0000-0000-0000-0000000000c3', 'loan_message', null), public.notify_member('00000000-0000-0000-0000-0000000000c3', 'deal_update', null);
select tests.ok((select array_agg(details ->> 'alert') from public.email_outbox) = array['deal_update'], 'not the kind they switched off');
set local role authenticated;
select public.save_email_choices('never', false, false, false, false);
reset role;
delete from public.email_outbox;
select public.notify_member('00000000-0000-0000-0000-0000000000c3', 'deal_update', null), public.notify_member('00000000-0000-0000-0000-0000000000c3', 'application_approved', null);
select tests.ok((select array_agg(details ->> 'alert') from public.email_outbox) = array['application_approved'], 'membership emails always go');

-- 3. A daily summary counts what is unread, once.
set local role authenticated;
select public.save_email_choices('daily', true, true, true, true);
reset role;
delete from public.email_outbox;
select tests.ok(public.queue_summaries() = 1 and public.queue_summaries() = 0, 'one a day');
select tests.ok((select (details ->> 'alerts')::int > 0 from public.email_outbox where kind = 'summary'), 'with a total');

-- 4. Sending: taken once, wiped when sent, tried again when not, and given up on.
delete from public.email_outbox;
select public.queue_email('invitation', null, 'a@example.test', '{"code": "X"}');
select tests.ok((select count(*) from public.take_emails()) = 1 and (select count(*) from public.take_emails()) = 0, 'taken once');
select public.finish_email((select id from public.email_outbox), false, 'busy');
select tests.ok((select status = 'waiting' and send_after > now() and problem = 'busy' from public.email_outbox), 'tried again later');
update public.email_outbox set send_after = now();
select count(*) from public.take_emails();
select public.finish_email((select id from public.email_outbox), true);
select tests.ok((select status = 'sent' and to_email is null and details = '{}' from public.email_outbox), 'wiped once sent');
delete from public.email_outbox;
select public.queue_email('alert', '00000000-0000-0000-0000-0000000000c3', null, '{"alert": "deal_update"}');
select tests.ok((select to_email like '%@%' from public.take_emails()), 'a member''s address comes from their login at the time');
select public.finish_email((select id from public.email_outbox), false, 'no such address', true);
select tests.ok((select status = 'failed' and details = '{}' from public.email_outbox), 'given up on');

-- 5. An invitation for one address.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select tests.throws('select public.create_beta_invite(''A'', ''staff'', null)', 'no invitation makes anybody staff', '22023');
select set_config('t.one', public.create_beta_invite('Operator 1', 'operator', ' New@Example.test '), true);
reset role;
select tests.ok(exists (select 1 from public.email_outbox where kind = 'invitation' and to_email = 'new@example.test' and details ->> 'side' = 'operator'), 'emailed');
set local role anon;
select tests.ok(public.invitation_state(current_setting('t.one')) ->> 'state' = 'ready', 'ready, however often it is opened');
select tests.ok(public.invitation_state(current_setting('t.one')) ->> 'email_hint' = 'n…@example.test', 'the address is only hinted at');
select tests.ok(public.invitation_state(current_setting('t.one'), 'other@example.test') ->> 'state' = 'wrong_email', 'the wrong address is told so');
select tests.ok(public.invitation_state('0000') ->> 'state' = 'unknown', 'a made-up code is unknown');
reset role;
do $$ begin
  begin
    insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'other@example.test', jsonb_build_object('invite_code', current_setting('t.one')));
    raise exception 'FAIL: another address used it';
  exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
select set_config('t.two', public.reissue_beta_invite((select id from public.beta_invites where label = 'Operator 1')), true);
select tests.ok(public.invitation_state(current_setting('t.one')) ->> 'state' = 'replaced', 'the old one stops at once');
reset role;
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000e9', 'New@example.test', jsonb_build_object('full_name', 'New', 'invite_code', current_setting('t.two')));
select tests.ok((select array_agg(role) from public.member_roles where user_id = '00000000-0000-0000-0000-0000000000e9') = array['operator'], 'joined with the invited role only');
select tests.ok(not exists (select 1 from public.beta_invites where email is not null), 'and the address is wiped');
select tests.ok(public.invitation_state(current_setting('t.two')) ->> 'state' = 'used', 'used');
select tests.ok(not public.member_approved('00000000-0000-0000-0000-0000000000e9', 'operator'), 'an invitation is never approval');

-- 6. Somebody who already has an account.
set local role authenticated;
select set_config('t.three', public.create_beta_invite('Builder 1', 'builder', null), true), set_config('t.four', public.create_beta_invite('Builder 2', 'builder', 'nobody@example.test'), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e9';
select tests.throws('select public.accept_invitation(current_setting(''t.four''))', 'not one sent to somebody else', '42501');
select tests.ok(public.accept_invitation(current_setting('t.three')) = 'builder', 'adds the role it was for');
select tests.throws('select public.accept_invitation(current_setting(''t.three''))', 'once', 'P0002');

-- 6b. Once sign-up is open, the role they chose and nothing more.
reset role;
update public.platform_switches set enabled = true where key = 'open_sign_up';
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000f1', 'open@example.test', '{"role": "investor"}'), ('00000000-0000-0000-0000-0000000000f2', 'open2@example.test', '{"role": "admin"}');
select tests.ok((select array_agg(role) from public.member_roles where user_id in ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2')) = array['investor'], 'a chosen role, never a made-up one');
set local role authenticated;

-- 7. Enquiries.
select set_config('t.ref', public.send_contact_message(null, 'General question', 'How long does it take?'), true);
select tests.ok(current_setting('t.ref') ~ '^ENQ-[2-9A-HJ-NP-Z]{8}$', 'has a reference');
select tests.throws('select public.assign_contact_message((select gen_random_uuid()), null)', 'members do not hand them out', '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select public.assign_contact_message((select id from public.contact_messages where reference = current_setting('t.ref')), '00000000-0000-0000-0000-0000000000d4');
select tests.ok(exists (select 1 from public.staff_names() where user_id = '00000000-0000-0000-0000-0000000000d4'), 'staff can be chosen');
reset role;
select tests.ok(exists (select 1 from public.email_outbox where kind = 'enquiry_received' and details = jsonb_build_object('reference', current_setting('t.ref'))), 'the email has the reference and not the message');

-- 8. A copy of your data, and closing an account.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e9';
select tests.ok(jsonb_array_length(public.export_my_data() -> 'emails') > 0, 'emails are in the copy');
reset role;
select public.close_account('00000000-0000-0000-0000-0000000000e9');
select tests.ok(not exists (select 1 from public.email_outbox where member_id = '00000000-0000-0000-0000-0000000000e9'), 'and gone when they leave');

-- 9. A stranger's address: one plain address, three emails a day, ten in 30 days, whichever form.
delete from public.email_outbox;
update public.platform_switches set enabled = true where key in ('invitation_requests', 'public_contact', 'pilot_list');
update public.retention_periods set enabled = true where kind in ('invitation_requests', 'pilot_list', 'contact');
set local role anon;
set local request.jwt.claim.sub = '';
select tests.throws('select public.request_invitation(''buy now <vera@example.test>'', ''investor'', null, null)', 'no display names', '22023');
select tests.throws('select public.request_invitation(''vera@example.test,wes@example.test'', ''investor'', null, null)', 'one address', '22023');
select tests.throws('select public.send_contact_message(''buy now <vera@example.test>'', ''General question'', ''How long does it take?'')', 'nor on the contact form', '22023');
select public.request_invitation('vera@example.test', 'investor', null, null);
select public.join_discovery_waitlist('vera@example.test', 'lender', true, 'v1');
select public.send_contact_message('vera@example.test', 'General question', 'How long does it take?') from generate_series(1, 3);
reset role;
select tests.ok((select count(*) = 3 from public.email_outbox where to_email = 'vera@example.test'), 'three a day across every form');
update public.unasked_emails set at = now() - interval '2 days';
insert into public.unasked_emails select (select min(address_hash) from public.unasked_emails), now() - interval '2 days' from generate_series(1, 7);
select tests.ok(not public.may_email_stranger('vera@example.test') and public.may_email_stranger('wes@example.test'), 'ten in 30 days, for each address');
select tests.ok(not exists (select 1 from public.unasked_emails where address_hash like '%@%'), 'fingerprints only');

-- 10. The link somebody confirmed with goes on working, whoever types their address again.
select set_config('t.link', (select details ->> 'code' from public.email_outbox where kind = 'confirm_application'), true);
select tests.ok(public.confirm_early_access(current_setting('t.link')), 'confirmed');
delete from public.unasked_emails;
update public.invitation_requests set emailed_at = now() - interval '1 day';
select public.request_invitation('vera@example.test', 'operator', null, null);
select tests.ok((select link_hash <> kept_hash from public.invitation_requests where email = 'vera@example.test') and public.my_early_access(current_setting('t.link')) ->> 'state' = 'waiting', 'both links work');

-- 11. Saying no, or withdrawing an invitation, stops the email about it.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select public.create_beta_invite('Xan', 'investor', 'xan@example.test');
select public.reissue_beta_invite((select id from public.beta_invites where label = 'Xan'));
reset role;
select tests.ok((select count(*) = 1 from public.email_outbox where to_email = 'xan@example.test'), 'one email, for the newest');
set local role authenticated;
select public.revoke_beta_invite((select id from public.beta_invites where label = 'Xan' and revoked_at is null));
select public.answer_invitation_request((select id from public.invitation_requests where email = 'vera@example.test'), false);
reset role;
select tests.ok(not exists (select 1 from public.email_outbox where to_email = 'xan@example.test'), 'and none once withdrawn');
select tests.ok((select array_agg(kind) from public.email_outbox where to_email = 'vera@example.test') = array['application_declined'], 'only the answer is left');

-- 12. Each night, even with emails off: old addresses go.
insert into public.beta_invites (code_hash, label, side, email, expires_at) values ('zz', 'Ran out', 'investor', 'yan@example.test', now() - interval '1 day');
insert into public.invitation_requests (email, side, about, created_at, emailed_at) values ('zoe@example.test', 'investor', '', now() - interval '8 days', now());
update public.email_outbox set created_at = now() - interval '3 days';
update public.platform_switches set enabled = false where key = 'email_sending';
select public.drop_unconfirmed();
select tests.ok(not exists (select 1 from public.beta_invites where email = 'yan@example.test'), 'an invitation that ran out keeps no address');
select tests.ok(not exists (select 1 from public.invitation_requests where email = 'zoe@example.test'), 'asking again does not keep an unconfirmed address');
select tests.ok(not exists (select 1 from public.email_outbox where status = 'waiting' or to_email is not null), 'nothing old waits to go out');
