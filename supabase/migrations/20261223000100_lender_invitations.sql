-- =============================================================================
-- One invitation for a lender.
--
-- Before: a new lender needed a code from staff to open an account, then a
-- second code from the operator to join the loan. Now the operator's loan code
-- does both, for one person and that one loan.
--
--   * Only codes made by an OPERATOR open an account, and only as an investor.
--     An operator still needs an invitation from staff, so someone let in this
--     way cannot add the operator role to their own account afterwards.
--   * The code opens one account. From then on only that person can join the
--     loan, from their Getting started page, without typing the code again.
--   * They can say "I do not recognise this loan", which ends the invitation.
--   * An operator can bring in at most 25 new people in 30 days. Every account
--     opened this way is listed for staff on /admin/invites with who sent it,
--     because someone could try to confirm their own loans with a second login.
-- =============================================================================

alter table public.deals add column invite_reserved_for uuid references public.profiles (id) on delete set null;
create index deals_invite_reserved_for_idx on public.deals (invite_reserved_for) where invite_reserved_for is not null;
comment on column public.deals.invite_reserved_for is
  'The person who opened an account with this loan''s code. Only they can join the loan. Not readable by members.';

alter table public.beta_invites add column invited_by uuid references public.profiles (id) on delete set null;
alter table public.beta_invites add column from_loan boolean not null default false; -- stays when the inviter closes their account
grant select (invited_by, from_loan) on public.beta_invites to authenticated; -- rows are staff only (row level security)
create index beta_invites_used_by_idx on public.beta_invites (used_by) where used_by is not null;
create index beta_invites_invited_by_idx on public.beta_invites (invited_by) where invited_by is not null;

-- Any way an invitation ends also ends the hold on it. (Clearing it later is
-- refused by deals_guard(), which would stop the held person's login being deleted.)
create or replace function public.release_loan_invite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.invite_reserved_for := null;
  return new;
end;
$$;
revoke all on function public.release_loan_invite() from public, anon, authenticated;
create trigger deals_release_loan_invite
  before update on public.deals
  for each row when (new.status <> 'invited' and new.invite_reserved_for is not null)
  execute function public.release_loan_invite();

-- True for someone let in by a loan code. Says only something about the caller.
create or replace function public.opened_by_loan_invite()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.beta_invites b where b.used_by = (select public.member_uid()) and b.from_loan);
$$;
revoke all on function public.opened_by_loan_invite() from public, anon;
grant execute on function public.opened_by_loan_invite() to authenticated;
create policy member_roles_operator_needs_staff_invite on public.member_roles
  as restrictive for insert to authenticated
  with check (role <> 'operator' or not (select public.opened_by_loan_invite()));

-- The one place that says whether a loan code may open an account. Internal.
create or replace function public.loan_code_opens_account(p_hash text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.id from public.deals d
   where d.invite_code_hash = p_hash and d.status = 'invited' and d.creator_side = 'operator'
     and d.invite_reserved_for is null and d.invite_expires_at > now()
     and not public.is_closed(d.created_by)
     and (select count(*) from public.beta_invites b
           where b.invited_by = d.created_by and b.used_at > now() - interval '30 days') < 25;
$$;
revoke all on function public.loan_code_opens_account(text) from public, anon, authenticated;

create or replace function public.can_sign_up(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_switches s where s.key = 'open_sign_up' and s.enabled)
      or exists (select 1 from public.beta_invites i
                 where i.code_hash = public.invite_code_hash(p_code)
                   and i.used_at is null and i.revoked_at is null and i.expires_at > now())
      or public.loan_code_opens_account(public.invite_code_hash(p_code)) is not null;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  given_hash text := public.invite_code_hash(new.raw_user_meta_data ->> 'invite_code');
  given_role text;
  inviter uuid;
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));

  -- One statement, so two sign-ups with the same code cannot both succeed.
  update public.beta_invites i set used_at = now(), used_by = new.id
   where i.code_hash = given_hash
     and i.used_at is null and i.revoked_at is null and i.expires_at > now()
  returning i.side into given_role;

  if given_role is null and given_hash is not null then
    -- The same again for a loan code. The new lender gets a fresh 14 days to join.
    -- The lock makes sign-ups through one operator wait their turn, so the limit holds.
    perform pg_advisory_xact_lock(hashtext('loan-invite:' || d.created_by)) from public.deals d where d.invite_code_hash = given_hash;
    update public.deals d set invite_reserved_for = new.id, invite_expires_at = now() + interval '14 days'
     where d.id = public.loan_code_opens_account(given_hash)
       and d.invite_reserved_for is null and d.status = 'invited' and d.invite_code_hash = given_hash
    returning d.created_by into inviter;
    if inviter is not null then
      given_role := 'investor';
      insert into public.beta_invites (code_hash, label, side, used_at, used_by, invited_by, from_loan)
      values (given_hash, 'Loan invitation', 'investor', now(), new.id, inviter, true)
      on conflict (code_hash) do update set used_at = now(), used_by = new.id, invited_by = excluded.invited_by;
    end if;
  end if;

  if given_role is not null then
    insert into public.member_roles (user_id, role) values (new.id, given_role);
  elsif not exists (select 1 from public.platform_switches s where s.key = 'open_sign_up' and s.enabled) then
    raise exception 'sign-up is by invitation only' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Joining, shared by "with a code" and "the loan I was invited to". Internal:
-- the callers below have checked who is asking and locked the row.
create or replace function public.join_deal(
  d public.deals, me uuid,
  p_amount_pounds integer, p_rate_pct numeric, p_term_months integer, p_start_on date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_side text := case when d.creator_side = 'operator' then 'investor' else 'operator' end;
begin
  if d.created_by = me then
    raise exception 'you cannot accept your own invite' using errcode = '42501';
  end if;
  if not exists (select 1 from public.member_roles m where m.user_id = me and m.role = my_side) then
    raise exception 'you need the % role to join this loan record', my_side using errcode = '42501';
  end if;
  update public.deals set
    operator_id = case when my_side = 'operator' then me else operator_id end,
    investor_id = case when my_side = 'investor' then me else investor_id end,
    status = 'active', accepted_at = now(), invite_code_hash = null, invite_expires_at = null, invite_reserved_for = null
  where id = d.id;
  insert into public.deal_terms (deal_id, party, recorded_by, amount_pounds, rate_pct, term_months, start_on)
  values (d.id, my_side, me, p_amount_pounds, p_rate_pct, p_term_months, p_start_on);
  perform public.write_audit('deal.accepted', 'deal:' || d.id, 'side=' || my_side);
  return d.id;
end;
$$;
revoke all on function public.join_deal(public.deals, uuid, integer, numeric, integer, date) from public, anon, authenticated;

create or replace function public.accept_deal_invite(
  p_code text, p_amount_pounds integer, p_rate_pct numeric, p_term_months integer, p_start_on date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select public.member_uid());
  d public.deals%rowtype;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  perform public.check_terms(p_amount_pounds, p_rate_pct, p_term_months, p_start_on);
  select * into d from public.deals
   where invite_code_hash = public.invite_code_hash(p_code) and status = 'invited'
   for update;
  if not found or d.invite_expires_at < now() or (d.invite_reserved_for is not null and d.invite_reserved_for <> me) then
    raise exception 'this code is not valid or has expired' using errcode = 'P0002';
  end if;
  return public.join_deal(d, me, p_amount_pounds, p_rate_pct, p_term_months, p_start_on);
end;
$$;

-- The loans waiting for the person who opened their account with a loan code.
-- The operator's terms are not shown: the lender records their own first.
create or replace function public.my_loan_invites()
returns table (deal_id uuid, title text, from_name text, expires_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.title, p.full_name, d.invite_expires_at
    from public.deals d join public.profiles p on p.id = d.created_by
   where d.invite_reserved_for = (select public.member_uid()) and d.status = 'invited' and d.invite_expires_at > now()
   order by d.created_at;
$$;

create or replace function public.accept_my_loan_invite(
  p_deal_id uuid, p_amount_pounds integer, p_rate_pct numeric, p_term_months integer, p_start_on date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select public.member_uid());
  d public.deals%rowtype;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  perform public.check_terms(p_amount_pounds, p_rate_pct, p_term_months, p_start_on);
  select * into d from public.deals
   where id = p_deal_id and invite_reserved_for = me and status = 'invited' and invite_expires_at > now()
   for update;
  if not found then
    raise exception 'this invitation is no longer open' using errcode = 'P0002';
  end if;
  return public.join_deal(d, me, p_amount_pounds, p_rate_pct, p_term_months, p_start_on);
end;
$$;

create or replace function public.decline_my_loan_invite(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select public.member_uid());
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  update public.deals
     set status = 'withdrawn', invite_code_hash = null, invite_expires_at = null, invite_reserved_for = null
   where id = p_deal_id and invite_reserved_for = me and status = 'invited';
  if not found then
    raise exception 'this invitation is no longer open' using errcode = 'P0002';
  end if;
  perform public.write_audit('deal.declined', 'deal:' || p_deal_id, null);
end;
$$;

revoke all on function public.my_loan_invites()                                                    from public, anon;
revoke all on function public.accept_my_loan_invite(uuid, integer, numeric, integer, date)         from public, anon;
revoke all on function public.decline_my_loan_invite(uuid)                                         from public, anon;
grant execute on function public.my_loan_invites()                                                 to authenticated;
grant execute on function public.accept_my_loan_invite(uuid, integer, numeric, integer, date)      to authenticated;
grant execute on function public.decline_my_loan_invite(uuid)                                      to authenticated;

-- Closing an account: an invitation kept for them ends, and staff no longer
-- see who they invited. A trigger, so close_account() itself is not rewritten.
create or replace function public.forget_loan_invites()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.deals set status = 'withdrawn', invite_code_hash = null, invite_expires_at = null, invite_reserved_for = null
   where invite_reserved_for = new.user_id and status = 'invited';
  update public.beta_invites set invited_by = null where invited_by = new.user_id;
  return new;
end;
$$;
revoke all on function public.forget_loan_invites() from public, anon, authenticated;
create trigger closed_accounts_forget_loan_invites
  after insert on public.closed_accounts
  for each row execute function public.forget_loan_invites();

-- A member's copy of their data: the loan waiting for them, and the people
-- their invitations brought in (dates only). Added to whatever version of the
-- function is there, because other changes add to it too.
do $$
declare
  def text := pg_get_functiondef('public.export_my_data()'::regprocedure);
  anchor constant text := E'    ''invitation'', (select';
begin
  if strpos(def, anchor) = 0 then raise exception 'export_my_data(): place to add loan invitations not found'; end if;
  execute replace(def, anchor, E'    ''loan_invitations_waiting'', (select coalesce(jsonb_agg(jsonb_build_object(''loan'', d.title, ''from'', p.full_name, ''expires_at'', d.invite_expires_at) order by d.created_at), ''[]'')
                  from public.deals d join public.profiles p on p.id = d.created_by where d.invite_reserved_for = me and d.status = ''invited''),
    ''accounts_opened_by_your_invitations'', (select coalesce(jsonb_agg(b.used_at order by b.used_at), ''[]'') from public.beta_invites b where b.invited_by = me),
' || anchor);
end;
$$;
