-- =============================================================================
-- Approval before discovery (the founder's rule, 25 December 2026): an investor
-- is checked and approved BEFORE they can see any real operator, development or
-- track record, and an operator before anyone can discover them.
--
--   * An application per person per role. Having the role, an invitation or a
--     subscription is never approval.
--   * Approval is worked out each time from the checks themselves, so it stops
--     by itself when one runs out, is withdrawn, or no longer matches the
--     details it was made on. No nightly job has to run for that.
--   * Staff record what was checked, how, and its limits. The evidence itself is
--     never stored: a provider keeps it, or it is shown to staff on a video call.
--   * One member of staff recommends and a different one approves.
--   * Someone who already has a loan or an introduction with an operator keeps
--     seeing that operator. Approval governs meeting new people.
--   * Applying is itself OFF (switch 'verification') until the privacy notice is
--     published, because it asks for a legal name, a home address and a phone number.
--   * listings and introductions stay OFF. Both the switch and approval are needed.
-- =============================================================================

-- What must pass for each role, and for how long it counts. Drafts for the
-- solicitor to confirm. Changed only by server code.
create table public.check_rules (
  role      text not null check (role in ('investor', 'operator')),
  kind      text not null check (kind in ('email', 'phone', 'identity', 'residency', 'proof_of_funds', 'eligibility', 'risk', 'business', 'authority', 'experience')),
  pos       integer not null,
  keep_for  interval check (keep_for >= interval '1 month'),
  -- Read from the member's own record rather than recorded by staff.
  automatic boolean not null default false,
  primary key (role, kind)
);
comment on table public.check_rules is 'The checks each role needs before approval, and how long each counts.';
insert into public.check_rules (role, kind, pos, keep_for, automatic) values
  ('investor', 'email', 1, null, true),
  ('investor', 'risk', 2, '12 months', true),
  ('investor', 'phone', 3, null, false),
  ('investor', 'identity', 4, '24 months', false),
  ('investor', 'residency', 5, '12 months', false),
  ('investor', 'proof_of_funds', 6, '6 months', false),
  ('investor', 'eligibility', 7, '12 months', false),
  ('operator', 'email', 1, null, true),
  ('operator', 'phone', 2, null, false),
  ('operator', 'identity', 3, '24 months', false),
  ('operator', 'business', 4, '12 months', false),
  ('operator', 'authority', 5, '12 months', false),
  ('operator', 'experience', 6, '12 months', false);

-- What we need to carry out the checks. Never shown to another member.
create table public.member_details (
  user_id        uuid primary key references public.profiles (id) on delete cascade,
  legal_name     text not null check (char_length(legal_name) between 2 and 120),
  phone          text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  residence      text not null check (char_length(residence) between 2 and 56),
  address        text not null check (char_length(address) between 10 and 300),
  lends_as       text not null default 'individual' check (lends_as in ('individual', 'company')),
  company_number text check (company_number ~ '^[A-Z0-9]{8}$'),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint member_details_company_named check (lends_as = 'individual' or company_number is not null)
);
comment on table public.member_details is
  'Legal name, phone and address used for the checks. Read by the member, and by staff through application_case(), which is logged. Never shown to another member.';
create trigger member_details_set_updated_at before update on public.member_details for each row execute function public.set_updated_at();

create table public.member_applications (
  id             uuid primary key default gen_random_uuid(),
  ref            text not null unique default 'APP-' || upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  role           text not null check (role in ('investor', 'operator')),
  state          text not null default 'submitted' check (state in
                   ('submitted', 'under_review', 'evidence_requested', 'evidence_submitted', 'recommended', 'approved', 'unsuccessful', 'restricted', 'appealed', 'withdrawn')),
  priority       text not null default 'normal' check (priority in ('normal', 'high')),
  assigned_to    uuid references public.profiles (id) on delete set null,
  submitted_at   timestamptz not null default now(),
  recommended_by uuid references public.profiles (id) on delete set null,
  decided_by     uuid references public.profiles (id) on delete set null,
  decided_at     timestamptz,
  -- Shown to the member. Never says more than staff wrote for them.
  reason         text check (char_length(reason) <= 1000),
  renewal_at     timestamptz,
  unique (user_id, role)
);
create index member_applications_waiting_idx on public.member_applications (submitted_at) where state not in ('approved', 'unsuccessful', 'withdrawn');
create index member_applications_assigned_idx on public.member_applications (assigned_to);
create index member_applications_recommended_idx on public.member_applications (recommended_by);
create index member_applications_decided_idx on public.member_applications (decided_by);

create table public.application_checks (
  application_id uuid not null references public.member_applications (id) on delete cascade,
  kind           text not null,
  outcome        text not null check (outcome in ('passed', 'not_passed')),
  method         text not null check (method in ('provider', 'video_call', 'phone_call', 'public_register', 'test')),
  -- What was looked at and its limits, in words the member can read.
  scope          text not null check (char_length(scope) between 10 and 500),
  provider       text check (char_length(provider) <= 60),
  provider_ref   text check (char_length(provider_ref) <= 120),
  checked_by     uuid references public.profiles (id) on delete set null,
  checked_at     timestamptz not null default now(),
  primary key (application_id, kind)
);
create index application_checks_by_idx on public.application_checks (checked_by);
comment on table public.application_checks is
  'The latest result of each check. The evidence is never stored: only what was checked, how, when and by whom.';

create table public.application_events (
  id             bigint generated always as identity primary key,
  application_id uuid not null references public.member_applications (id) on delete cascade,
  side           text not null check (side in ('member', 'staff', 'system')),
  actor_id       uuid references public.profiles (id) on delete set null,
  kind           text not null check (kind ~ '^[a-z_]{3,40}$'),
  body           text check (char_length(body) <= 1000),
  -- False for a note between staff.
  shown          boolean not null default true,
  created_at     timestamptz not null default now()
);
create index application_events_app_idx on public.application_events (application_id, id);
create index application_events_actor_idx on public.application_events (actor_id);
create trigger application_events_no_update before update on public.application_events
  for each row when (old.actor_id is not distinct from new.actor_id) execute function public.append_only_block_changes();

alter table public.check_rules enable row level security;
alter table public.member_details enable row level security;
alter table public.member_applications enable row level security;
alter table public.application_checks enable row level security;
alter table public.application_events enable row level security;
revoke all on public.check_rules, public.member_details, public.member_applications, public.application_checks, public.application_events from public, anon, authenticated, service_role;
grant select, update on public.check_rules to service_role;
grant select on public.member_details to authenticated;
create policy member_details_select_own on public.member_details for select to authenticated
  using (user_id = (select auth.uid()) and (select public.strong_session()));

-- One switch: with it on (the default), the person who approves cannot be the one who recommended.
alter table public.platform_switches drop constraint platform_switches_key_check;
alter table public.platform_switches add constraint platform_switches_key_check
  check (key in ('listings', 'introductions', 'open_sign_up', 'pilot_list', 'invitation_requests', 'public_track_records', 'company_watch', 'public_contact', 'second_reviewer', 'verification'));
insert into public.platform_switches (key, enabled) values ('second_reviewer', true), ('verification', false);

-- May this member apply? Test logins always can.
create or replace function public.verification_open()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.strong_session() and public.feature_open_with('verification', auth.uid());
$$;

-- -----------------------------------------------------------------------------
-- Support staff: questions and contact messages only. is_staff() keeps meaning
-- a reviewer or administrator, so every existing staff rule stays closed to them.
-- -----------------------------------------------------------------------------
alter table public.staff_roles drop constraint staff_roles_role_check;
alter table public.staff_roles add constraint staff_roles_role_check check (role in ('admin', 'reviewer', 'support'));

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.staff_roles s where s.user_id = auth.uid() and s.role in ('admin', 'reviewer'));
$$;

create or replace function public.is_support_aal2()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.staff_roles s where s.user_id = auth.uid()) and coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$$;

do $$
declare
  f text;
  def text;
begin
  foreach f in array array['public.help_queue()', 'public.answer_help_request(uuid, text)', 'public.answer_contact_message(uuid, text)'] loop
    def := pg_get_functiondef(f::regprocedure);
    if array_length(string_to_array(def, 'public.is_staff_aal2()'), 1) <> 2 then raise exception '%: staff check not found', f; end if;
    execute replace(def, 'public.is_staff_aal2()', 'public.is_support_aal2()');
  end loop;
end;
$$;
drop policy contact_messages_select_staff on public.contact_messages;
create policy contact_messages_select_staff on public.contact_messages for select to authenticated using ((select public.is_support_aal2()));

-- -----------------------------------------------------------------------------
-- Where each check stands, and whether someone is approved
-- -----------------------------------------------------------------------------
create or replace function public.check_states(p_user uuid, p_role text)
returns table (kind text, pos integer, automatic boolean, state text, method text, scope text, checked_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select r.kind, r.pos, r.automatic,
         case when x.checked_at is null then 'needed'
              when x.outcome = 'not_passed' then 'not_passed'
              when x.checked_at + r.keep_for <= now() then 'expired'
              else 'passed' end,
         x.method, x.scope, x.checked_at, x.checked_at + r.keep_for
  from public.check_rules r
  left join lateral (
    select c.outcome, c.method, c.scope, c.checked_at
      from public.application_checks c join public.member_applications a on a.id = c.application_id
     where a.user_id = p_user and a.role = p_role and c.kind = r.kind and not r.automatic
       -- A made-up check counts only for as long as the login is a test login.
       and (c.method <> 'test' or exists (select 1 from public.sandbox_members t where t.user_id = p_user))
    union all
    select 'passed', 'automatic', null, u.email_confirmed_at from auth.users u where r.kind = 'email' and u.id = p_user and u.email_confirmed_at is not null
    union all
    select 'passed', 'automatic', null, i.risks_read_at from public.investor_profiles i where r.kind = 'risk' and i.user_id = p_user
  ) x on true
  where r.role = p_role;
$$;

create or replace function public.member_approved(p_user uuid, p_role text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_user is not null
     and exists (select 1 from public.member_applications a join public.member_roles m on m.user_id = a.user_id and m.role = a.role
                  where a.user_id = p_user and a.role = p_role and a.state = 'approved')
     and not public.is_suspended(p_user) and not public.is_closed(p_user)
     and not exists (select 1 from public.check_states(p_user, p_role) s where s.state <> 'passed');
$$;

-- May the signed-in investor discover this operator? The switch, both approvals.
create or replace function public.can_discover(p_operator uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.strong_session()
     and public.feature_open_with('listings', p_operator)
     and public.member_approved(auth.uid(), 'investor')
     and public.member_approved(p_operator, 'operator');
$$;

-- Do these two already deal with each other? A withdrawn or unanswered loan
-- code, or a request that was turned down, is not a relationship.
create or replace function public.already_linked(p_operator uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.strong_session() and (
    exists (select 1 from public.deals d where d.operator_id = p_operator and d.investor_id = auth.uid() and d.status = 'active')
    or exists (select 1 from public.past_loan_groups g where g.operator_id = p_operator and g.investor_id = auth.uid())
    or exists (select 1 from public.introductions i where i.operator_id = p_operator and i.investor_id = auth.uid() and i.accepted_at is not null));
$$;

-- A track record link opens for the operator, staff, people they already deal
-- with, and approved investors. Test logins and real members never open each other's.
create or replace function public.can_open_share(p_operator uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_operator = auth.uid() or public.is_staff_aal2() or public.already_linked(p_operator)
      or (public.strong_session() and public.member_approved(auth.uid(), 'investor')
          and exists (select 1 from public.sandbox_members t where t.user_id = auth.uid()) = exists (select 1 from public.sandbox_members t where t.user_id = p_operator));
$$;

create or replace function public.can_see_operator(p_operator uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.strong_session() and p_operator is not null
     and (p_operator = auth.uid() or public.is_staff_aal2() or public.already_linked(p_operator) or public.can_discover(p_operator));
$$;

-- -----------------------------------------------------------------------------
-- The gate itself. Each function keeps what it says today with one condition
-- changed; if the place is not found, stop.
-- -----------------------------------------------------------------------------
do $$
declare
  x record;
  def text;
begin
  for x in select * from (values
    ('public.operator_public_profiles_rows()', 'and not public.is_suspended(p.id)', 'and not public.is_suspended(p.id) and public.can_see_operator(p.id)'),
    ('public.operator_company_facts(uuid)', 'and public.strong_session()', 'and public.strong_session() and public.can_see_operator(p.id)'),
    ('public.live_listings()', 'public.feature_open_with(''listings'', l.operator_id)', 'public.can_discover(l.operator_id)'),
    ('public.can_see_past_projects(uuid)', 'public.has_role(''investor'') and public.feature_open_with(''listings'', p_operator_id)', 'public.can_discover(p_operator_id)'),
    ('public.operator_reviews(uuid)', 'public.has_role(''investor'') and public.feature_open_with(''listings'', d.operator_id)', 'public.can_discover(d.operator_id)'),
    ('public.findable_investors()', '
         (select max(v.checked_at) from public.verification_checks v
           where v.user_id = i.user_id and v.kind = ''identity'' and v.status = ''passed''
             and (v.expires_at is null or v.expires_at > now()))', '
         (select s.checked_at from public.check_states(i.user_id, ''investor'') s where s.kind = ''identity'' and s.state = ''passed'')'),
    ('public.findable_investors()', 'public.has_role(''operator'') and public.has_aal2()', 'public.has_aal2() and public.member_approved(auth.uid(), ''operator'') and public.member_approved(i.user_id, ''investor'')'),
    -- The link itself never says whether it exists to someone who may not use it.
    ('public.track_record_for_share(text)', 'or public.is_suspended(s.operator_id) then', 'or public.is_suspended(s.operator_id)
     or not public.can_open_share(s.operator_id) then'),
    ('public.past_loans_for_share(text)', 'is not null and s.revoked_at is null', 'is not null and s.revoked_at is null and public.can_open_share(s.operator_id)'),
    -- Being asked is not yet a relationship: no name, company or title for someone who may not discover this operator.
    ('public.my_introductions()', 'i.listing_id, l.title,', 'i.listing_id, case when s.side = ''investor'' and i.accepted_at is null and not public.can_see_operator(i.operator_id) then ''A development'' else l.title end,'),
    ('public.my_introductions()', 'when s.side = ''investor'' then coalesce(op.full_name', 'when s.side = ''investor'' and op.full_name is not null and i.accepted_at is null and not public.can_see_operator(i.operator_id) then null
              when s.side = ''investor'' then coalesce(op.full_name'),
    ('public.my_introductions()', 'when s.side = ''investor'' then c.name', 'when s.side = ''investor'' and (i.accepted_at is not null or public.can_see_operator(i.operator_id)) then c.name'),
    ('public.my_introductions()', 'when s.side = ''investor'' then i.operator_id', 'when s.side = ''investor'' and (i.accepted_at is not null or public.can_see_operator(i.operator_id)) then i.operator_id'),
    ('public.change_introduction(uuid, text)', '      update public.introductions set status = ''accepted''', '      if not public.member_approved(i.investor_id, ''investor'') or not public.member_approved(i.operator_id, ''operator'') then
        raise exception ''both sides need to be approved members at the moment they accept'' using errcode = ''42501'';
      end if;
      update public.introductions set status = ''accepted''')
  ) v(f, was, now_is) loop
    def := pg_get_functiondef(x.f::regprocedure);
    if array_length(string_to_array(def, x.was), 1) <> 2 then raise exception '% has changed; check this migration', x.f; end if;
    execute replace(def, x.was, x.now_is);
  end loop;
end;
$$;

-- The first note may name the operator, so it waits as well. Your own note is always yours to read.
create or replace function public.can_read_introduction(p_introduction_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.strong_session() and exists (select 1 from public.introductions i where i.id = p_introduction_id
                  and (i.operator_id = auth.uid() or i.accepted_at is not null or (i.investor_id = auth.uid() and (i.started_by = 'investor' or public.can_see_operator(i.operator_id)))));
$$;
create policy introduction_messages_approved on public.introduction_messages as restrictive for select to authenticated
  using ((select public.can_read_introduction(introduction_id)));

-- -----------------------------------------------------------------------------
-- The member's side
-- -----------------------------------------------------------------------------
-- A check made on details that have since changed no longer counts.
create or replace function public.drop_checks(p_user uuid, p_kinds text[], p_why text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a record;
begin
  for a in select x.application_id as id, array_agg(x.kind) as kinds from public.application_checks x
             join public.member_applications m on m.id = x.application_id
            where m.user_id = p_user and x.kind = any (p_kinds) group by 1 loop
    delete from public.application_checks c where c.application_id = a.id and c.kind = any (p_kinds);
    insert into public.application_events (application_id, side, kind, body) values (a.id, 'system', 'check_needed_again', p_why);
    perform public.notify_member(p_user, 'application_check_needed', a.id);
  end loop;
end;
$$;

create or replace function public.save_member_details(p_legal_name text, p_phone text, p_residence text, p_address text, p_lends_as text default 'individual', p_company_number text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  old public.member_details%rowtype;
  new_row public.member_details%rowtype;
begin
  if me is null or not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if not public.verification_open() then raise exception 'checks have not opened yet' using errcode = '42501'; end if;
  if not (public.has_role('investor') or public.has_role('operator')) then raise exception 'choose your role first' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_legal_name, ''))) not between 2 and 120 then raise exception 'enter your full legal name' using errcode = '22023'; end if;
  if regexp_replace(coalesce(p_phone, ''), '[ ()-]', '', 'g') !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'enter your phone number with its country code, for example +44 7700 900123' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_residence, ''))) not between 2 and 56 then raise exception 'enter the country you live in' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_address, ''))) not between 10 and 300 then raise exception 'enter your full home address' using errcode = '22023'; end if;
  if p_lends_as is null or p_lends_as not in ('individual', 'company') then raise exception 'say whether you lend yourself or through a company' using errcode = '22023'; end if;
  if p_lends_as = 'company' and upper(btrim(coalesce(p_company_number, ''))) !~ '^[A-Z0-9]{8}$' then
    raise exception 'enter the 8-character company number' using errcode = '22023';
  end if;
  select * into old from public.member_details where user_id = me for update;
  insert into public.member_details as d (user_id, legal_name, phone, residence, address, lends_as, company_number)
  values (me, btrim(p_legal_name), regexp_replace(p_phone, '[ ()-]', '', 'g'), btrim(p_residence), btrim(p_address), p_lends_as,
          case when p_lends_as = 'company' then upper(btrim(p_company_number)) end)
  on conflict (user_id) do update set legal_name = excluded.legal_name, phone = excluded.phone, residence = excluded.residence,
    address = excluded.address, lends_as = excluded.lends_as, company_number = excluded.company_number
  returning * into new_row;
  if old.user_id is not null then
    if old.legal_name <> new_row.legal_name then perform public.drop_checks(me, '{identity,residency,proof_of_funds,authority}', 'You changed your legal name.'); end if;
    if old.phone <> new_row.phone then perform public.drop_checks(me, '{phone}', 'You changed your phone number.'); end if;
    if (old.residence, old.address) is distinct from (new_row.residence, new_row.address) then perform public.drop_checks(me, '{residency,eligibility}', 'You changed your address.'); end if;
    if (old.lends_as, old.company_number) is distinct from (new_row.lends_as, new_row.company_number) then perform public.drop_checks(me, '{proof_of_funds,eligibility}', 'You changed who the money comes from.'); end if;
  end if;
  perform public.write_audit('member_details.saved', 'member:' || me, null);
end;
$$;

-- The same rule for details kept elsewhere.
create or replace function public.checked_details_changed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'profiles' then
    perform public.drop_checks(new.id, '{identity}', 'The name on your profile changed.');
  elsif tg_table_name = 'investor_profiles' then
    if new.capital_band <> old.capital_band then perform public.drop_checks(new.user_id, '{proof_of_funds}', 'You changed how much you might lend.'); end if;
    if new.category <> old.category then perform public.drop_checks(new.user_id, '{eligibility}', 'You changed your investor category.'); end if;
  elsif tg_table_name = 'operator_businesses' then
    perform public.drop_checks(new.user_id, '{business,authority}', 'Your business details changed.');
  elsif tg_op = 'DELETE' then
    perform public.drop_checks(old.owner_id, '{business,authority}', 'You unlinked a company.');
  else
    perform public.drop_checks(new.owner_id, '{business,authority}', 'You linked another company.');
  end if;
  return null;
end;
$$;
create trigger profiles_checked_name after update of full_name on public.profiles for each row
  when (old.full_name is distinct from new.full_name) execute function public.checked_details_changed();
create trigger investor_profiles_checked after update on public.investor_profiles for each row execute function public.checked_details_changed();
create trigger operator_businesses_checked after update on public.operator_businesses for each row
  when ((old.business_type, old.trading_name, old.address) is distinct from (new.business_type, new.trading_name, new.address)) execute function public.checked_details_changed();
create trigger companies_checked after insert or delete on public.companies for each row execute function public.checked_details_changed();

-- What is still missing before someone can send their application.
create or replace function public.application_gaps(p_user uuid, p_role text)
returns text[]
language sql stable security definer set search_path = ''
as $$
  select array_remove(array[
    case when not exists (select 1 from auth.users u where u.id = p_user and u.email_confirmed_at is not null) then 'email' end,
    case when not exists (select 1 from public.member_details d where d.user_id = p_user) then 'details' end,
    case when p_role = 'investor' and not exists (select 1 from public.investor_profiles i where i.user_id = p_user) then 'questions' end,
    case when p_role = 'investor' and not exists (select 1 from public.investor_preferences i where i.user_id = p_user) then 'preferences' end,
    case when p_role = 'operator' and not exists (select 1 from public.companies c where c.owner_id = p_user)
          and not exists (select 1 from public.operator_businesses b where b.user_id = p_user and b.business_type <> 'limited_company') then 'business' end,
    case when p_role = 'operator' and not exists (select 1 from public.profiles p where p.id = p_user and char_length(btrim(coalesce(p.bio, ''))) >= 20 and btrim(coalesce(p.location, '')) <> '') then 'profile' end
  ], null);
$$;

-- One word for where an application stands, worked out from everything above.
create or replace function public.application_status(p_user uuid, p_role text)
returns text
language sql stable security definer set search_path = ''
as $$
  with a as (select x.state from public.member_applications x where x.user_id = p_user and x.role = p_role),
       c as (select bool_or(s.state in ('needed', 'expired')) as stale, bool_or(s.state = 'not_passed') as failed, min(s.expires_at) as ends from public.check_states(p_user, p_role) s)
  select case
    when public.is_closed(p_user) then 'closed'
    when public.is_suspended(p_user) then 'suspended'
    when not exists (select 1 from auth.users u where u.id = p_user and u.email_confirmed_at is not null) then 'email_needed'
    when not exists (select 1 from a) then case when cardinality(public.application_gaps(p_user, p_role)) > 0 then 'onboarding_incomplete' else 'not_started' end
    when (select state from a) = 'approved' then
      case when (select failed from c) then 'restricted' when (select stale from c) then 'expired' when (select ends from c) < now() + interval '30 days' then 'expiring' else 'approved' end
    else (select state from a) end;
$$;

create or replace function public.my_applications()
returns table (role text, application_id uuid, ref text, status text, approved boolean, gaps text[], submitted_at timestamptz, decided_at timestamptz, reason text, renewal_at timestamptz, ends_at timestamptz, checks jsonb, history jsonb)
language sql stable security definer set search_path = ''
as $$
  select m.role, a.id, a.ref,
         -- Which of our staff agreed is not the member's business; that it is being decided is.
         case public.application_status(m.user_id, m.role) when 'recommended' then 'under_review' else public.application_status(m.user_id, m.role) end,
         public.member_approved(m.user_id, m.role), public.application_gaps(m.user_id, m.role),
         a.submitted_at, a.decided_at, a.reason, a.renewal_at,
         case when a.state = 'approved' then (select min(s.expires_at) from public.check_states(m.user_id, m.role) s) end,
         (select jsonb_agg(jsonb_build_object('kind', s.kind, 'automatic', s.automatic, 'state', s.state, 'method', s.method, 'scope', s.scope, 'checked_at', s.checked_at, 'expires_at', s.expires_at) order by s.pos)
            from public.check_states(m.user_id, m.role) s),
         coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'side', e.side, 'kind', e.kind, 'body', e.body, 'at', e.created_at) order by e.id)
            from public.application_events e where e.application_id = a.id and e.shown), '[]')
  from public.member_roles m left join public.member_applications a on a.user_id = m.user_id and a.role = m.role
  where m.user_id = auth.uid() and m.role in ('investor', 'operator') and public.strong_session()
  order by m.role;
$$;

create or replace function public.submit_application(p_role text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  a public.member_applications%rowtype;
  gaps text[];
begin
  if me is null or not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_role is null or p_role not in ('investor', 'operator') or not public.has_role(p_role) then raise exception 'choose your role first' using errcode = '42501'; end if;
  if not public.verification_open() then raise exception 'checks have not opened yet' using errcode = '42501'; end if;
  gaps := public.application_gaps(me, p_role);
  if cardinality(gaps) > 0 then raise exception 'finish your details first: %', array_to_string(gaps, ', ') using errcode = '22023'; end if;
  select * into a from public.member_applications x where x.user_id = me and x.role = p_role for update;
  if not found then
    insert into public.member_applications (user_id, role) values (me, p_role) returning * into a;
  elsif a.state = 'withdrawn' or (a.state = 'unsuccessful' and a.decided_at < now() - interval '6 months') then
    update public.member_applications set state = 'submitted', submitted_at = now(), recommended_by = null, decided_by = null, decided_at = null, reason = null, assigned_to = null where id = a.id;
  elsif a.state = 'approved' then
    -- Renewal: approval carries on until a check really runs out.
    if a.renewal_at is not null then raise exception 'you have already asked for a renewal' using errcode = '22023'; end if;
    if not exists (select 1 from public.check_states(me, p_role) s where s.state <> 'passed' or s.expires_at < now() + interval '60 days') then
      raise exception 'your checks are up to date' using errcode = '22023';
    end if;
    update public.member_applications set renewal_at = now() where id = a.id;
  else
    raise exception 'your application is already with us' using errcode = '22023';
  end if;
  insert into public.application_events (application_id, side, actor_id, kind) values (a.id, 'member', me, case when a.state = 'approved' then 'renewal_asked' else 'submitted' end);
  perform public.write_audit('application.submitted', 'application:' || a.id, 'role=' || p_role);
  return a.id;
end;
$$;

-- Answer a request, withdraw, or ask for a decision to be looked at again.
create or replace function public.answer_application(p_role text, p_action text, p_body text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  words text := btrim(coalesce(p_body, ''));
  a public.member_applications%rowtype;
  next_state text;
begin
  if me is null or not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into a from public.member_applications x where x.user_id = me and x.role = p_role for update;
  if not found then raise exception 'you have not sent an application yet' using errcode = 'P0002'; end if;
  if p_action = 'reply' and a.state = 'evidence_requested' then next_state := 'evidence_submitted';
  elsif p_action = 'withdraw' and a.state not in ('approved', 'unsuccessful', 'restricted', 'appealed', 'withdrawn') then next_state := 'withdrawn';
  elsif p_action = 'appeal' and a.state in ('unsuccessful', 'restricted') then
    if exists (select 1 from public.application_events e where e.application_id = a.id and e.kind = 'appealed'
                and e.id > (select max(b.id) from public.application_events b where b.application_id = a.id and b.kind in ('submitted', 'approved'))) then
      raise exception 'this decision has already been looked at again. You can still make a complaint from Help' using errcode = '22023';
    end if;
    next_state := 'appealed';
  else raise exception 'that cannot be done now. Your application may have moved on' using errcode = '22023'; end if;
  if p_action <> 'withdraw' and char_length(words) not between 10 and 1000 then raise exception 'write between 10 and 1,000 characters' using errcode = '22023'; end if;
  update public.member_applications set state = next_state where id = a.id;
  insert into public.application_events (application_id, side, actor_id, kind, body)
  values (a.id, 'member', me, case p_action when 'reply' then 'answered' when 'withdraw' then 'withdrawn' else 'appealed' end, nullif(words, ''));
  perform public.write_audit('application.' || p_action, 'application:' || a.id, null);
end;
$$;

-- -----------------------------------------------------------------------------
-- The staff side
-- -----------------------------------------------------------------------------
create or replace function public.application_queue()
returns table (id uuid, ref text, role text, member_name text, status text, priority text, assigned_to uuid, assigned_name text, submitted_at timestamptz, renewal_at timestamptz, checks_passed bigint, checks_needed bigint, sandbox boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  return query
    select a.id, a.ref, a.role, p.full_name, case when a.state = 'recommended' then a.state else public.application_status(a.user_id, a.role) end, a.priority, a.assigned_to, s.full_name, a.submitted_at, a.renewal_at,
           c.passed, c.needed, exists (select 1 from public.sandbox_members t where t.user_id = a.user_id)
      from public.member_applications a join public.profiles p on p.id = a.user_id left join public.profiles s on s.id = a.assigned_to
      cross join lateral (select count(*) filter (where x.state = 'passed') as passed, count(*) as needed from public.check_states(a.user_id, a.role) x) c
     order by (a.state in ('submitted', 'under_review', 'evidence_submitted', 'recommended', 'appealed') or a.renewal_at is not null) desc, a.priority = 'high' desc, coalesce(a.renewal_at, a.submitted_at)
     limit 500;
end;
$$;

-- One case, with the personal details needed to check it. Every opening is logged.
create or replace function public.application_case(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  a public.member_applications%rowtype;
  out jsonb;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  select * into a from public.member_applications x where x.id = p_id;
  if not found then raise exception 'application not found' using errcode = 'P0002'; end if;
  perform public.write_audit('application.opened', 'application:' || a.id, null);
  select jsonb_build_object(
    'id', a.id, 'ref', a.ref, 'role', a.role, 'user_id', a.user_id, 'state', a.state, 'status', public.application_status(a.user_id, a.role), 'priority', a.priority,
    'assigned_to', a.assigned_to, 'assigned_name', (select s.full_name from public.profiles s where s.id = a.assigned_to),
    'submitted_at', a.submitted_at, 'renewal_at', a.renewal_at, 'decided_at', a.decided_at, 'reason', a.reason,
    'recommended_by_me', coalesce(a.recommended_by = auth.uid(), false), 'decided_by_me', coalesce(a.decided_by = auth.uid(), false),
    'needs_second', coalesce((select w.enabled from public.platform_switches w where w.key = 'second_reviewer'), true),
    'sandbox', exists (select 1 from public.sandbox_members t where t.user_id = a.user_id),
    'profile_name', p.full_name, 'email', u.email, 'joined_at', p.created_at,
    'details', (select to_jsonb(d) - 'user_id' from public.member_details d where d.user_id = a.user_id),
    -- Proof of funds is checked against the range, and eligibility against the category. The page asking says so. Not the risk answers or experience.
    'declared_range', case when a.role = 'investor' then (select i.capital_band from public.investor_profiles i where i.user_id = a.user_id) end,
    'category', case when a.role = 'investor' then (select i.category from public.investor_profiles i where i.user_id = a.user_id) end,
    'business', case when a.role = 'operator' then (select to_jsonb(b) - 'user_id' from public.operator_businesses b where b.user_id = a.user_id) end,
    'companies', case when a.role = 'operator' then (select coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'number', c.company_number, 'status', c.status, 'insolvency', c.has_insolvency_history, 'overdue', c.accounts_overdue,
        'proven_at', c.proven_at, 'director_match', exists (select 1 from public.company_officers o where o.company_id = c.id and o.matches_owner and o.resigned_on is null)) order by c.name), '[]') from public.companies c where c.owner_id = a.user_id) end,
    'past_projects', case when a.role = 'operator' then (select count(*) from public.past_projects x where x.operator_id = a.user_id and x.status = 'added') end,
    'loans', case when a.role = 'operator' then (select count(*) from public.deals x where x.operator_id = a.user_id and x.status = 'active') end,
    'checks', (select jsonb_agg(to_jsonb(s) order by s.pos) from public.check_states(a.user_id, a.role) s),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'side', e.side, 'who', case when e.side = 'staff' then (select s.full_name from public.profiles s where s.id = e.actor_id) end, 'kind', e.kind, 'body', e.body, 'shown', e.shown, 'at', e.created_at) order by e.id), '[]')
        from public.application_events e where e.application_id = a.id)
  ) into out from public.profiles p join auth.users u on u.id = p.id where p.id = a.user_id;
  return out;
end;
$$;

create or replace function public.record_application_check(p_id uuid, p_kind text, p_outcome text, p_method text, p_scope text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a public.member_applications%rowtype;
  words text := btrim(coalesce(p_scope, ''));
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  select * into a from public.member_applications x where x.id = p_id for update;
  if not found then raise exception 'application not found' using errcode = 'P0002'; end if;
  if a.state in ('withdrawn', 'unsuccessful') then raise exception 'this application is closed' using errcode = '22023'; end if;
  if not exists (select 1 from public.check_rules r where r.role = a.role and r.kind = p_kind and not r.automatic) then raise exception 'choose a check for this role' using errcode = '22023'; end if;
  if p_outcome is null or p_outcome not in ('passed', 'not_passed') then raise exception 'choose an outcome' using errcode = '22023'; end if;
  -- 'provider' is written only by server code, from the provider's own answer.
  if p_method is null or p_method not in ('video_call', 'phone_call', 'public_register', 'test') then raise exception 'choose how it was checked' using errcode = '22023'; end if;
  if p_method = 'test' and not exists (select 1 from public.sandbox_members t where t.user_id = a.user_id) then raise exception 'test checks are only for test logins' using errcode = '42501'; end if;
  if p_kind in ('identity', 'proof_of_funds') and p_method not in ('video_call', 'test') then raise exception 'this check needs a video call or a provider' using errcode = '22023'; end if;
  if char_length(words) not between 10 and 500 then raise exception 'say what you checked in 10 to 500 characters' using errcode = '22023'; end if;
  insert into public.application_checks as c (application_id, kind, outcome, method, scope, checked_by) values (a.id, p_kind, p_outcome, p_method, words, auth.uid())
  on conflict (application_id, kind) do update set outcome = excluded.outcome, method = excluded.method, scope = excluded.scope, checked_by = excluded.checked_by, provider = null, provider_ref = null, checked_at = now();
  if a.state in ('submitted', 'evidence_submitted') then update public.member_applications set state = 'under_review' where id = a.id; end if;
  -- A recommendation was made on the checks as they stood.
  if a.state = 'recommended' then update public.member_applications set state = 'under_review', recommended_by = null where id = a.id; end if;
  if a.renewal_at is not null and not exists (select 1 from public.check_states(a.user_id, a.role) s where s.state <> 'passed' or s.expires_at < now() + interval '60 days') then
    update public.member_applications set renewal_at = null where id = a.id;
    perform public.notify_member(a.user_id, 'application_renewed', a.id);
  end if;
  insert into public.application_events (application_id, side, actor_id, kind, body) values (a.id, 'staff', auth.uid(), 'check_' || p_outcome, replace(p_kind, '_', ' ') || ': ' || words);
  perform public.write_audit('application.check', 'application:' || a.id, p_kind || '=' || p_outcome || ' by ' || p_method);
end;
$$;

-- For a specialist provider, once one is chosen. Server code only, after it has verified the provider's own signature.
create or replace function public.record_provider_check(p_id uuid, p_kind text, p_outcome text, p_provider text, p_ref text, p_scope text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a public.member_applications%rowtype;
begin
  select * into a from public.member_applications x where x.id = p_id for update;
  if not found or a.state in ('withdrawn', 'unsuccessful') then raise exception 'application not open' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.check_rules r where r.role = a.role and r.kind = p_kind and not r.automatic) then raise exception 'not a check for this role' using errcode = '22023'; end if;
  if btrim(coalesce(p_provider, '')) = '' or btrim(coalesce(p_ref, '')) = '' then raise exception 'provider and reference are required' using errcode = '22023'; end if;
  insert into public.application_checks as c (application_id, kind, outcome, method, scope, provider, provider_ref) values (a.id, p_kind, p_outcome, 'provider', p_scope, p_provider, p_ref)
  on conflict (application_id, kind) do update set outcome = excluded.outcome, method = 'provider', scope = excluded.scope, provider = excluded.provider, provider_ref = excluded.provider_ref, checked_by = null, checked_at = now();
  if a.state = 'recommended' then update public.member_applications set state = 'under_review', recommended_by = null where id = a.id; end if;
  insert into public.application_events (application_id, side, kind, body) values (a.id, 'system', 'check_' || p_outcome, replace(p_kind, '_', ' ') || ': ' || p_scope);
end;
$$;

-- take | release | priority | note | ask | recommend | approve | refuse | restrict
create or replace function public.decide_application(p_id uuid, p_action text, p_body text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a public.member_applications%rowtype;
  words text := btrim(coalesce(p_body, ''));
  second boolean := coalesce((select w.enabled from public.platform_switches w where w.key = 'second_reviewer'), true);
  tell text;
  event text;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  select * into a from public.member_applications x where x.id = p_id for update;
  if not found then raise exception 'application not found' using errcode = 'P0002'; end if;
  if p_action in ('note', 'ask', 'recommend', 'approve', 'refuse', 'restrict') and char_length(words) not between 10 and 1000 then
    raise exception 'write between 10 and 1,000 characters' using errcode = '22023';
  end if;
  if p_action in ('recommend', 'approve', 'refuse', 'ask') and a.state in ('withdrawn', 'approved') then raise exception 'that cannot be done at this stage' using errcode = '22023'; end if;
  if p_action in ('recommend', 'approve') and exists (select 1 from public.check_states(a.user_id, a.role) s where s.state <> 'passed') then
    raise exception 'every check has to be passed and in date first' using errcode = '22023';
  end if;
  if p_action in ('ask', 'recommend', 'approve', 'refuse') and a.state = 'unsuccessful' then raise exception 'this has been decided. The member can appeal' using errcode = '22023'; end if;
  -- An appeal is heard by someone who did not make the decision.
  if a.state <> 'approved' and p_action in ('ask', 'recommend', 'approve', 'refuse') and a.decided_by = auth.uid() then
    raise exception 'an appeal is decided by someone who did not make the first decision' using errcode = '42501';
  end if;

  if p_action = 'take' then update public.member_applications set assigned_to = auth.uid(), state = case when a.state = 'submitted' then 'under_review' else a.state end where id = a.id;
  elsif p_action = 'release' then update public.member_applications set assigned_to = null where id = a.id;
  elsif p_action = 'priority' then update public.member_applications set priority = case a.priority when 'high' then 'normal' else 'high' end where id = a.id;
  elsif p_action = 'note' then event := 'staff_note';
  elsif p_action = 'ask' then
    update public.member_applications set state = 'evidence_requested', recommended_by = null where id = a.id; event := 'asked'; tell := 'application_information';
  elsif p_action = 'recommend' then
    update public.member_applications set state = 'recommended', recommended_by = auth.uid() where id = a.id; event := 'recommended';
  elsif p_action = 'approve' then
    if second and (a.state <> 'recommended' or a.recommended_by is null) then raise exception 'someone else has to recommend it first' using errcode = '22023'; end if;
    if second and a.recommended_by = auth.uid() then raise exception 'a different member of staff has to approve it' using errcode = '42501'; end if;
    update public.member_applications set state = 'approved', decided_by = auth.uid(), decided_at = now(), reason = null, renewal_at = null where id = a.id; event := 'approved'; tell := 'application_approved';
  elsif p_action = 'refuse' then
    update public.member_applications set state = 'unsuccessful', decided_by = auth.uid(), decided_at = now(), reason = words where id = a.id; event := 'refused'; tell := 'application_refused';
  elsif p_action = 'restrict' then
    if a.state <> 'approved' then raise exception 'only an approved member can be restricted' using errcode = '22023'; end if;
    update public.member_applications set state = 'restricted', decided_by = auth.uid(), decided_at = now(), reason = words where id = a.id; event := 'restricted'; tell := 'application_restricted';
  else raise exception 'choose what to do' using errcode = '22023'; end if;

  if event is not null then
    insert into public.application_events (application_id, side, actor_id, kind, body, shown)
    values (a.id, 'staff', auth.uid(), event, words, event not in ('staff_note', 'recommended', 'approved'));
    if event = 'approved' then insert into public.application_events (application_id, side, kind) values (a.id, 'system', 'you_were_approved'); end if;
  end if;
  if tell is not null then perform public.notify_member(a.user_id, tell, a.id); end if;
  perform public.write_audit('application.' || p_action, 'application:' || a.id, null);
end;
$$;

-- Once per person per expiry: a notice 30 days before a check runs out. Nightly, server code only.
create or replace function public.remind_expiring_checks()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  n integer := 0;
  a record;
begin
  for a in select x.id, x.user_id, x.role from public.member_applications x where x.state = 'approved' loop
    if public.application_status(a.user_id, a.role) in ('expiring', 'expired')
       and not exists (select 1 from public.notifications t where t.user_id = a.user_id and t.kind = 'application_expiring' and t.target_id = a.id and t.created_at > now() - interval '45 days') then
      perform public.notify_member(a.user_id, 'application_expiring', a.id);
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;

-- -----------------------------------------------------------------------------
-- The member's copy of their data, closing an account, and old applications
-- -----------------------------------------------------------------------------
alter table public.retention_periods drop constraint retention_periods_kind_check;
alter table public.retention_periods add constraint retention_periods_kind_check check (kind in
  ('loan_records', 'loan_records_negative', 'introductions', 'checks', 'reports', 'audit_log', 'notifications', 'invitations', 'invitation_requests', 'pilot_list', 'past_loans', 'contact_messages', 'help_questions', 'complaints', 'applications'));
insert into public.retention_periods (kind, keep_for) values ('applications', '12 months'); -- a draft, switched off like the rest

do $$
declare
  x record;
  def text;
begin
  for x in select * from (values
    ('public.export_my_data()', '    ''test_login'', exists', '    ''details_for_checks'', (select to_jsonb(d) - ''user_id'' from public.member_details d where d.user_id = me),
    ''applications'', (select coalesce(jsonb_agg(to_jsonb(a) - ''application_id''), ''[]'') from public.my_applications() a),
    ''test_login'', exists'),
    ('public.close_account(uuid)', '  delete from public.member_roles where user_id = p_user;', '  delete from public.member_applications where user_id = p_user; -- checks and history go with it
  delete from public.member_details where user_id = p_user;
  delete from public.member_roles where user_id = p_user;'),
    ('public.retention_due(text, interval)', '    when ''invitations'' then', '    when ''applications'' then
      return query select a.id::text from public.member_applications a
       where (a.state = ''unsuccessful'' and a.decided_at < cutoff)
          or (a.state = ''withdrawn'' and (select max(e.created_at) from public.application_events e where e.application_id = a.id) < cutoff);
    when ''invitations'' then'),
    ('public.run_retention()', '      when ''invitations'' then', '      when ''applications'' then delete from public.member_applications a where a.id = any (ids::uuid[]);
      when ''invitations'' then')
  ) v(f, was, now_is) loop
    def := pg_get_functiondef(x.f::regprocedure);
    if array_length(string_to_array(def, x.was), 1) <> 2 then raise exception '% has changed; check this migration', x.f; end if;
    execute replace(def, x.was, x.now_is);
  end loop;
end;
$$;

-- =============================================================================
-- Privileges
-- =============================================================================
do $$
declare
  f text;
begin
  foreach f in array array['check_states(uuid, text)', 'member_approved(uuid, text)', 'can_discover(uuid)', 'already_linked(uuid)', 'can_see_operator(uuid)', 'can_open_share(uuid)', 'drop_checks(uuid, text[], text)',
    'checked_details_changed()', 'application_gaps(uuid, text)', 'application_status(uuid, text)', 'record_provider_check(uuid, text, text, text, text, text)', 'remind_expiring_checks()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['is_support_aal2()', 'can_read_introduction(uuid)', 'verification_open()', 'save_member_details(text, text, text, text, text, text)', 'my_applications()', 'submit_application(text)', 'answer_application(text, text, text)',
    'application_queue()', 'application_case(uuid)', 'record_application_check(uuid, text, text, text, text)', 'decide_application(uuid, text, text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end;
$$;
grant execute on function public.record_provider_check(uuid, text, text, text, text, text), public.remind_expiring_checks() to service_role;
