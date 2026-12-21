-- =============================================================================
-- Private beta, part 4: progress updates on a loan record, and reviews once
-- both sides have confirmed repayment.
--
--   * Updates: the operator writes them, the investor on that loan reads them.
--     They can be corrected underneath, never edited or deleted. A delay or a
--     percentage always stays, even if staff remove the wording.
--   * Reviews: each side can review the other once, only after both confirmed
--     repayment. One reply each. The rating always stays; staff can remove
--     wording after a report, and the page then says so.
--   * An operator's reviews are shown to other members only while listings are
--     open to them. Reviews of an investor are seen by the two sides only.
-- =============================================================================

create table public.deal_updates (
  id            uuid primary key default gen_random_uuid(),
  deal_id       uuid not null references public.deals (id) on delete cascade,
  corrects      uuid references public.deal_updates (id) on delete cascade,
  percent_done  integer check (percent_done between 0 and 100),
  delay_months  integer check (delay_months between 0 and 36),
  body          text not null check (char_length(body) <= 1000),
  created_at    timestamptz not null default now(),
  removed_at    timestamptz,
  -- An update has figures; a correction is wording under an update.
  check ((corrects is null) = (percent_done is not null) and (corrects is null) = (delay_months is not null))
);
create index deal_updates_deal_idx on public.deal_updates (deal_id, created_at);
create index deal_updates_corrects_idx on public.deal_updates (corrects);

comment on table public.deal_updates is
  'The operator''s own progress updates on a loan record. Corrected underneath, never edited or deleted. Self-reported.';

create table public.deal_reviews (
  id               uuid primary key default gen_random_uuid(),
  deal_id          uuid not null references public.deals (id) on delete cascade,
  written_by       text not null check (written_by in ('investor', 'operator')),
  rating           integer not null check (rating between 1 and 5),
  body             text not null check (char_length(body) <= 1000),
  created_at       timestamptz not null default now(),
  removed_at       timestamptz,
  reply            text check (char_length(reply) <= 500),
  replied_at       timestamptz,
  reply_removed_at timestamptz,
  unique (deal_id, written_by)
);

comment on table public.deal_reviews is
  'One review from each side of a loan both confirmed as repaid, with one reply. The rating is permanent.';

-- Nothing here can be deleted or rewritten. The one allowed change to wording
-- is staff blanking it (body or reply becomes empty and is marked removed).
create or replace function public.updates_reviews_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'deal_updates' then
    if (new.id, new.deal_id, new.corrects, new.percent_done, new.delay_months, new.created_at)
         is distinct from (old.id, old.deal_id, old.corrects, old.percent_done, old.delay_months, old.created_at)
       or old.removed_at is not null
       or not (new.body = '' and new.removed_at is not null) then
      raise exception 'updates are append-only' using errcode = '42501';
    end if;
  else
    if (new.id, new.deal_id, new.written_by, new.rating, new.created_at)
         is distinct from (old.id, old.deal_id, old.written_by, old.rating, old.created_at)
       or (new.body is distinct from old.body and not (new.body = '' and old.removed_at is null and new.removed_at is not null))
       or (new.removed_at is distinct from old.removed_at and old.removed_at is not null)
       or (old.reply is not null and new.reply is distinct from old.reply and not (new.reply = '' and new.reply_removed_at is not null))
       or (old.replied_at is not null and new.replied_at is distinct from old.replied_at) then
      raise exception 'reviews are append-only' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger deal_updates_guard before update on public.deal_updates for each row execute function public.updates_reviews_guard();
create trigger deal_reviews_guard before update on public.deal_reviews for each row execute function public.updates_reviews_guard();

create or replace function public.post_deal_update(p_deal_id uuid, p_percent integer, p_delay_months integer, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.deals%rowtype;
  words text := btrim(coalesce(p_body, ''));
  last_percent integer;
  new_id uuid;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  select * into d from public.deals where id = p_deal_id and operator_id = auth.uid() for update;
  if not found or d.status <> 'active' then raise exception 'only the operator on an active loan record can post updates' using errcode = '42501'; end if;
  if p_percent is null or p_percent not between 0 and 100 then raise exception 'progress must be between 0%% and 100%%' using errcode = '22023'; end if;
  if p_delay_months is null or p_delay_months not between 0 and 36 then raise exception 'a delay must be between 0 and 36 months' using errcode = '22023'; end if;
  if char_length(words) not between 20 and 1000 then raise exception 'describe the progress in 20 to 1,000 characters' using errcode = '22023'; end if;
  select u.percent_done into last_percent from public.deal_updates u
   where u.deal_id = d.id and u.corrects is null order by u.created_at desc, u.percent_done desc limit 1;
  if p_percent < last_percent then
    raise exception 'progress cannot go below the last update (%). Correct that update instead', last_percent || '%' using errcode = '22023';
  end if;
  insert into public.deal_updates (deal_id, percent_done, delay_months, body) values (d.id, p_percent, p_delay_months, words) returning id into new_id;
  perform public.notify_member(d.investor_id, 'deal_update', d.id);
  perform public.write_audit('update.posted', 'deal:' || d.id, null);
  return new_id;
end;
$$;

create or replace function public.correct_deal_update(p_update_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  u public.deal_updates%rowtype;
  investor uuid;
  words text := btrim(coalesce(p_body, ''));
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  select * into u from public.deal_updates where id = p_update_id and corrects is null;
  if not found or public.deal_side(u.deal_id) is distinct from 'operator' then raise exception 'update not found' using errcode = 'P0002'; end if;
  if char_length(words) not between 10 and 1000 then raise exception 'write the correction in 10 to 1,000 characters' using errcode = '22023'; end if;
  insert into public.deal_updates (deal_id, corrects, body) values (u.deal_id, u.id, words);
  select d.investor_id into investor from public.deals d where d.id = u.deal_id;
  perform public.notify_member(investor, 'deal_update', u.deal_id);
  perform public.write_audit('update.corrected', 'deal:' || u.deal_id, null);
end;
$$;

-- Have both sides confirmed that this loan was repaid?
create or replace function public.deal_repaid(p_deal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.deals d join public.deal_milestones m on m.deal_id = d.id
    where d.id = p_deal_id and d.status = 'active' and m.pos = 9 and public.milestone_status(m.id) in ('both', 'evidence'));
$$;

create or replace function public.can_review_deal(p_deal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.strong_session() and public.deal_side(p_deal_id) is not null and public.deal_repaid(p_deal_id)
     and not exists (select 1 from public.deal_reviews r where r.deal_id = p_deal_id and r.written_by = public.deal_side(p_deal_id));
$$;

create or replace function public.write_deal_review(p_deal_id uuid, p_rating integer, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_side text := public.deal_side(p_deal_id);
  words text := btrim(coalesce(p_body, ''));
  other uuid;
begin
  if not public.strong_session() or my_side is null then raise exception 'not a party to this loan record' using errcode = '42501'; end if;
  if not public.deal_repaid(p_deal_id) then raise exception 'reviews open once you have both confirmed repayment' using errcode = '22023'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'choose a rating from 1 to 5' using errcode = '22023'; end if;
  if char_length(words) not between 30 and 1000 then raise exception 'write 30 to 1,000 characters about how it went' using errcode = '22023'; end if;
  insert into public.deal_reviews (deal_id, written_by, rating, body) values (p_deal_id, my_side, p_rating, words)
  on conflict (deal_id, written_by) do nothing;
  if not found then raise exception 'you have already reviewed this loan' using errcode = '22023'; end if;
  select case when my_side = 'investor' then d.operator_id else d.investor_id end into other from public.deals d where d.id = p_deal_id;
  perform public.notify_member(other, 'review_received', p_deal_id);
  perform public.write_audit('review.written', 'deal:' || p_deal_id, null);
end;
$$;

create or replace function public.reply_to_review(p_review_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.deal_reviews%rowtype;
  my_side text;
  words text := btrim(coalesce(p_body, ''));
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into r from public.deal_reviews where id = p_review_id for update;
  my_side := public.deal_side(r.deal_id);
  if my_side is null or my_side = r.written_by then raise exception 'only the person reviewed can reply' using errcode = '42501'; end if;
  if r.replied_at is not null then raise exception 'you have already replied' using errcode = '22023'; end if;
  if char_length(words) not between 10 and 500 then raise exception 'write a reply of 10 to 500 characters' using errcode = '22023'; end if;
  update public.deal_reviews set reply = words, replied_at = now() where id = r.id;
  perform public.write_audit('review.replied', 'deal:' || r.deal_id, null);
end;
$$;

-- What investors have said about an operator. Never says which investor, or
-- which loan. Flagged loans are left out until staff have looked at them.
create or replace function public.operator_reviews(p_operator_id uuid)
returns table (id uuid, rating integer, body text, written_at timestamptz, wording_removed boolean, reply text, reply_removed boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.rating, r.body, date_trunc('month', r.created_at), r.removed_at is not null, r.reply, r.reply_removed_at is not null
  from public.deal_reviews r join public.deals d on d.id = r.deal_id
  where d.operator_id = p_operator_id and r.written_by = 'investor'
    and public.integrity_status(d.id) = 'clear'
    and public.strong_session()
    and (d.operator_id = auth.uid() or (public.has_role('investor') and public.feature_open_with('listings', d.operator_id)))
  order by r.created_at desc;
$$;

create or replace function public.report_update_or_review(p_kind text, p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason text := btrim(coalesce(p_reason, ''));
  words text;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if char_length(reason) not between 5 and 1000 then raise exception 'say what is wrong in 5 to 1,000 characters' using errcode = '22023'; end if;
  if p_kind = 'update' then
    select u.body into words from public.deal_updates u where u.id = p_id and u.removed_at is null and public.deal_side(u.deal_id) = 'investor';
  elsif p_kind = 'review' then
    select r.body || case when r.reply <> '' then E'\n\nReply: ' || r.reply else '' end into words
      from public.deal_reviews r join public.deals d on d.id = r.deal_id
     where r.id = p_id and (public.deal_side(r.deal_id) is not null or exists (select 1 from public.operator_reviews(d.operator_id) o where o.id = r.id));
  end if;
  if words is null then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into public.content_reports (reporter_id, target_type, target_id, reason, quoted) values (auth.uid(), p_kind, p_id::text, reason, words)
  on conflict do nothing;
  perform public.write_audit('report.made', p_kind || ':' || p_id, null);
end;
$$;

-- Staff removal of wording. Called by decide_report() only. Ratings, delays
-- and percentages stay.
create or replace function public.remove_reported_wording(p_kind text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.deals%rowtype;
  r public.deal_reviews%rowtype;
begin
  if p_kind = 'update' then
    update public.deal_updates set body = '', removed_at = now() where id = p_id and removed_at is null;
    if found then
      select x.* into d from public.deals x join public.deal_updates u on u.deal_id = x.id where u.id = p_id;
      perform public.notify_member(d.operator_id, 'wording_removed', d.id);
    end if;
  else
    select * into r from public.deal_reviews where id = p_id for update;
    if not found then return; end if;
    select * into d from public.deals where id = r.deal_id;
    update public.deal_reviews
       set body = '', removed_at = coalesce(removed_at, now()),
           reply = case when reply is null then null else '' end,
           reply_removed_at = case when reply is null then null else coalesce(reply_removed_at, now()) end
     where id = r.id;
    perform public.notify_member(d.operator_id, 'wording_removed', d.id);
    perform public.notify_member(d.investor_id, 'wording_removed', d.id);
  end if;
end;
$$;

-- Adds updates and reviews to staff decisions without repeating the function:
-- when a report becomes "removed", its wording goes in the same transaction.
create or replace function public.content_reports_after_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'removed' and old.status = 'open' and new.target_type in ('update', 'review') then
    perform public.remove_reported_wording(new.target_type, new.target_id::uuid);
  end if;
  return null;
end;
$$;
create trigger content_reports_decided after update of status on public.content_reports
  for each row execute function public.content_reports_after_decision();

-- =============================================================================
-- Row level security and privileges
-- =============================================================================
alter table public.deal_updates enable row level security;
alter table public.deal_reviews enable row level security;

create policy deal_updates_select_sides on public.deal_updates
  for select to authenticated using ((select public.strong_session()) and public.is_deal_party(deal_id));
create policy deal_reviews_select_sides on public.deal_reviews
  for select to authenticated using ((select public.strong_session()) and public.is_deal_party(deal_id));

revoke all on table public.deal_updates, public.deal_reviews from public, anon, authenticated;
revoke insert, update, delete, truncate on public.deal_updates, public.deal_reviews from service_role;
grant select on public.deal_updates, public.deal_reviews to authenticated;

revoke all on function public.updates_reviews_guard()              from public, anon, authenticated, service_role;
revoke all on function public.deal_repaid(uuid)                    from public, anon, authenticated;
revoke all on function public.remove_reported_wording(text, uuid)  from public, anon, authenticated, service_role;
revoke all on function public.content_reports_after_decision()     from public, anon, authenticated, service_role;
do $$
declare f text;
begin
  foreach f in array array['post_deal_update(uuid, integer, integer, text)', 'correct_deal_update(uuid, text)', 'can_review_deal(uuid)',
    'write_deal_review(uuid, integer, text)', 'reply_to_review(uuid, text)', 'operator_reviews(uuid)', 'report_update_or_review(text, uuid, text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end;
$$;
