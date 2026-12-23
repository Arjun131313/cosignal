-- =============================================================================
-- Blind reviews, telling people about a paused account, settled disputes,
-- the activity log for administrators, and two more deletion periods.
--
--   1. A review stays hidden from the other side until both have written one,
--      or 30 days after the first. A review can still be written later, but it
--      then says it was written after the other could be read. Each side also
--      scores the separate points the founder's brief lists.
--   2. When staff suspend a member, the other side of each of their loans is
--      told that the account is paused, never why, and told when it is lifted.
--   3. A dispute that was settled stays visible on the track record.
--   4. Administrators can read the activity log in the app.
--   5. Deletion periods for questions and for complaints. OFF, like the rest.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Blind reviews
-- -----------------------------------------------------------------------------
-- Null for reviews written before this change.
alter table public.deal_reviews
  add column scores jsonb,
  add column written_after_opening boolean not null default false;

create or replace function public.review_score_names(p_side text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_side
    when 'investor' then array['communication', 'transparency', 'professionalism', 'accurate_reporting', 'kept_to_terms', 'repaid_on_time']
    when 'operator' then array['reliability', 'communication', 'professionalism', 'timeliness', 'kept_commitments'] end;
$$;

-- Scores can never change, like the rating.
create or replace function public.review_scores_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.scores, new.written_after_opening) is distinct from (old.scores, old.written_after_opening) then
    raise exception 'reviews are append-only' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger deal_reviews_scores_guard before update on public.deal_reviews for each row execute function public.review_scores_guard();

-- Can the reviews of this loan be read by anyone but their writer? Internal.
create or replace function public.reviews_open(p_deal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) = 2 or coalesce(min(r.created_at) <= now() - interval '30 days', false) from public.deal_reviews r where r.deal_id = p_deal_id;
$$;

-- The same question from a member, for their own loans only. Used by the row rule below.
create or replace function public.can_read_reviews(p_deal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.strong_session() and public.deal_side(p_deal_id) is not null and public.reviews_open(p_deal_id);
$$;

alter policy deal_reviews_select_sides on public.deal_reviews
  using ((select public.strong_session()) and public.is_deal_party(deal_id)
         and (written_by = public.deal_side(deal_id) or public.can_read_reviews(deal_id)));

-- Which side is waiting, and until when. No row once the reviews are open.
create or replace function public.review_waiting(p_deal_id uuid)
returns table (written_by text, opens_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.written_by, r.created_at + interval '30 days' from public.deal_reviews r
   where r.deal_id = p_deal_id and public.strong_session() and public.deal_side(p_deal_id) is not null and not public.reviews_open(p_deal_id);
$$;

drop function public.write_deal_review(uuid, integer, text);
create function public.write_deal_review(p_deal_id uuid, p_rating integer, p_body text, p_scores jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_side text := public.deal_side(p_deal_id);
  words text := btrim(coalesce(p_body, ''));
  d public.deals%rowtype;
  names text[];
  first_one boolean;
begin
  if not public.strong_session() or my_side is null then raise exception 'not a party to this loan record' using errcode = '42501'; end if;
  if not public.deal_repaid(p_deal_id) then raise exception 'reviews open once you have both confirmed repayment' using errcode = '22023'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'choose a rating from 1 to 5' using errcode = '22023'; end if;
  names := public.review_score_names(my_side);
  if p_scores is null or jsonb_typeof(p_scores) <> 'object'
     or (select array_agg(k order by k) from jsonb_object_keys(p_scores) k) is distinct from (select array_agg(n order by n) from unnest(names) n)
     or exists (select 1 from jsonb_each(p_scores) s where s.value::text !~ '^[1-5]$') then
    raise exception 'give each point a score from 1 to 5' using errcode = '22023';
  end if;
  if char_length(words) not between 30 and 1000 then raise exception 'write 30 to 1,000 characters about how it went' using errcode = '22023'; end if;
  -- One at a time on a loan, so two reviews sent together cannot both think they are first.
  select * into d from public.deals x where x.id = p_deal_id for update;
  first_one := not exists (select 1 from public.deal_reviews r where r.deal_id = p_deal_id);
  insert into public.deal_reviews (deal_id, written_by, rating, body, scores, written_after_opening)
  values (p_deal_id, my_side, p_rating, words, p_scores, public.reviews_open(p_deal_id))
  on conflict (deal_id, written_by) do nothing;
  if not found then raise exception 'you have already reviewed this loan' using errcode = '22023'; end if;
  perform public.notify_member(case my_side when 'investor' then d.operator_id else d.investor_id end, case when first_one then 'review_waiting' else 'review_received' end, d.id);
  perform public.write_audit('review.written', 'deal:' || p_deal_id, null);
end;
$$;

drop function public.operator_reviews(uuid);
create function public.operator_reviews(p_operator_id uuid)
returns table (id uuid, rating integer, body text, written_at timestamptz, wording_removed boolean, reply text, reply_removed boolean, scores jsonb, written_after_opening boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.rating, r.body, date_trunc('month', r.created_at), r.removed_at is not null, r.reply, r.reply_removed_at is not null, r.scores, r.written_after_opening
  from public.deal_reviews r join public.deals d on d.id = r.deal_id
  where d.operator_id = p_operator_id and r.written_by = 'investor'
    and public.reviews_open(d.id)
    and public.integrity_status(d.id) = 'clear'
    and public.strong_session()
    and (d.operator_id = auth.uid() or (public.has_role('investor') and public.feature_open_with('listings', d.operator_id)))
  order by r.created_at desc;
$$;

-- Replying, reporting and downloading must not reveal a hidden review either.
do $$
declare
  edit record;
  def text;
begin
  for edit in select * from (values
    ('public.reply_to_review(uuid, text)',
     'if r.replied_at is not null then',
     'if not public.reviews_open(r.deal_id) then raise exception ''you can reply once you can read the review'' using errcode = ''22023''; end if;
  if r.replied_at is not null then'),
    ('public.report_update_or_review(text, uuid, text)',
     'where r.id = p_id and (public.deal_side(r.deal_id) is not null',
     'where r.id = p_id and public.reviews_open(r.deal_id) and (public.deal_side(r.deal_id) is not null'),
    ('public.export_my_data()',
     '''reply_wording_removed_at'', r.reply_removed_at) order by r.created_at), ''[]'') from public.deal_reviews r where r.deal_id = d.id)',
     '''reply_wording_removed_at'', r.reply_removed_at, ''scores'', r.scores, ''written_after_the_other_opened'', r.written_after_opening) order by r.created_at), ''[]'') from public.deal_reviews r where r.deal_id = d.id and (r.written_by = s.side or public.reviews_open(d.id)))')
  ) as t(fn, was, becomes) loop
    def := pg_get_functiondef(edit.fn::regprocedure);
    if array_length(string_to_array(def, edit.was), 1) <> 2 then raise exception '%: place to add blind reviews not found', edit.fn; end if;
    execute replace(def, edit.was, edit.becomes);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. A paused account, for the other side of a loan
-- -----------------------------------------------------------------------------
create or replace function public.other_side_paused(p_deal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.strong_session() and exists (
    select 1 from public.deals d where d.id = p_deal_id and d.status = 'active'
      and public.is_suspended(case public.deal_side(d.id) when 'operator' then d.investor_id when 'investor' then d.operator_id end));
$$;

create or replace function public.tell_other_sides_of_pause()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.notify_member(case when d.operator_id = new.user_id then d.investor_id else d.operator_id end,
                               case when tg_op = 'INSERT' then 'other_side_paused' else 'other_side_back' end, d.id)
     from public.deals d where d.status = 'active' and new.user_id in (d.operator_id, d.investor_id);
  return null;
end;
$$;
create trigger member_suspensions_tell_start after insert on public.member_suspensions
  for each row when (new.lifted_at is null) execute function public.tell_other_sides_of_pause();
create trigger member_suspensions_tell_end after update of lifted_at on public.member_suspensions
  for each row when (old.lifted_at is null and new.lifted_at is not null) execute function public.tell_other_sides_of_pause();

-- -----------------------------------------------------------------------------
-- 3. Settled disputes on the track record
-- -----------------------------------------------------------------------------
do $$
declare
  edit record;
  def text;
  settled constant text := 'exists (select 1 from public.milestone_events e where e.deal_id = l.id and e.kind = ''dispute'')
           and not exists (select 1 from public.deal_milestones m where m.deal_id = l.id and public.milestone_status(m.id) = ''disputed'')';
begin
  for edit in select * from (values
    ('public.track_record_loans(uuid)', 'disputed boolean, investor_id uuid)', 'disputed boolean, investor_id uuid, dispute_settled boolean)',
     E'         l.investor_id\n  from c l;', E'         l.investor_id,\n         ' || settled || E'\n  from c l;'),
    ('public.my_track_record()', 'disputed boolean, lender_ref integer)', 'disputed boolean, lender_ref integer, dispute_settled boolean)',
     E'dense_rank() over (order by l.investor_id)::integer end\n', E'dense_rank() over (order by l.investor_id)::integer end,\n         l.dispute_settled\n'),
    ('public.track_record_for_share(text)', 'terms_differ integer)', 'terms_differ integer, dispute_settled boolean)',
     'rep, rep_conf, differ', 'rep, rep_conf, differ, l.dispute_settled'),
    ('public.visitor_track_record(text)', '''disputed'', l.disputed,', '''disputed'', l.disputed, ''dispute_settled'', l.dispute_settled,', null, null)
  ) as t(fn, was, becomes, was2, becomes2) loop
    def := pg_get_functiondef(edit.fn::regprocedure);
    if array_length(string_to_array(def, edit.was), 1) <> 2 or (edit.was2 is not null and array_length(string_to_array(def, edit.was2), 1) <> 2) then
      raise exception '%: place to add settled disputes not found', edit.fn;
    end if;
    def := replace(def, edit.was, edit.becomes);
    if edit.was2 is not null then
      def := replace(def, edit.was2, edit.becomes2);
      execute 'drop function ' || edit.fn; -- the columns it returns change
    end if;
    execute def;
  end loop;
end;
$$;
comment on function public.track_record_loans(uuid) is
  'Internal: every loan on an operator''s record with how we know about it. Not callable by members; use my_track_record() or track_record_for_share().';

-- -----------------------------------------------------------------------------
-- 4. The activity log, for administrators
-- -----------------------------------------------------------------------------
-- Names staff only. A member is shown as "a member" with a link that is itself logged when opened.
create or replace function public.staff_activity(p_before bigint default null, p_staff_only boolean default false)
returns table (id bigint, happened_at timestamptz, actor_id uuid, staff_name text, by_staff boolean, action text, target text, reason text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin_aal2() then raise exception 'administrators with two-step sign-in only' using errcode = '42501'; end if;
  perform public.write_audit('staff.activity_opened', case when p_before is not null then 'before:' || p_before end, null);
  return query
    select a.id, a.created_at, a.actor_id, case when s.is_staff then coalesce(p.full_name, 'No name') end, s.is_staff, a.action, a.target, a.reason
      from public.audit_log a
      cross join lateral (select exists (select 1 from public.staff_roles r where r.user_id = a.actor_id) as is_staff) s
      left join public.profiles p on p.id = a.actor_id
     where (p_before is null or a.id < p_before) and (s.is_staff or not coalesce(p_staff_only, false))
     order by a.id desc limit 51;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Deletion periods for questions and complaints
-- -----------------------------------------------------------------------------
do $$
declare
  edit record;
  def text := (select pg_get_constraintdef(oid) from pg_constraint where conname = 'retention_periods_kind_check');
begin
  if strpos(def, '''contact_messages''::text') = 0 then raise exception 'retention_periods_kind_check: place to add questions not found'; end if;
  alter table public.retention_periods drop constraint retention_periods_kind_check;
  execute 'alter table public.retention_periods add constraint retention_periods_kind_check ' || replace(def, '''contact_messages''::text', '''contact_messages''::text, ''help_questions''::text, ''complaints''::text');

  for edit in select * from (values
    ('public.retention_due(text, interval)',
     '    when ''invitations'' then',
     '    when ''help_questions'' then
      return query select h.id::text from public.help_requests h where h.kind <> ''complaint'' and h.answered_at < cutoff;
    when ''complaints'' then
      return query select h.id::text from public.help_requests h where h.kind = ''complaint'' and h.answered_at < cutoff;
    when ''invitations'' then'),
    ('public.run_retention()',
     '      when ''invitations'' then',
     '      when ''help_questions'', ''complaints'' then delete from public.help_requests h where h.id = any (ids::uuid[]);
      when ''invitations'' then')
  ) as t(fn, was, becomes) loop
    def := pg_get_functiondef(edit.fn::regprocedure);
    if array_length(string_to_array(def, edit.was), 1) <> 2 then raise exception '%: place to add questions not found', edit.fn; end if;
    execute replace(def, edit.was, edit.becomes);
  end loop;
end;
$$;
insert into public.retention_periods (kind, keep_for) values ('help_questions', '12 months'), ('complaints', '6 years'); -- drafts, switched off like the rest

-- =============================================================================
-- Privileges
-- =============================================================================
do $$
declare f text;
begin
  foreach f in array array['review_score_names(text)', 'review_scores_guard()', 'reviews_open(uuid)', 'tell_other_sides_of_pause()', 'track_record_loans(uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['can_read_reviews(uuid)', 'review_waiting(uuid)', 'write_deal_review(uuid, integer, text, jsonb)', 'operator_reviews(uuid)', 'other_side_paused(uuid)',
    'my_track_record()', 'track_record_for_share(text)', 'staff_activity(bigint, boolean)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end;
$$;
grant execute on function public.track_record_loans(uuid) to service_role;
