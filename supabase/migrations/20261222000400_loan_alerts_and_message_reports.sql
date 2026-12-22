-- =============================================================================
-- Loan alerts, and reporting a loan message
--
-- 1. In-app alerts when the other side joins a loan, records a step, corrects
--    their terms or sends a message. As before, an alert holds the kind and the
--    record to open only: no names, amounts or message text.
-- 2. Either side can report a message the OTHER side sent about a loan. The
--    report copies that one message for staff; staff still cannot read any
--    other message. If staff remove it, its words are replaced by a fixed
--    sentence and the message keeps its sender and time.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Alerts
-- -----------------------------------------------------------------------------
create or replace function public.loan_alerts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.deals%rowtype;
begin
  if tg_table_name = 'deals' then
    if new.status = 'active' and old.status = 'invited' then
      perform public.notify_member(new.created_by, 'loan_joined', new.id);
    end if;
    return null;
  end if;

  select * into d from public.deals where id = new.deal_id;
  if d.status <> 'active' then return null; end if;

  if tg_table_name = 'milestone_events' then
    perform public.notify_member(case new.party when 'operator' then d.investor_id else d.operator_id end, 'loan_step_' || new.kind, d.id);
  elsif tg_table_name = 'deal_terms' then
    -- The first record of terms is part of starting or joining the loan.
    if exists (select 1 from public.deal_terms t where t.deal_id = new.deal_id and t.party = new.party and t.id < new.id) then
      perform public.notify_member(case new.party when 'operator' then d.investor_id else d.operator_id end, 'loan_terms_changed', d.id);
    end if;
  elsif tg_table_name = 'deal_messages' then
    -- One unread alert per loan, moved to the top, however many messages arrive.
    delete from public.notifications n
     where n.user_id = case when new.sender_id = d.operator_id then d.investor_id else d.operator_id end
       and n.kind = 'loan_message' and n.target_id = d.id and n.read_at is null;
    perform public.notify_member(case when new.sender_id = d.operator_id then d.investor_id else d.operator_id end, 'loan_message', d.id);
  end if;
  return null;
end;
$$;
revoke all on function public.loan_alerts() from public, anon, authenticated, service_role;

create trigger deals_alerts after update of status on public.deals
  for each row execute function public.loan_alerts();
create trigger milestone_events_alerts after insert on public.milestone_events
  for each row execute function public.loan_alerts();
create trigger deal_terms_alerts after insert on public.deal_terms
  for each row execute function public.loan_alerts();
create trigger deal_messages_alerts after insert on public.deal_messages
  for each row execute function public.loan_alerts();

-- -----------------------------------------------------------------------------
-- 2. Reporting a loan message
-- -----------------------------------------------------------------------------
alter table public.content_reports drop constraint content_reports_target_type_check;
alter table public.content_reports add constraint content_reports_target_type_check
  check (target_type in ('listing', 'introduction', 'message', 'review', 'update', 'past_project', 'loan_message'));

-- The only words a loan message can ever be changed to.
create or replace function public.removed_message_text()
returns text
language sql
immutable
set search_path = ''
as $$
  select 'Our staff removed this message after a report.';
$$;
revoke all on function public.removed_message_text() from public, anon, authenticated, service_role;

create or replace function public.deal_messages_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.body = public.removed_message_text()
     and (to_jsonb(new) - 'body') = (to_jsonb(old) - 'body')
     and current_setting('cosignal.removing_message', true) = old.id::text then
    return new;
  end if;
  raise exception 'deal_messages is append-only (UPDATE blocked)' using errcode = '42501';
end;
$$;
revoke all on function public.deal_messages_guard() from public, anon, authenticated, service_role;

drop trigger deal_messages_no_update_delete on public.deal_messages;
create trigger deal_messages_no_delete before delete on public.deal_messages
  for each row execute function public.append_only_block_changes();
create trigger deal_messages_guard before update on public.deal_messages
  for each row execute function public.deal_messages_guard();

create or replace function public.report_loan_message(p_message_id bigint, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason text := btrim(coalesce(p_reason, ''));
  m public.deal_messages%rowtype;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if char_length(reason) not between 5 and 1000 then
    raise exception 'say what is wrong in 5 to 1,000 characters' using errcode = '22023';
  end if;
  select x.* into m from public.deal_messages x
   where x.id = p_message_id and public.deal_side(x.deal_id) is not null
     and x.sender_id <> auth.uid() and x.body <> public.removed_message_text();
  if not found then raise exception 'message not found' using errcode = 'P0002'; end if;
  insert into public.content_reports (reporter_id, target_type, target_id, reason, quoted)
  values (auth.uid(), 'loan_message', m.id::text, reason, m.body)
  on conflict do nothing;
  perform public.write_audit('report.made', 'deal:' || m.deal_id, null);
end;
$$;
revoke all on function public.report_loan_message(bigint, text) from public, anon, service_role;
grant execute on function public.report_loan_message(bigint, text) to authenticated;

-- As before, and now also replaces the words of a reported loan message.
create or replace function public.content_reports_after_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.deal_messages%rowtype;
begin
  if new.status = 'removed' and old.status = 'open' then
    if new.target_type in ('update', 'review') then
      perform public.remove_reported_wording(new.target_type, new.target_id::uuid);
    elsif new.target_type = 'loan_message' then
      select * into m from public.deal_messages where id = new.target_id::bigint for update;
      if found and m.body <> public.removed_message_text() then
        perform set_config('cosignal.removing_message', m.id::text, true);
        update public.deal_messages set body = public.removed_message_text() where id = m.id;
        perform set_config('cosignal.removing_message', '', true);
        perform public.notify_member(m.sender_id, 'loan_message_removed', m.deal_id);
      end if;
    end if;
  end if;
  return null;
end;
$$;
