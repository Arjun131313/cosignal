-- =============================================================================
-- Proof that an operator runs their company
--
-- Anyone can type a company number, and a matching name is only a hint. Now:
--   1. The operator asks for a letter. Staff post it to the registered office
--      on the public record. It carries a one-time code and names the member,
--      so the real directors learn about a false claim.
--   2. The operator enters the code. Their profile then says when. No document
--      is asked for or kept, and it never says more than what was shown.
--   3. If a company was linked by the wrong person, an administrator can remove
--      the link and free it for the right one.
--   4. A company with insolvency history stays on the operator's profile after
--      they unlink it, if they had loan records or had shown they run it.
-- =============================================================================

create table public.company_letters (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  status     text not null default 'asked' check (status in ('asked', 'posted', 'proven', 'refused')),
  address    jsonb not null, -- as on the public record when they asked
  code_hash  text,
  tries      integer not null default 0,
  asked_at   timestamptz not null default now(),
  posted_at  timestamptz,
  posted_by  uuid references public.profiles (id) on delete set null,
  proven_at  timestamptz,
  refused_at timestamptz,
  reason     text check (char_length(reason) <= 500), -- why staff refused; the operator sees it
  constraint letter_posted_has_code check (status <> 'posted' or (code_hash is not null and posted_at is not null)),
  constraint letter_proven_has_date check ((status = 'proven') = (proven_at is not null))
);
create unique index company_letters_one_open on public.company_letters (company_id) where status in ('asked', 'posted');
create index company_letters_company_idx on public.company_letters (company_id, asked_at desc);
comment on table public.company_letters is
  'Letters to a company''s registered office. Only a hash of the code is kept. Read and changed through functions only.';
alter table public.company_letters enable row level security;
revoke all on public.company_letters from public, anon, authenticated;

create or replace function public.ask_company_letter(p_company_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.companies%rowtype;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into c from public.companies where id = p_company_id and owner_id = auth.uid() for update;
  if not found or not public.has_role('operator') then raise exception 'company not found' using errcode = 'P0002'; end if;
  if c.status <> 'active' then raise exception 'we can only write to a company that is active' using errcode = '22023'; end if;
  if c.registered_address is null or nullif(btrim(coalesce(c.registered_address ->> 'postal_code', '')), '') is null then
    raise exception 'the public record has no full address for this company' using errcode = '22023';
  end if;
  if exists (select 1 from public.company_letters l where l.company_id = c.id and l.status in ('asked', 'posted', 'proven')) then
    raise exception 'you have already asked for a letter' using errcode = '22023';
  end if;
  -- Counted from the log, because unlinking the company deletes its letters.
  if (select count(*) from public.audit_log a where a.actor_id = auth.uid() and a.action = 'company.letter_asked' and a.created_at > now() - interval '90 days') >= 3 then
    raise exception 'you have asked for 3 letters in 90 days, so please contact us' using errcode = '22023';
  end if;
  insert into public.company_letters (company_id, address) values (c.id, c.registered_address);
  perform public.write_audit('company.letter_asked', 'company:' || c.company_number, null);
end;
$$;

-- The operator's own latest letter for each company. Never the code.
create or replace function public.my_company_letters()
returns table (id uuid, company_id uuid, status text, address jsonb, asked_at timestamptz, posted_at timestamptz, proven_at timestamptz, reason text, expired boolean, tries_left integer)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (l.company_id) l.id, l.company_id, l.status, l.address, l.asked_at, l.posted_at, l.proven_at, l.reason,
         coalesce(l.status = 'posted' and l.posted_at < now() - interval '30 days', false), greatest(5 - l.tries, 0)
    from public.company_letters l join public.companies c on c.id = l.company_id
   where c.owner_id = auth.uid() and public.strong_session()
   order by l.company_id, l.asked_at desc;
$$;

-- Answers in words, so that a wrong try is kept and counted.
create or replace function public.use_company_code(p_letter_id uuid, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.company_letters%rowtype;
  number text;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  select x.* into l from public.company_letters x join public.companies c on c.id = x.company_id
   where x.id = p_letter_id and c.owner_id = auth.uid() for update of x;
  if not found then raise exception 'letter not found' using errcode = 'P0002'; end if;
  if l.status <> 'posted' then raise exception 'there is no code to use' using errcode = '22023'; end if;
  if l.posted_at < now() - interval '30 days' then return 'expired'; end if;
  if l.tries >= 5 then return 'too_many'; end if;
  select c.company_number into number from public.companies c where c.id = l.company_id;
  if l.code_hash is distinct from public.invite_code_hash(p_code) then
    update public.company_letters set tries = tries + 1 where id = l.id;
    perform public.write_audit('company.code_wrong', 'company:' || number, null);
    return case when l.tries >= 4 then 'too_many' else 'wrong' end;
  end if;
  update public.company_letters set status = 'proven', proven_at = now(), code_hash = null where id = l.id;
  perform public.write_audit('company.proven', 'company:' || number, 'code from a letter to the registered office');
  return 'ok';
end;
$$;

-- Staff: letters to post, and letters posted but not used.
create or replace function public.company_letter_queue()
returns table (id uuid, status text, member_id uuid, member_name text, company_name text, company_number text, company_source text, address jsonb,
               director_match boolean, asked_at timestamptz, posted_at timestamptz, expired boolean, out_of_tries boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  return query
    select l.id, l.status, p.id, p.full_name, c.name, c.company_number, c.source, l.address,
           exists (select 1 from public.company_officers o where o.company_id = c.id and o.matches_owner and o.resigned_on is null),
           l.asked_at, l.posted_at, coalesce(l.posted_at < now() - interval '30 days', false), l.tries >= 5
      from public.company_letters l join public.companies c on c.id = l.company_id join public.profiles p on p.id = c.owner_id
     where l.status in ('asked', 'posted') and not public.is_suspended(p.id)
     order by l.status, l.asked_at;
end;
$$;

-- Gives the code once, for printing. Calling it again makes a new code for a new letter; the old one stops working.
create or replace function public.write_company_letter(p_letter_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  code text;
  who uuid;
  number text;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  select c.owner_id, c.company_number into who, number
    from public.company_letters l join public.companies c on c.id = l.company_id
   where l.id = p_letter_id and l.status in ('asked', 'posted') for update of l;
  if who is null then raise exception 'letter not found' using errcode = 'P0002'; end if;
  code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  code := substr(code, 1, 4) || '-' || substr(code, 5, 4) || '-' || substr(code, 9, 4);
  update public.company_letters set status = 'posted', code_hash = public.invite_code_hash(code), tries = 0, posted_at = now(), posted_by = auth.uid() where id = p_letter_id;
  perform public.notify_member(who, 'company_letter_posted', null);
  perform public.write_audit('company.letter_written', 'company:' || number, null);
  return code;
end;
$$;

create or replace function public.refuse_company_letter(p_letter_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  why text := btrim(coalesce(p_reason, ''));
  who uuid;
  number text;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  if char_length(why) not between 10 and 500 then raise exception 'give a reason of 10 to 500 characters' using errcode = '22023'; end if;
  select c.owner_id, c.company_number into who, number
    from public.company_letters l join public.companies c on c.id = l.company_id
   where l.id = p_letter_id and l.status in ('asked', 'posted') for update of l;
  if who is null then raise exception 'letter not found' using errcode = 'P0002'; end if;
  update public.company_letters l set status = 'refused', refused_at = now(), reason = why, code_hash = null where l.id = p_letter_id;
  perform public.notify_member(who, 'company_letter_refused', null);
  perform public.write_audit('company.letter_refused', 'company:' || number, why);
end;
$$;

-- -----------------------------------------------------------------------------
-- What stays after a company is unlinked
-- -----------------------------------------------------------------------------
alter table public.company_history add column name text;
alter table public.company_history add column had_insolvency boolean not null default false;
comment on column public.company_history.had_insolvency is
  'Whether the public record showed insolvency history when the company was unlinked. Shown on the operator''s profile.';

-- A letter goes when its company does, before the trigger below could look, so note it first.
alter table public.companies add column proven_at timestamptz;
comment on column public.companies.proven_at is 'When the owner entered a code posted to the registered office. Set by the database only.';
create or replace function public.company_letters_after_proven()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.companies set proven_at = new.proven_at where id = new.company_id;
  return null;
end;
$$;
create trigger company_letters_after_proven after update of status on public.company_letters
  for each row when (new.status = 'proven' and old.status <> 'proven') execute function public.company_letters_after_proven();

create or replace function public.companies_after_unlink()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.proven_at is not null or exists (select 1 from public.deals d where d.operator_id = old.owner_id and d.status = 'active') then
    insert into public.company_history (company_number, owner_id, name, had_insolvency) values (old.company_number, old.owner_id, old.name, old.has_insolvency_history)
    on conflict (company_number, owner_id) do update set
      unlinked_at = now(), name = excluded.name, had_insolvency = excluded.had_insolvency or public.company_history.had_insolvency;
  end if;
  return null;
end;
$$;

-- What a member may see about an operator's companies beyond the headline facts.
create or replace function public.operator_company_facts(p_operator_id uuid)
returns table (company_number text, company_name text, linked boolean, proven_at timestamptz, director_match boolean, had_insolvency boolean, unlinked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with visible as (
    select p.id from public.profiles p join public.member_roles m on m.user_id = p.id and m.role = 'operator'
     where p.id = p_operator_id and public.strong_session() and not public.is_suspended(p.id) and not public.is_closed(p.id))
  select c.company_number, c.name, true, c.proven_at,
         exists (select 1 from public.company_officers o where o.company_id = c.id and o.matches_owner and o.resigned_on is null),
         c.has_insolvency_history, null::timestamptz
    from public.companies c join visible v on v.id = c.owner_id
  union all
  select h.company_number, h.name, false, null, false, true, h.unlinked_at
    from public.company_history h join visible v on v.id = h.owner_id
   where h.had_insolvency and not exists (select 1 from public.companies c where c.company_number = h.company_number and c.owner_id = h.owner_id);
$$;

-- For a company linked by the wrong person. Frees it, with nothing left on their profile.
create or replace function public.staff_unlink_company(p_user uuid, p_number text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason text := btrim(coalesce(p_reason, ''));
  gone integer;
  freed integer;
begin
  if not public.is_admin_aal2() then raise exception 'administrators with two-step sign-in only' using errcode = '42501'; end if;
  if char_length(reason) not between 10 and 1000 then raise exception 'give a reason of 10 to 1,000 characters' using errcode = '22023'; end if;
  delete from public.companies c where c.owner_id = p_user and c.company_number = p_number;
  get diagnostics gone = row_count;
  delete from public.company_history h where h.owner_id = p_user and h.company_number = p_number;
  get diagnostics freed = row_count;
  if gone + freed = 0 then raise exception 'company not found' using errcode = 'P0002'; end if;
  if gone > 0 then perform public.notify_member(p_user, 'company_unlinked', null); end if;
  perform public.write_audit('company.unlinked_by_staff', 'company:' || p_number || ' member:' || p_user, reason);
end;
$$;

revoke all on function public.ask_company_letter(uuid), public.my_company_letters(), public.use_company_code(uuid, text), public.company_letter_queue(),
  public.write_company_letter(uuid), public.refuse_company_letter(uuid, text), public.operator_company_facts(uuid), public.staff_unlink_company(uuid, text, text),
  public.company_letters_after_proven() from public, anon, service_role;
revoke all on function public.company_letters_after_proven() from authenticated;
grant execute on function public.ask_company_letter(uuid), public.my_company_letters(), public.use_company_code(uuid, text), public.company_letter_queue(),
  public.write_company_letter(uuid), public.refuse_company_letter(uuid, text), public.operator_company_facts(uuid), public.staff_unlink_company(uuid, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- The staff member page, and the member's copy of their data
-- -----------------------------------------------------------------------------
do $$
declare
  x record;
  def text;
begin
  for x in select * from (values
    ('public.staff_member(uuid)', '''status'', c.status) order by c.name', '''status'', c.status, ''proven_at'', c.proven_at) order by c.name'),
    ('public.staff_member(uuid)', '''suspensions'', (select', '''old_companies'', (select coalesce(jsonb_agg(jsonb_build_object(''name'', h.name, ''number'', h.company_number, ''unlinked_at'', h.unlinked_at) order by h.unlinked_at), ''[]'') from public.company_history h where h.owner_id = p.id),
    ''suspensions'', (select'),
    ('public.export_my_data()', '''unlinked_companies'', (select', '''company_letters'', (select coalesce(jsonb_agg(jsonb_build_object(''company_number'', c.company_number, ''status'', l.status, ''asked_at'', l.asked_at, ''posted_at'', l.posted_at, ''confirmed_at'', l.proven_at, ''refused_at'', l.refused_at, ''reason'', l.reason) order by l.asked_at), ''[]'') from public.company_letters l join public.companies c on c.id = l.company_id where c.owner_id = me),
    ''unlinked_companies'', (select'),
    ('public.export_my_data()', '''unlinked_at'', h.unlinked_at)', '''name'', h.name, ''insolvency_history'', h.had_insolvency, ''unlinked_at'', h.unlinked_at)')
  ) v(f, was, now_is) loop
    def := pg_get_functiondef(x.f::regprocedure);
    if (length(def) - length(replace(def, x.was, ''))) <> length(x.was) then
      raise exception '% has changed; check this migration', x.f;
    end if;
    execute replace(def, x.was, x.now_is);
  end loop;
end;
$$;
