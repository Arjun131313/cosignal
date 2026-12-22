-- =============================================================================
-- Bring in past loans.
--
-- An operator lists loans that are already finished, one lender at a time, and
-- sends that lender one invitation. The lender is asked one thing about each:
-- was it repaid in full, and when? They answer before seeing what the operator
-- said.
--
--   * These are memories written down afterwards, so they are kept apart from
--     loan records: they never count towards "repaid on time", and never mix
--     with loans that both sides confirmed as they happened.
--   * No answer: the loan stays self-reported. Both answers agree (same outcome,
--     dates within 14 days): confirmed by both. Otherwise the two sides differ,
--     and the record says so.
--   * Once a lender has answered anything, nothing in that group can be removed.
--     Either side can add a corrected answer; earlier ones stay.
--   * If the two people look connected, the loans stay self-reported until staff
--     have looked, as with loan records.
-- =============================================================================

create table public.past_loan_groups (
  id              uuid primary key default gen_random_uuid(),
  operator_id     uuid not null references public.profiles (id),
  investor_id     uuid references public.profiles (id),
  label           text check (char_length(btrim(label)) between 1 and 80),
  code_hash       text unique,
  code_expires_at timestamptz,
  created_at      timestamptz not null default now(),
  joined_at       timestamptz,
  link_kind       text check (link_kind in ('lender_is_officer', 'shared_surname')),
  link_outcome    text check (link_outcome in ('cleared', 'upheld')),
  link_reason     text check (char_length(btrim(link_reason)) between 5 and 1000),
  link_decided_at timestamptz,
  link_decided_by uuid references public.profiles (id),
  constraint past_loan_groups_sides_differ check (operator_id is distinct from investor_id),
  constraint past_loan_groups_decision check ((link_outcome is null) = (link_decided_at is null) and (link_outcome is null or (link_kind is not null and link_reason is not null)))
);
create index past_loan_groups_operator_idx on public.past_loan_groups (operator_id);
create index past_loan_groups_investor_idx on public.past_loan_groups (investor_id) where investor_id is not null;
comment on table public.past_loan_groups is
  'Finished loans between one operator and one lender, brought in afterwards. label is the operator''s private note of who the lender is.';

create table public.past_loans (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.past_loan_groups (id),
  title         text not null check (char_length(btrim(title)) between 3 and 120),
  amount_pounds integer not null check (amount_pounds between 1 and 100000000),
  start_on      date not null,
  due_on        date not null check (due_on > start_on),
  created_at    timestamptz not null default now()
);
create index past_loans_group_idx on public.past_loans (group_id);

create table public.past_loan_answers (
  id         bigint generated always as identity primary key,
  loan_id    uuid not null references public.past_loans (id),
  side       text not null check (side in ('operator', 'investor')),
  outcome    text not null check (outcome in ('repaid', 'not_repaid', 'not_recognised')),
  repaid_on  date,
  created_at timestamptz not null default now(),
  constraint past_loan_answers_date check ((outcome = 'repaid') = (repaid_on is not null)),
  constraint past_loan_answers_operator check (side = 'investor' or outcome <> 'not_recognised')
);
create index past_loan_answers_loan_idx on public.past_loan_answers (loan_id, side, id desc);

alter table public.past_loan_groups  enable row level security;
alter table public.past_loans        enable row level security;
alter table public.past_loan_answers enable row level security;
-- No policies and no grants: everything goes through the functions below.
revoke all on table public.past_loan_groups, public.past_loans, public.past_loan_answers from public, anon, authenticated, service_role;

-- History. Rows go only inside erase_past_loans().
create or replace function public.past_loans_block_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and current_setting('cosignal.erasing_past_loans', true) = 'on' then return old; end if;
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end;
$$;
create trigger past_loans_append_only before update or delete on public.past_loans for each row execute function public.past_loans_block_changes();
create trigger past_loan_answers_append_only before update or delete on public.past_loan_answers for each row execute function public.past_loans_block_changes();
create trigger past_loan_groups_no_delete before delete on public.past_loan_groups for each row execute function public.past_loans_block_changes();
create trigger past_loans_no_truncate before truncate on public.past_loans for each statement execute function public.past_loans_block_changes();
create trigger past_loan_answers_no_truncate before truncate on public.past_loan_answers for each statement execute function public.past_loans_block_changes();
create trigger past_loan_groups_no_truncate before truncate on public.past_loan_groups for each statement execute function public.past_loans_block_changes();

create or replace function public.erase_past_loans(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('cosignal.erasing_past_loans', 'on', true);
  delete from public.past_loan_answers a using public.past_loans l where l.id = a.loan_id and l.group_id = p_group_id;
  delete from public.past_loans where group_id = p_group_id;
  delete from public.past_loan_groups where id = p_group_id;
  perform set_config('cosignal.erasing_past_loans', '', true);
end;
$$;

create or replace function public.past_loans_answered(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.past_loan_answers a join public.past_loans l on l.id = a.loan_id where l.group_id = p_group_id and a.side = 'investor');
$$;

-- Each side's latest answer, and what the two add up to.
create or replace function public.past_loan_results(p_group_id uuid)
returns table (
  loan_id uuid, title text, amount_pounds integer, start_on date, due_on date, created_at timestamptz,
  op_outcome text, op_repaid_on date, inv_outcome text, inv_repaid_on date, state text, result text
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.title, l.amount_pounds, l.start_on, l.due_on, l.created_at,
         o.outcome, o.repaid_on, i.outcome, i.repaid_on, s.state,
         -- Where both agree, the lender's date decides whether it was late.
         case when o.outcome = 'not_repaid' then 'not_repaid'
              when (case when s.state = 'both' or s.state = 'review' then i.repaid_on else o.repaid_on end) > l.due_on then 'repaid_late'
              else 'repaid_by_due' end
    from public.past_loans l
    join public.past_loan_groups g on g.id = l.group_id
    join lateral (select a.outcome, a.repaid_on from public.past_loan_answers a where a.loan_id = l.id and a.side = 'operator' order by a.id desc limit 1) o on true
    left join lateral (select a.outcome, a.repaid_on from public.past_loan_answers a where a.loan_id = l.id and a.side = 'investor' order by a.id desc limit 1) i on true
    cross join lateral (select case
      when i.outcome is null then 'self_reported'
      when i.outcome <> o.outcome or abs(i.repaid_on - o.repaid_on) > 14 then 'differ'
      when g.link_kind is not null and g.link_outcome is distinct from 'cleared' then 'review'
      else 'both' end as state) s
   where l.group_id = p_group_id
   order by l.start_on, l.id;
$$;

-- The same two facts loan records are checked for. Stored as a kind only.
create or replace function public.past_loans_link(p_operator uuid, p_investor uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with n as (select (select full_name from public.profiles where id = p_operator) as op, (select full_name from public.profiles where id = p_investor) as inv)
  select case
    when exists (
      select 1 from public.company_officers o join public.companies c on c.id = o.company_id
       where o.resigned_on is null
         and ((c.owner_id = p_operator and cardinality(public.name_tokens(n.inv)) >= 2 and public.name_tokens(n.inv) <@ public.name_tokens(o.name))
           or (c.owner_id = p_investor and cardinality(public.name_tokens(n.op)) >= 2 and public.name_tokens(n.op) <@ public.name_tokens(o.name)))) then 'lender_is_officer'
    when public.surname_of(n.op) = public.surname_of(n.inv) then 'shared_surname' end
  from n;
$$;

create or replace function public.join_past_loans(p_group_id uuid, p_investor uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.past_loan_groups g
     set investor_id = p_investor, joined_at = now(), code_hash = null, code_expires_at = null, link_kind = public.past_loans_link(g.operator_id, p_investor)
   where g.id = p_group_id and g.investor_id is null;
$$;

create or replace function public.new_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  -- 64 random bits, as for loan and staff invitations.
  select upper(substr(x, 1, 4) || '-' || substr(x, 5, 4) || '-' || substr(x, 9, 4) || '-' || substr(x, 13, 4))
    from (select md5(gen_random_uuid()::text || gen_random_uuid()::text) as x) r;
$$;

revoke all on function public.past_loans_block_changes(), public.erase_past_loans(uuid), public.past_loans_answered(uuid), public.past_loan_results(uuid),
  public.past_loans_link(uuid, uuid), public.join_past_loans(uuid, uuid), public.new_invite_code() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- What members can do
-- -----------------------------------------------------------------------------
create or replace function public.check_past_answer(p_outcome text, p_repaid_on date, p_start_on date)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_outcome = 'repaid' and p_repaid_on is null then raise exception 'enter the date it was repaid' using errcode = '22023'; end if;
  if p_outcome = 'repaid' and (p_repaid_on < p_start_on or p_repaid_on > current_date) then
    raise exception 'the repayment date must be after the loan started and not in the future' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.check_past_answer(text, date, date) from public, anon, authenticated;

create or replace function public.add_past_loans(p_label text, p_loans jsonb)
returns table (group_id uuid, invite_code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select public.member_uid());
  code text := public.new_invite_code();
  g uuid;
  l record;
  new_id uuid;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if not exists (select 1 from public.member_roles m where m.user_id = me and m.role = 'operator') then
    raise exception 'you need the operator role to bring in past loans' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_label, ''))) not between 1 and 80 then
    raise exception 'say which lender this is, in up to 80 characters' using errcode = '22023';
  end if;
  if jsonb_typeof(p_loans) is distinct from 'array' or jsonb_array_length(p_loans) not between 1 and 20 then
    raise exception 'add between 1 and 20 loans at a time' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('past-loans:' || me));
  if (select count(*) from public.past_loans x join public.past_loan_groups y on y.id = x.group_id where y.operator_id = me) + jsonb_array_length(p_loans) > 200 then
    raise exception 'you can bring in up to 200 past loans' using errcode = '54000';
  end if;

  insert into public.past_loan_groups (operator_id, label, code_hash, code_expires_at)
  values (me, btrim(p_label), public.invite_code_hash(code), now() + interval '30 days') returning id into g;
  for l in select * from jsonb_to_recordset(p_loans) as x(title text, amount integer, start_on date, due_on date, outcome text, repaid_on date) loop
    if char_length(btrim(coalesce(l.title, ''))) not between 3 and 120 then raise exception 'each loan needs a name of 3 to 120 characters' using errcode = '22023'; end if;
    if l.amount is null or l.amount not between 1 and 100000000 then raise exception 'each loan needs an amount between £1 and £100,000,000' using errcode = '22023'; end if;
    if l.start_on is null or l.due_on is null or l.due_on <= l.start_on then raise exception 'the due date must be after the start date' using errcode = '22023'; end if;
    if l.due_on > current_date and l.outcome is distinct from 'repaid' then raise exception 'a loan that is still running belongs in loan records' using errcode = '22023'; end if;
    if l.outcome is null or l.outcome not in ('repaid', 'not_repaid') then raise exception 'say whether each loan was repaid in full' using errcode = '22023'; end if;
    perform public.check_past_answer(l.outcome, l.repaid_on, l.start_on);
    insert into public.past_loans (group_id, title, amount_pounds, start_on, due_on) values (g, btrim(l.title), l.amount, l.start_on, l.due_on) returning id into new_id;
    insert into public.past_loan_answers (loan_id, side, outcome, repaid_on) values (new_id, 'operator', l.outcome, case when l.outcome = 'repaid' then l.repaid_on end);
  end loop;
  perform public.write_audit('past_loans.added', 'past_loans:' || g, 'count=' || jsonb_array_length(p_loans));
  return query select g, code;
end;
$$;

-- A new code, for one that ran out or went to the wrong person. Only while the
-- lender has answered nothing: after that the group belongs to them both.
create or replace function public.renew_past_loans_code(p_group_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select public.member_uid());
  code text := public.new_invite_code();
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  perform 1 from public.past_loan_groups g where g.id = p_group_id and g.operator_id = me for update;
  if not found or public.past_loans_answered(p_group_id) then raise exception 'this invitation cannot be sent again' using errcode = 'P0002'; end if;
  update public.past_loan_groups
     set investor_id = null, joined_at = null, link_kind = null, link_outcome = null, link_reason = null, link_decided_at = null, link_decided_by = null,
         code_hash = public.invite_code_hash(code), code_expires_at = now() + interval '30 days'
   where id = p_group_id;
  perform public.write_audit('past_loans.code_renewed', 'past_loans:' || p_group_id, null);
  return code;
end;
$$;

create or replace function public.remove_past_loans(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select public.member_uid());
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  perform 1 from public.past_loan_groups g where g.id = p_group_id and g.operator_id = me for update;
  if not found or public.past_loans_answered(p_group_id) then
    raise exception 'the lender has answered, so these loans stay on the record' using errcode = '42501';
  end if;
  perform public.erase_past_loans(p_group_id);
  perform public.write_audit('past_loans.removed', 'past_loans:' || p_group_id, null);
end;
$$;

-- For someone who already has an account.
create or replace function public.open_past_loans(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select public.member_uid());
  g public.past_loan_groups%rowtype;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into g from public.past_loan_groups x
   where x.code_hash = public.invite_code_hash(p_code) and x.investor_id is null and x.code_expires_at > now() for update;
  if not found then raise exception 'this code is not valid or has expired' using errcode = 'P0002'; end if;
  if g.operator_id = me then raise exception 'you cannot answer for your own lender' using errcode = '42501'; end if;
  if not exists (select 1 from public.member_roles m where m.user_id = me and m.role = 'investor') then
    raise exception 'you need the investor role to join this loan record' using errcode = '42501';
  end if;
  perform public.join_past_loans(g.id, me);
  perform public.write_audit('past_loans.opened', 'past_loans:' || g.id, null);
  return g.id;
end;
$$;

create or replace function public.answer_past_loan(p_loan_id uuid, p_outcome text, p_repaid_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select public.member_uid());
  l public.past_loans%rowtype;
  my_side text;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  select x.* into l from public.past_loans x where x.id = p_loan_id;
  select case when g.investor_id = me then 'investor' when g.operator_id = me then 'operator' end into my_side
    from public.past_loan_groups g where g.id = l.group_id for update;
  if my_side is null then raise exception 'not a party to this loan' using errcode = '42501'; end if;
  if p_outcome is null or p_outcome not in ('repaid', 'not_repaid', 'not_recognised') or (my_side = 'operator' and p_outcome = 'not_recognised') then
    raise exception 'choose an answer' using errcode = '22023';
  end if;
  perform public.check_past_answer(p_outcome, p_repaid_on, l.start_on);
  if (select count(*) from public.past_loan_answers a where a.loan_id = p_loan_id and a.side = my_side) >= 10 then
    raise exception 'this answer has been changed too many times' using errcode = '54000';
  end if;
  insert into public.past_loan_answers (loan_id, side, outcome, repaid_on) values (p_loan_id, my_side, p_outcome, case when p_outcome = 'repaid' then p_repaid_on end);
  perform public.write_audit('past_loan.answered', 'past_loan:' || p_loan_id, 'side=' || my_side);
end;
$$;

-- Both sides' own view. The lender sees the operator's answer only after giving theirs.
create or replace function public.my_past_loans()
returns table (
  group_id uuid, my_side text, label text, other_name text, joined boolean, answered_any boolean, code_expires_at timestamptz, added_at timestamptz,
  loan_id uuid, title text, amount_pounds integer, start_on date, due_on date,
  my_outcome text, my_repaid_on date, their_outcome text, their_repaid_on date, state text, result text, changes integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, s.side, case when s.side = 'operator' then g.label end,
         (select p.full_name from public.profiles p where p.id = case when s.side = 'operator' then g.investor_id else g.operator_id end),
         g.investor_id is not null, public.past_loans_answered(g.id), case when s.side = 'operator' then g.code_expires_at end, g.created_at,
         r.loan_id, r.title, r.amount_pounds, r.start_on, r.due_on,
         case when s.side = 'operator' then r.op_outcome else r.inv_outcome end,
         case when s.side = 'operator' then r.op_repaid_on else r.inv_repaid_on end,
         case when s.side = 'operator' then r.inv_outcome when r.inv_outcome is not null then r.op_outcome end,
         case when s.side = 'operator' then r.inv_repaid_on when r.inv_outcome is not null then r.op_repaid_on end,
         r.state,
         case when s.side = 'operator' or r.inv_outcome is not null then r.result end,
         (select greatest(0, count(*) - count(distinct a.side))::integer from public.past_loan_answers a where a.loan_id = r.loan_id)
    from public.past_loan_groups g
    cross join lateral (select case when g.operator_id = (select public.member_uid()) then 'operator' else 'investor' end as side) s
    cross join lateral public.past_loan_results(g.id) r
   where (select public.member_uid()) in (g.operator_id, g.investor_id)
   order by g.created_at desc, r.start_on, r.loan_id;
$$;

-- Through the same private link as the rest of the track record: rounded
-- amounts, months, no names and no loan titles.
create or replace function public.past_loans_for_share(p_token text)
returns table (amount_pounds integer, start_month date, due_month date, state text, result text)
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(5000, (round(r.amount_pounds / 5000.0) * 5000))::integer, date_trunc('month', r.start_on)::date, date_trunc('month', r.due_on)::date, r.state, r.result
    from public.track_record_shares s
    join public.past_loan_groups g on g.operator_id = s.operator_id
    cross join lateral public.past_loan_results(g.id) r
   where (select public.member_uid()) is not null and s.revoked_at is null
     and s.token_hash = encode(sha256(convert_to(upper(btrim(coalesce(p_token, ''))), 'UTF8')), 'hex')
   order by r.start_on desc;
$$;

-- -----------------------------------------------------------------------------
-- Staff: groups where the two people look connected
-- -----------------------------------------------------------------------------
create or replace function public.past_loan_links()
returns table (group_id uuid, kind text, operator_name text, investor_name text, loans bigint, joined_at timestamptz, outcome text, reason text, decided_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.link_kind, o.full_name, i.full_name, (select count(*) from public.past_loans l where l.group_id = g.id), g.joined_at, g.link_outcome, g.link_reason, g.link_decided_at
    from public.past_loan_groups g join public.profiles o on o.id = g.operator_id join public.profiles i on i.id = g.investor_id
   where g.link_kind is not null and (select public.is_staff_aal2())
   order by g.joined_at;
$$;

create or replace function public.decide_past_loan_link(p_group_id uuid, p_outcome text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  if p_outcome is null or p_outcome not in ('cleared', 'upheld') or char_length(btrim(coalesce(p_reason, ''))) not between 5 and 1000 then
    raise exception 'choose an outcome and give a reason' using errcode = '22023';
  end if;
  update public.past_loan_groups set link_outcome = p_outcome, link_reason = btrim(p_reason), link_decided_at = now(), link_decided_by = (select auth.uid())
   where id = p_group_id and link_kind is not null and link_outcome is null;
  if not found then raise exception 'already decided' using errcode = 'P0002'; end if;
  perform public.write_audit('past_loans.link_' || p_outcome, 'past_loans:' || p_group_id, btrim(p_reason));
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['add_past_loans(text, jsonb)', 'renew_past_loans_code(uuid)', 'remove_past_loans(uuid)', 'open_past_loans(text)', 'answer_past_loan(uuid, text, date)',
                           'my_past_loans()', 'past_loans_for_share(text)', 'past_loan_links()', 'decide_past_loan_link(uuid, text, text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- The invitation also opens an account, with the same limits as a loan code
-- -----------------------------------------------------------------------------
create or replace function public.past_loans_code_opens_account(p_hash text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select g.id from public.past_loan_groups g
   where g.code_hash = p_hash and g.investor_id is null and g.code_expires_at > now()
     and not public.is_closed(g.operator_id)
     and (select count(*) from public.beta_invites b where b.invited_by = g.operator_id and b.used_at > now() - interval '30 days') < 25;
$$;
revoke all on function public.past_loans_code_opens_account(text) from public, anon, authenticated;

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
      or public.loan_code_opens_account(public.invite_code_hash(p_code)) is not null
      or public.past_loans_code_opens_account(public.invite_code_hash(p_code)) is not null;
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
  g uuid;
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));

  -- One statement, so two sign-ups with the same code cannot both succeed.
  update public.beta_invites i set used_at = now(), used_by = new.id
   where i.code_hash = given_hash
     and i.used_at is null and i.revoked_at is null and i.expires_at > now()
  returning i.side into given_role;

  if given_role is null and given_hash is not null then
    -- The same again for a loan code, or one for past loans. The lock makes
    -- sign-ups through one operator wait their turn, so the limit holds.
    select x.who into inviter from (
      select d.created_by as who from public.deals d where d.invite_code_hash = given_hash
      union all select p.operator_id from public.past_loan_groups p where p.code_hash = given_hash) x limit 1;
    if inviter is not null then perform pg_advisory_xact_lock(hashtext('loan-invite:' || inviter)); end if;
    inviter := null;

    -- The new lender gets a fresh 14 days to join.
    update public.deals d set invite_reserved_for = new.id, invite_expires_at = now() + interval '14 days'
     where d.id = public.loan_code_opens_account(given_hash)
       and d.invite_reserved_for is null and d.status = 'invited' and d.invite_code_hash = given_hash
    returning d.created_by into inviter;
    if inviter is null then
      select p.id, p.operator_id into g, inviter from public.past_loan_groups p
       where p.id = public.past_loans_code_opens_account(given_hash) and p.investor_id is null and p.code_hash = given_hash for update;
      if g is not null then perform public.join_past_loans(g, new.id); end if;
    end if;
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

-- -----------------------------------------------------------------------------
-- Closing an account, a copy of your data, and how long this is kept
-- -----------------------------------------------------------------------------
create or replace function public.past_loans_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare g record;
begin
  for g in select x.id, x.operator_id, public.past_loans_answered(x.id) as answered from public.past_loan_groups x
            where new.user_id in (x.operator_id, x.investor_id) for update loop
    if g.answered then
      update public.past_loan_groups set label = null, code_hash = null, code_expires_at = null where id = g.id; -- shared history stays, without the private note
    elsif g.operator_id = new.user_id then
      perform public.erase_past_loans(g.id);
    else
      update public.past_loan_groups set investor_id = null, joined_at = null, link_kind = null, link_outcome = null, link_reason = null, link_decided_at = null, link_decided_by = null where id = g.id;
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function public.past_loans_on_close() from public, anon, authenticated;
create trigger closed_accounts_past_loans after insert on public.closed_accounts for each row execute function public.past_loans_on_close();

-- No period: how long loan history with bad news in it is kept is the founder's decision.
do $$
declare def text := (select pg_get_constraintdef(oid) from pg_constraint where conname = 'retention_periods_kind_check');
begin
  if def is null or strpos(def, '''pilot_list''::text') = 0 then raise exception 'retention_periods: list of kinds not found'; end if;
  alter table public.retention_periods drop constraint retention_periods_kind_check;
  execute 'alter table public.retention_periods add constraint retention_periods_kind_check ' || replace(def, '''pilot_list''::text', '''pilot_list''::text, ''past_loans''::text');
end;
$$;
insert into public.retention_periods (kind) values ('past_loans');

do $$
declare
  def text;
  function_text text := E'    when ''introductions'' then';
begin
  def := pg_get_functiondef('public.export_my_data()'::regprocedure);
  if strpos(def, E'    ''invitation'', (select') = 0 then raise exception 'export_my_data(): place to add past loans not found'; end if;
  execute replace(def, E'    ''invitation'', (select', E'    ''past_loans'', (select coalesce(jsonb_agg(to_jsonb(x) - ''group_id'' - ''loan_id'' - ''code_expires_at'' - ''changes'' || jsonb_build_object(''answers'',
                  (select coalesce(jsonb_agg(jsonb_build_object(''from'', case when a.side = x.my_side then ''you'' else ''the other side'' end, ''answer'', a.outcome, ''repaid_on'', a.repaid_on, ''given_at'', a.created_at) order by a.id), ''[]'')
                     from public.past_loan_answers a where a.loan_id = x.loan_id and (a.side = x.my_side or x.their_outcome is not null)))), ''[]'') from public.my_past_loans() x),
    ''invitation'', (select');

  def := pg_get_functiondef('public.retention_due(text, interval)'::regprocedure);
  if strpos(def, function_text) = 0 then raise exception 'retention_due(): place not found'; end if;
  execute replace(def, function_text, E'    when ''past_loans'' then\n      return query select g.id::text from public.past_loan_groups g where g.created_at < cutoff;\n' || function_text);

  def := pg_get_functiondef('public.run_retention()'::regprocedure);
  function_text := E'      when ''introductions'' then';
  if strpos(def, function_text) = 0 then raise exception 'run_retention(): place not found'; end if;
  execute replace(def, function_text, E'      when ''past_loans'' then perform public.erase_past_loans(x::uuid) from unnest(ids) x;\n' || function_text);
end;
$$;
