-- =============================================================================
-- Stage 2 hardening, after a privacy review of 20261218000001_stage2_deals.sql
-- =============================================================================

-- 1. Staff may read deals only once they have completed two-step sign-in in
--    this session (AAL2), as the /admin pages already require. Otherwise a
--    staff login with just a password could read deals through the API.
create or replace function public.is_staff_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_staff() and coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$$;
revoke all on function public.is_staff_aal2() from public, anon;
grant execute on function public.is_staff_aal2() to authenticated, service_role;

drop policy deals_select_staff on public.deals;
create policy deals_select_staff on public.deals
  for select to authenticated
  using ((select public.is_staff_aal2()));

drop policy deal_terms_select_party on public.deal_terms;
create policy deal_terms_select_party on public.deal_terms
  for select to authenticated
  using (public.is_deal_party(deal_id) or (select public.is_staff_aal2()));

drop policy deal_milestones_select_party on public.deal_milestones;
create policy deal_milestones_select_party on public.deal_milestones
  for select to authenticated
  using (public.is_deal_party(deal_id) or (select public.is_staff_aal2()));

drop policy milestone_events_select_party on public.milestone_events;
create policy milestone_events_select_party on public.milestone_events
  for select to authenticated
  using (public.is_deal_party(deal_id) or (select public.is_staff_aal2()));

create or replace function public.deal_milestone_states(p_deal_id uuid)
returns table (id uuid, deal_id uuid, pos smallint, title text, status text,
               operator_position text, investor_position text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.deal_id, m.pos, m.title,
         public.milestone_status(m.id),
         public.milestone_party_position(m.id, 'operator'),
         public.milestone_party_position(m.id, 'investor')
  from public.deal_milestones m
  where m.deal_id = p_deal_id
    and (public.is_deal_party(p_deal_id) or public.is_staff_aal2())
  order by m.pos;
$$;

-- 2. Nobody reads the invite code hash through the API (members see their
--    deals through my_deals, which leaves it out).
revoke select on public.deals from authenticated;
grant select (id, title, created_by, creator_side, operator_id, investor_id, status,
              invite_expires_at, created_at, accepted_at) on public.deals to authenticated;

-- 3. Server code (service_role) cannot read private messages, and cannot
--    insert or change deals directly: only the functions above do that.
revoke select on public.deal_messages from service_role;
revoke insert, update on public.deals from service_role;

-- 4. Invite codes: use all 64 bits (see comment inside).
create or replace function public.create_deal(
  p_title text, p_side text,
  p_amount_pounds integer, p_rate_pct numeric, p_term_months integer, p_start_on date
)
returns table (deal_id uuid, invite_code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  code text;
  new_id uuid;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_side not in ('operator', 'investor') then
    raise exception 'side must be operator or investor' using errcode = '22023';
  end if;
  if not exists (select 1 from public.member_roles m where m.user_id = me and m.role = p_side) then
    raise exception 'you need the % role to record a loan on that side', p_side using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 3 and 120 then
    raise exception 'title must be 3 to 120 characters' using errcode = '22023';
  end if;
  perform public.check_terms(p_amount_pounds, p_rate_pct, p_term_months, p_start_on);

  -- 16 hex characters (64 bits) from an MD5 of two random UUIDs, shown as
  -- XXXX-XXXX-XXXX-XXXX. (Taking characters straight from one UUID would
  -- always include its fixed version digit.)
  code := upper(substr(md5(gen_random_uuid()::text || gen_random_uuid()::text), 1, 16));
  code := substr(code, 1, 4) || '-' || substr(code, 5, 4) || '-' || substr(code, 9, 4) || '-' || substr(code, 13, 4);

  insert into public.deals (title, created_by, creator_side, operator_id, investor_id, invite_code_hash, invite_expires_at)
  values (btrim(p_title), me, p_side,
          case when p_side = 'operator' then me end,
          case when p_side = 'investor' then me end,
          public.invite_code_hash(code), now() + interval '14 days')
  returning id into new_id;

  insert into public.deal_terms (deal_id, party, recorded_by, amount_pounds, rate_pct, term_months, start_on)
  values (new_id, p_side, me, p_amount_pounds, p_rate_pct, p_term_months, p_start_on);

  insert into public.deal_milestones (deal_id, pos, title)
  select new_id, s.pos, s.title from public.standard_milestones() s;

  perform public.log_event('deal.created', 'deal:' || new_id, 'side=' || p_side);
  return query select new_id, code;
end;
$$;

-- 5. Check the caller is a party before taking a lock, and do not reveal
--    whether a milestone id exists.
create or replace function public.record_milestone_event(p_milestone_id uuid, p_kind text, p_note text default null)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  m public.deal_milestones%rowtype;
  my_side text;
  my_pos text;
  current_status text;
  note text := nullif(btrim(coalesce(p_note, '')), '');
  new_id bigint;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_kind not in ('confirm', 'dispute', 'delay', 'evidence', 'cancel') then
    raise exception 'unknown action' using errcode = '22023';
  end if;
  if note is not null and char_length(note) > 1000 then
    raise exception 'note must be 1,000 characters or fewer' using errcode = '22023';
  end if;

  -- Check the caller is a party BEFORE locking anything, and give the same
  -- answer whether the milestone does not exist or belongs to someone else.
  select * into m from public.deal_milestones where id = p_milestone_id;
  my_side := case when found then public.deal_side(m.deal_id) end;
  if my_side is null then raise exception 'not a party to this loan record' using errcode = '42501'; end if;
  -- Serialise events on one deal so two quick clicks cannot race.
  perform 1 from public.deals where id = m.deal_id for update;
  if (select status from public.deals where id = m.deal_id) <> 'active' then
    raise exception 'this loan record is not active yet' using errcode = '42501';
  end if;

  current_status := public.milestone_status(m.id);
  my_pos := public.milestone_party_position(m.id, my_side);

  if current_status = 'cancelled' then
    raise exception 'this milestone was cancelled by both parties' using errcode = '42501';
  end if;
  if p_kind in ('dispute', 'delay', 'cancel', 'evidence') and note is null then
    raise exception 'please add a short note' using errcode = '22023';
  end if;
  if p_kind = 'confirm' and my_pos = 'confirm' then
    raise exception 'you have already confirmed this milestone' using errcode = '22023';
  end if;
  if p_kind = 'dispute' and my_pos = 'dispute' then
    raise exception 'you have already disputed this milestone' using errcode = '22023';
  end if;
  if p_kind = 'cancel' and current_status in ('both', 'evidence') then
    raise exception 'a milestone confirmed by both parties cannot be cancelled' using errcode = '42501';
  end if;
  if p_kind = 'cancel' and exists (
       select 1 from public.milestone_events e
       where e.milestone_id = m.id and e.party = my_side and e.kind = 'cancel') then
    raise exception 'you have already asked to cancel this milestone' using errcode = '22023';
  end if;

  insert into public.milestone_events (milestone_id, deal_id, actor_id, party, kind, note)
  values (m.id, m.deal_id, me, my_side, p_kind, note)
  returning id into new_id;

  perform public.log_event('milestone.' || p_kind, 'milestone:' || m.id, 'deal=' || m.deal_id || ' side=' || my_side);
  return new_id;
end;
$$;
