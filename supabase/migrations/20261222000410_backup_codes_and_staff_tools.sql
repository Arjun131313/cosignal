-- =============================================================================
-- Backup codes, suspending an account, asking staff for help, and the staff
-- screens for members and disputed loans
--
-- 1. Eight one-time backup codes for two-step sign-in. A code does not sign
--    anyone in: it lets server code remove the lost authenticator app, so the
--    member (who has already given their password) sets up a new one.
-- 2. An administrator can suspend an account. A suspended member can do and
--    read nothing, and other members stop seeing their profile, listings and
--    shared track record. Loan records are untouched.
-- 3. A member can ask staff for help or complain, and read the answer.
-- 4. Staff can find a member and open a disputed loan. Every opening is logged.
--    Nothing here shows staff a private message or changes a loan record.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Backup codes
-- -----------------------------------------------------------------------------
create table public.two_step_backup_codes (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  code_hash  text not null,
  created_at timestamptz not null default now(),
  used_at    timestamptz,
  primary key (user_id, code_hash)
);
comment on table public.two_step_backup_codes is
  'One-time codes for replacing a lost authenticator app. Only a hash is kept, and nobody can read this table through the API.';

create or replace function public.make_two_step_backup_codes()
returns setof text
language plpgsql
security definer
set search_path = ''
as $$
declare
  code text;
begin
  if auth.uid() is null or not public.has_aal2() then
    raise exception 'finish two-step sign-in first' using errcode = '42501';
  end if;
  perform 1 from public.profiles p where p.id = auth.uid() for update;
  delete from public.two_step_backup_codes b where b.user_id = auth.uid();
  for i in 1..8 loop
    -- 64 random bits, as for invitation codes.
    code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    code := substr(code, 1, 4) || '-' || substr(code, 5, 4) || '-' || substr(code, 9, 4) || '-' || substr(code, 13, 4);
    insert into public.two_step_backup_codes (user_id, code_hash) values (auth.uid(), public.invite_code_hash(code));
    return next code;
  end loop;
  perform public.write_audit('two_step.codes_made', 'member:' || auth.uid(), null);
end;
$$;

create or replace function public.two_step_backup_codes_left()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.two_step_backup_codes b
   where b.user_id = auth.uid() and b.used_at is null and public.strong_session();
$$;

-- Called with the password only, because the phone is lost. Answers in words
-- instead of raising, so that a wrong try is kept and counted.
create or replace function public.use_two_step_backup_code(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  -- One try at a time, so quick repeats cannot slip under the limit.
  perform 1 from public.profiles p where p.id = me for update;
  if public.is_closed(me) then return 'wrong'; end if;
  if (select count(*) from public.audit_log a where a.actor_id = me and a.action = 'two_step.code_refused' and a.created_at > now() - interval '1 hour') >= 5 then
    return 'too_many';
  end if;
  update public.two_step_backup_codes b set used_at = now()
   where b.user_id = me and b.used_at is null and b.code_hash = public.invite_code_hash(coalesce(p_code, ''));
  if not found then
    perform public.write_audit('two_step.code_refused', 'member:' || me, null);
    return 'wrong';
  end if;
  perform public.write_audit('two_step.code_used', 'member:' || me, null);
  perform public.notify_member(me, 'two_step_reset', null);
  return 'ok';
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Suspending an account
-- -----------------------------------------------------------------------------
create table public.member_suspensions (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  reason       text not null check (char_length(reason) between 10 and 1000),
  suspended_by uuid references public.profiles (id) on delete set null,
  suspended_at timestamptz not null default now(),
  lifted_by    uuid references public.profiles (id) on delete set null,
  lifted_at    timestamptz,
  lift_reason  text check (lift_reason is null or char_length(lift_reason) between 10 and 1000)
);
create unique index member_suspensions_one_open on public.member_suspensions (user_id) where lifted_at is null;
comment on table public.member_suspensions is
  'Accounts an administrator has suspended, with the reason. Lifting one keeps the row.';

create or replace function public.is_suspended(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.member_suspensions s where s.user_id = p_user and s.lifted_at is null);
$$;

-- For the app, which must be able to say why nothing opens.
create or replace function public.my_suspension()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select s.suspended_at from public.member_suspensions s where s.user_id = auth.uid() and s.lifted_at is null;
$$;

create or replace function public.has_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false) and not public.is_closed(auth.uid()) and not public.is_suspended(auth.uid());
$$;

create or replace function public.strong_session()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_aal2() or (
    not exists (select 1 from public.member_roles m where m.user_id = auth.uid() and m.role = 'operator')
    and not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
    and not public.is_closed(auth.uid()) and not public.is_suspended(auth.uid())
  );
$$;

-- Other members stop seeing a suspended member. Each function keeps whatever
-- it says today, with one condition added; if the place is not found, stop.
do $$
declare
  x record;
  def text;
begin
  for x in select * from (values
    ('public.feature_open_with(text, uuid)', 'p_other is null then false', 'p_other is null or public.is_suspended(p_other) then false'),
    ('public.operator_public_profiles_rows()', 'where (select public.member_uid()) is not null', 'where (select public.member_uid()) is not null and not public.is_suspended(p.id)'),
    ('public.track_record_for_share(text)', 's.revoked_at is not null then', 's.revoked_at is not null or public.is_suspended(s.operator_id) then')
  ) v(f, was, now_is) loop
    def := pg_get_functiondef(x.f::regprocedure);
    if (length(def) - length(replace(def, x.was, ''))) <> length(x.was) then
      raise exception '% has changed; check this migration', x.f;
    end if;
    execute replace(def, x.was, x.now_is);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Asking staff for help, and complaints
-- -----------------------------------------------------------------------------
create table public.help_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete set null,
  kind        text not null check (kind in ('loan', 'account', 'complaint')),
  deal_id     uuid references public.deals (id) on delete set null,
  body        text not null check (char_length(body) between 10 and 2000),
  created_at  timestamptz not null default now(),
  answer      text check (answer is null or char_length(answer) between 5 and 2000),
  answered_by uuid references public.profiles (id) on delete set null,
  answered_at timestamptz,
  constraint help_requests_answer_whole check ((answer is null) = (answered_at is null))
);
create index help_requests_open_idx on public.help_requests (created_at) where answered_at is null;
create index help_requests_user_idx on public.help_requests (user_id, created_at desc);
create index help_requests_deal_idx on public.help_requests (deal_id) where deal_id is not null;
comment on table public.help_requests is
  'Questions and complaints a member sent to staff, and the answer. Read by that member and staff. The other side of a loan is not told.';

create or replace function public.ask_for_help(p_kind text, p_body text, p_deal_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  body text := btrim(coalesce(p_body, ''));
  new_id uuid;
begin
  if auth.uid() is null or not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('loan', 'account', 'complaint') then raise exception 'choose what it is about' using errcode = '22023'; end if;
  if char_length(body) not between 10 and 2000 then raise exception 'write between 10 and 2,000 characters' using errcode = '22023'; end if;
  if p_deal_id is not null and public.deal_side(p_deal_id) is null then raise exception 'loan record not found' using errcode = 'P0002'; end if;
  if p_kind = 'loan' and p_deal_id is null then raise exception 'choose the loan it is about' using errcode = '22023'; end if;
  if (select count(*) from public.help_requests h where h.user_id = auth.uid() and h.created_at > now() - interval '1 day') >= 10 then
    raise exception 'you have sent ten today, try again tomorrow' using errcode = '54000';
  end if;
  insert into public.help_requests (user_id, kind, deal_id, body) values (auth.uid(), p_kind, p_deal_id, body) returning id into new_id;
  perform public.write_audit('help.asked', 'help:' || new_id, 'kind=' || p_kind);
  return new_id;
end;
$$;

create or replace function public.answer_help_request(p_id uuid, p_answer text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  answer text := btrim(coalesce(p_answer, ''));
  who uuid;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  if char_length(answer) not between 5 and 2000 then raise exception 'write between 5 and 2,000 characters' using errcode = '22023'; end if;
  update public.help_requests h set answer = btrim(p_answer), answered_by = auth.uid(), answered_at = now()
   where h.id = p_id and h.answered_at is null returning h.user_id into who;
  if not found then raise exception 'this has already been answered' using errcode = 'P0002'; end if;
  perform public.notify_member(who, 'help_answered', null);
  perform public.write_audit('help.answered', 'help:' || p_id, null);
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Staff screens
-- -----------------------------------------------------------------------------
create or replace function public.is_admin_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_staff_aal2() and exists (select 1 from public.staff_roles s where s.user_id = auth.uid() and s.role = 'admin');
$$;

create or replace function public.help_queue()
returns table (id uuid, kind text, body text, created_at timestamptz, member_id uuid, member_name text, deal_id uuid, deal_title text, answer text, answered_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  return query
    select h.id, h.kind, h.body, h.created_at, h.user_id, p.full_name, h.deal_id, d.title, h.answer, h.answered_at
      from public.help_requests h left join public.profiles p on p.id = h.user_id left join public.deals d on d.id = h.deal_id
     order by h.answered_at desc nulls first, h.created_at limit 200;
end;
$$;

create or replace function public.staff_find_members(p_query text)
returns table (id uuid, full_name text, email text, roles text[], suspended boolean, closed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  q text := lower(btrim(coalesce(p_query, '')));
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  if char_length(q) not between 3 and 200 then raise exception 'type at least 3 letters of a name or email address' using errcode = '22023'; end if;
  perform public.write_audit('staff.member_search', null, null);
  return query
    select p.id, p.full_name, u.email::text,
           coalesce((select array_agg(r.role::text order by r.role) from public.member_roles r where r.user_id = p.id), '{}'),
           public.is_suspended(p.id), public.is_closed(p.id)
      from public.profiles p join auth.users u on u.id = p.id
     where (position(q in lower(coalesce(p.full_name, ''))) > 0 or position(q in lower(coalesce(u.email, ''))) > 0)
       and not exists (select 1 from public.staff_roles s where s.user_id = p.id)
     order by p.full_name limit 20;
end;
$$;

create or replace function public.staff_member(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  out jsonb;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  select jsonb_build_object(
    'id', p.id, 'name', p.full_name, 'email', u.email, 'country', p.country, 'town', p.location, 'joined_at', p.created_at,
    'closed', public.is_closed(p.id),
    'two_step', exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified'),
    'roles', (select coalesce(jsonb_agg(r.role order by r.role), '[]') from public.member_roles r where r.user_id = p.id),
    'companies', (select coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'number', c.company_number, 'status', c.status) order by c.name), '[]') from public.companies c where c.owner_id = p.id),
    'suspensions', (select coalesce(jsonb_agg(jsonb_build_object('reason', s.reason, 'suspended_at', s.suspended_at, 'lifted_at', s.lifted_at, 'lift_reason', s.lift_reason) order by s.id desc), '[]')
                      from public.member_suspensions s where s.user_id = p.id),
    'loans', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'side', case when d.operator_id = p.id then 'operator' else 'investor' end) order by d.created_at desc), '[]')
                from public.deals d where d.status = 'active' and p.id in (d.operator_id, d.investor_id)))
    into out
    from public.profiles p join auth.users u on u.id = p.id
   where p.id = p_user and not exists (select 1 from public.staff_roles s where s.user_id = p.id);
  if out is null then raise exception 'member not found' using errcode = 'P0002'; end if;
  perform public.write_audit('staff.member_opened', 'member:' || p_user, null);
  return out;
end;
$$;

create or replace function public.suspend_member(p_user uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin_aal2() then raise exception 'administrators with two-step sign-in only' using errcode = '42501'; end if;
  if char_length(reason) not between 10 and 1000 then raise exception 'give a reason of 10 to 1,000 characters' using errcode = '22023'; end if;
  perform 1 from public.profiles p where p.id = p_user and not exists (select 1 from public.staff_roles s where s.user_id = p.id) for update;
  if not found or public.is_closed(p_user) then raise exception 'member not found' using errcode = 'P0002'; end if;
  if public.is_suspended(p_user) then raise exception 'this account is already suspended' using errcode = '22023'; end if;
  insert into public.member_suspensions (user_id, reason, suspended_by) values (p_user, reason, auth.uid());
  perform public.write_audit('member.suspended', 'member:' || p_user, reason);
end;
$$;

create or replace function public.lift_suspension(p_user uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  why text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin_aal2() then raise exception 'administrators with two-step sign-in only' using errcode = '42501'; end if;
  if char_length(why) not between 10 and 1000 then raise exception 'give a reason of 10 to 1,000 characters' using errcode = '22023'; end if;
  update public.member_suspensions s set lifted_at = now(), lifted_by = auth.uid(), lift_reason = why where s.user_id = p_user and s.lifted_at is null;
  if not found then raise exception 'this account is not suspended' using errcode = 'P0002'; end if;
  perform public.notify_member(p_user, 'suspension_lifted', null);
  perform public.write_audit('member.suspension_lifted', 'member:' || p_user, why);
end;
$$;

-- The administrator's yes, on record, before server code removes the lost
-- authenticator app. Old backup codes stop working too.
create or replace function public.allow_two_step_reset(p_user uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin_aal2() then raise exception 'administrators with two-step sign-in only' using errcode = '42501'; end if;
  if char_length(reason) not between 10 and 1000 then raise exception 'say in 10 to 1,000 characters how you checked who they are' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_user) or public.is_closed(p_user)
     or exists (select 1 from public.staff_roles s where s.user_id = p_user) then
    raise exception 'member not found' using errcode = 'P0002';
  end if;
  delete from public.two_step_backup_codes b where b.user_id = p_user;
  perform public.notify_member(p_user, 'two_step_reset', null);
  perform public.write_audit('two_step.reset_by_staff', 'member:' || p_user, reason);
end;
$$;

create or replace function public.staff_disputed_loans()
returns table (deal_id uuid, title text, operator_name text, investor_name text, steps integer, last_disputed_at timestamptz, help_open boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  return query
    select d.id, d.title, o.full_name, i.full_name, s.steps::integer,
           (select max(e.created_at) from public.milestone_events e where e.deal_id = d.id and e.kind = 'dispute'),
           exists (select 1 from public.help_requests h where h.deal_id = d.id and h.answered_at is null)
      from public.deals d
      join public.profiles o on o.id = d.operator_id join public.profiles i on i.id = d.investor_id
      cross join lateral (select count(*) as steps from public.deal_milestones m where m.deal_id = d.id and public.milestone_status(m.id) = 'disputed') s
     where d.status = 'active' and s.steps > 0
     order by 6;
end;
$$;

-- One loan record for a staff member helping with a dispute. The number of
-- messages is not shown either: nothing about them is.
create or replace function public.staff_loan(p_deal_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  out jsonb;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  select jsonb_build_object(
    'title', d.title, 'accepted_at', d.accepted_at, 'under_review', public.integrity_status(d.id) = 'under_review',
    'operator', jsonb_build_object('id', o.id, 'name', o.full_name), 'investor', jsonb_build_object('id', i.id, 'name', i.full_name),
    'terms', (select coalesce(jsonb_agg(jsonb_build_object('party', t.party, 'amount_pounds', t.amount_pounds, 'rate_pct', t.rate_pct, 'term_months', t.term_months, 'start_on', t.start_on, 'created_at', t.created_at) order by t.id), '[]')
                from public.deal_terms t where t.deal_id = d.id),
    'milestones', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'pos', m.pos, 'title', m.title, 'status', public.milestone_status(m.id)) order by m.pos), '[]')
                from public.deal_milestones m where m.deal_id = d.id),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'milestone_id', e.milestone_id, 'party', e.party, 'kind', e.kind, 'note', e.note, 'created_at', e.created_at) order by e.id desc), '[]')
                from public.milestone_events e where e.deal_id = d.id),
    'updates', (select coalesce(jsonb_agg(jsonb_build_object('percent_done', u.percent_done, 'delay_months', u.delay_months, 'body', u.body, 'created_at', u.created_at) order by u.created_at desc), '[]')
                from public.deal_updates u where u.deal_id = d.id))
    into out
    from public.deals d join public.profiles o on o.id = d.operator_id join public.profiles i on i.id = d.investor_id
   where d.id = p_deal_id and d.status = 'active';
  if out is null then raise exception 'loan record not found' using errcode = 'P0002'; end if;
  perform public.write_audit('staff.loan_opened', 'deal:' || p_deal_id, null);
  return out;
end;
$$;

-- -----------------------------------------------------------------------------
-- The member's copy of their data, and closing an account
-- -----------------------------------------------------------------------------
do $$
declare
  def text := pg_get_functiondef('public.export_my_data()'::regprocedure);
  was constant text := '''activity_log'', (select';
begin
  if (length(def) - length(replace(def, was, ''))) <> length(was) then
    raise exception 'export_my_data() has changed; check this migration';
  end if;
  execute replace(def, was, $add$'help_requests', (select coalesce(jsonb_agg(jsonb_build_object('about', h.kind, 'loan', (select d.title from public.deals d where d.id = h.deal_id), 'text', h.body, 'sent_at', h.created_at, 'answer', h.answer, 'answered_at', h.answered_at) order by h.created_at), '[]')
                  from public.help_requests h where h.user_id = me),
    'suspensions', (select coalesce(jsonb_agg(jsonb_build_object('suspended_at', s.suspended_at, 'lifted_at', s.lifted_at) order by s.id), '[]') from public.member_suspensions s where s.user_id = me),
    'backup_codes', (select coalesce(jsonb_agg(jsonb_build_object('made_at', b.created_at, 'used_at', b.used_at) order by b.created_at), '[]') from public.two_step_backup_codes b where b.user_id = me),
    $add$ || was);
end;
$$;

-- Runs inside close_account(), which starts by adding this row.
create or replace function public.closed_accounts_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.two_step_backup_codes b where b.user_id = new.user_id;
  -- A complaint stays, without the name. Other questions go.
  delete from public.help_requests h where h.user_id = new.user_id and h.kind <> 'complaint';
  update public.help_requests h set user_id = null where h.user_id = new.user_id;
  return null;
end;
$$;
create trigger closed_accounts_clean_up after insert on public.closed_accounts
  for each row execute function public.closed_accounts_after_insert();

-- =============================================================================
-- Row level security and privileges
-- =============================================================================
alter table public.two_step_backup_codes enable row level security;
alter table public.member_suspensions    enable row level security;
alter table public.help_requests         enable row level security;
revoke all on table public.two_step_backup_codes, public.member_suspensions, public.help_requests from public, anon, authenticated, service_role;

create policy help_requests_select_own on public.help_requests
  for select to authenticated using (user_id = (select auth.uid()) and (select public.strong_session()));
grant select (id, user_id, kind, deal_id, body, created_at, answer, answered_at) on public.help_requests to authenticated;

do $$
declare f text;
begin
  foreach f in array array['is_suspended(uuid)', 'closed_accounts_after_insert()', 'is_admin_aal2()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated, service_role';
  end loop;
  foreach f in array array['make_two_step_backup_codes()', 'two_step_backup_codes_left()', 'use_two_step_backup_code(text)', 'my_suspension()',
    'ask_for_help(text, text, uuid)', 'answer_help_request(uuid, text)', 'help_queue()', 'staff_find_members(text)', 'staff_member(uuid)',
    'suspend_member(uuid, text)', 'lift_suspension(uuid, text)', 'allow_two_step_reset(uuid, text)', 'staff_disputed_loans()', 'staff_loan(uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, service_role';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end;
$$;
