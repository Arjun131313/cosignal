-- =============================================================================
-- Properties: one page per building, with every loan on it.
--
-- An operator often borrows from several people for one property and writes the
-- same update to each. Here they write it once.
--
--   * A property, its name and its list of loans are private to the operator. A
--     lender is never told that other loans or lenders exist.
--   * One update becomes an ordinary progress update on each loan, through
--     post_deal_update(), so the same rules, alerts, corrections and reports
--     apply. Loans both sides confirmed as repaid are left out.
--   * An update can also carry the budget, what has been spent, and photos of
--     the building. Each lender keeps what they were sent: taking a loan off a
--     property later changes nothing on that lender's record.
--   * Everything here is typed in by the operator: self-reported.
-- =============================================================================

create table public.properties (
  id          uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.profiles (id),
  name        text not null check (char_length(btrim(name)) between 3 and 80),
  town        text not null check (char_length(town) <= 60),
  created_at  timestamptz not null default now()
);
create index properties_operator_idx on public.properties (operator_id);
comment on table public.properties is 'One building an operator has loans on. Private to the operator.';

create table public.property_loans (
  deal_id     uuid primary key references public.deals (id) on delete cascade,
  property_id uuid not null references public.properties (id) on delete cascade,
  added_at    timestamptz not null default now()
);
create index property_loans_property_idx on public.property_loans (property_id);

create table public.property_updates (
  id            uuid primary key default gen_random_uuid(),
  property_id   uuid not null references public.properties (id),
  percent_done  integer not null check (percent_done between 0 and 100),
  delay_months  integer not null check (delay_months between 0 and 36),
  budget_pounds integer check (budget_pounds between 1 and 100000000),
  spent_pounds  integer check (spent_pounds between 0 and 100000000),
  created_at    timestamptz not null default now(),
  constraint property_updates_money check ((budget_pounds is null) = (spent_pounds is null))
);
create index property_updates_property_idx on public.property_updates (property_id, created_at);
comment on table public.property_updates is 'Figures of one update sent to several loans. The words are on each loan''s own deal_updates row.';

create table public.property_update_loans (
  deal_update_id     uuid primary key references public.deal_updates (id) on delete cascade,
  property_update_id uuid not null references public.property_updates (id)
);
create index property_update_loans_update_idx on public.property_update_loans (property_update_id);

create table public.property_photos (
  id                 uuid primary key default gen_random_uuid(),
  property_update_id uuid not null references public.property_updates (id) on delete cascade,
  caption            text not null check (char_length(caption) <= 120),
  storage_path       text unique,
  size_bytes         integer not null check (size_bytes between 1 and 5242880),
  created_at         timestamptz not null default now(),
  ready_at           timestamptz,
  removed_at         timestamptz,
  check ((removed_at is null) = (storage_path is not null))
);
create index property_photos_update_idx on public.property_photos (property_update_id, created_at);
comment on table public.property_photos is
  'Photos of the building only, in the private store "project-photos". A removed photo leaves a line saying so.';

-- What was sent to a lender is never changed. Rows go only once the loans they
-- were sent to have gone.
create or replace function public.property_history_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if tg_table_name = 'property_updates' and not exists (select 1 from public.property_update_loans x where x.property_update_id::text = to_jsonb(old) ->> 'id') then return old; end if;
    if tg_table_name = 'property_update_loans' and not exists (select 1 from public.deal_updates x where x.id::text = to_jsonb(old) ->> 'deal_update_id') then return old; end if;
  end if;
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end;
$$;
create trigger property_updates_guard before update or delete on public.property_updates for each row execute function public.property_history_guard();
create trigger property_update_loans_guard before update or delete on public.property_update_loans for each row execute function public.property_history_guard();

create or replace function public.queue_property_photo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.storage_path is not null then
    insert into public.files_to_delete (storage_path, store) values (old.storage_path, 'project-photos') on conflict do nothing;
  end if;
  return null;
end;
$$;
create trigger property_photos_deleted after delete on public.property_photos for each row execute function public.queue_property_photo();

create or replace function public.property_update_loan_gone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p uuid;
begin
  if exists (select 1 from public.property_update_loans x where x.property_update_id = old.property_update_id) then return null; end if;
  delete from public.property_updates u where u.id = old.property_update_id returning u.property_id into p;
  delete from public.properties x where x.id = p and public.is_closed(x.operator_id)
     and not exists (select 1 from public.property_updates u where u.property_id = x.id);
  return null;
end;
$$;
create trigger property_update_loans_gone after delete on public.property_update_loans for each row execute function public.property_update_loan_gone();

-- -----------------------------------------------------------------------------
-- What an operator can do
-- -----------------------------------------------------------------------------
create or replace function public.my_property(p_property_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  perform 1 from public.properties p where p.id = p_property_id and p.operator_id = auth.uid() for update;
  if not found then raise exception 'not your property' using errcode = '42501'; end if;
  return p_property_id;
end;
$$;

create or replace function public.save_property(p_id uuid, p_name text, p_town text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid := p_id;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  if not public.has_role('operator') then raise exception 'you need the operator role to add a property' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 3 and 80 then raise exception 'give the property a name of 3 to 80 characters' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_town, ''))) not between 2 and 60 then raise exception 'enter the town, in 2 to 60 characters' using errcode = '22023'; end if;
  if p_id is not null then
    perform public.my_property(p_id);
    update public.properties set name = btrim(p_name), town = btrim(p_town) where id = p_id;
  else
    perform pg_advisory_xact_lock(hashtext('properties:' || me));
    if (select count(*) from public.properties where operator_id = me) >= 100 then raise exception 'you can add up to 100 properties' using errcode = '54000'; end if;
    insert into public.properties (operator_id, name, town) values (me, btrim(p_name), btrim(p_town)) returning id into new_id;
    perform public.write_audit('property.added', 'property:' || new_id, null);
  end if;
  return new_id;
end;
$$;

create or replace function public.delete_property(p_property_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  perform public.my_property(p_property_id);
  if exists (select 1 from public.property_updates u where u.property_id = p_property_id) then
    raise exception 'updates have been sent from this property, so it stays' using errcode = '42501';
  end if;
  delete from public.properties where id = p_property_id;
  perform public.write_audit('property.deleted', 'property:' || p_property_id, null);
end;
$$;

-- Put a loan on a property, or take it off with null.
create or replace function public.set_loan_property(p_deal_id uuid, p_property_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  perform 1 from public.deals d where d.id = p_deal_id and d.operator_id = auth.uid() and d.status in ('invited', 'active') for update;
  if not found then raise exception 'not your loan' using errcode = '42501'; end if;
  if p_property_id is null then
    delete from public.property_loans where deal_id = p_deal_id;
  else
    perform public.my_property(p_property_id);
    insert into public.property_loans (deal_id, property_id) values (p_deal_id, p_property_id)
    on conflict (deal_id) do update set property_id = excluded.property_id, added_at = now();
  end if;
  perform public.write_audit('property.loan_' || case when p_property_id is null then 'taken_off' else 'put_on' end, 'deal:' || p_deal_id, null);
end;
$$;

-- Loans an update goes to: joined by both, and not yet confirmed as repaid.
create or replace function public.property_update_targets(p_property_id uuid)
returns table (deal_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id from public.property_loans l join public.deals d on d.id = l.deal_id
   where l.property_id = p_property_id and d.status = 'active' and not public.deal_repaid(d.id)
   order by d.id;
$$;

create or replace function public.post_property_update(p_property_id uuid, p_percent integer, p_delay_months integer, p_body text, p_budget integer, p_spent integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  target uuid;
  highest integer;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  perform public.my_property(p_property_id);
  if (p_budget is null) <> (p_spent is null) then raise exception 'enter both the budget and what has been spent, or leave both empty' using errcode = '22023'; end if;
  if p_budget not between 1 and 100000000 or p_spent not between 0 and 100000000 then
    raise exception 'enter the budget and spending in whole pounds, up to £100,000,000' using errcode = '22023';
  end if;
  if not exists (select 1 from public.property_update_targets(p_property_id)) then
    raise exception 'no loan on this property can receive an update yet' using errcode = '22023';
  end if;
  if p_percent is null or p_percent not between 0 and 100 or p_delay_months is null or p_delay_months not between 0 and 36 then
    raise exception 'progress must be between 0%% and 100%%, and a delay between 0 and 36 months' using errcode = '22023';
  end if;
  -- Said here once, because the loan's own message would not say which loan.
  select max(u.percent_done) into highest from public.deal_updates u join public.property_update_targets(p_property_id) t on t.deal_id = u.deal_id;
  if p_percent < highest then
    raise exception 'one of these lenders was already told %. Progress cannot go below that. Correct that update instead', highest || '%' using errcode = '22023';
  end if;
  insert into public.property_updates (property_id, percent_done, delay_months, budget_pounds, spent_pounds)
  values (p_property_id, p_percent, p_delay_months, p_budget, p_spent) returning id into new_id;
  for target in select t.deal_id from public.property_update_targets(p_property_id) t loop
    insert into public.property_update_loans (deal_update_id, property_update_id)
    values (public.post_deal_update(target, p_percent, p_delay_months, p_body), new_id);
  end loop;
  return new_id;
end;
$$;

create or replace function public.correct_property_update(p_update_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sent uuid;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  perform public.my_property((select u.property_id from public.property_updates u where u.id = p_update_id));
  for sent in select x.deal_update_id from public.property_update_loans x where x.property_update_id = p_update_id order by 1 loop
    perform public.correct_deal_update(sent, p_body);
  end loop;
end;
$$;

-- When staff remove the wording of one copy, the same words go from the other
-- copies, and so do the photos sent with them.
create or replace function public.property_update_wording_removed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  src uuid;
  other record;
begin
  select x.property_update_id into src from public.property_update_loans x where x.deal_update_id = coalesce(new.corrects, new.id);
  if src is null then return null; end if;
  -- One alert for each loan, or the only loan named would be the reporter's.
  for other in
    update public.deal_updates u set body = '', removed_at = now()
      from public.property_update_loans x
     where x.property_update_id = src and x.deal_update_id = coalesce(u.corrects, u.id) and u.removed_at is null
       and u.body = old.body and (u.corrects is null) = (new.corrects is null)
    returning u.deal_id
  loop
    perform public.notify_member(d.operator_id, 'wording_removed', d.id) from public.deals d where d.id = other.deal_id;
  end loop;
  if new.corrects is null then
    insert into public.files_to_delete (storage_path, store)
    select p.storage_path, 'project-photos' from public.property_photos p where p.property_update_id = src and p.storage_path is not null on conflict do nothing;
    update public.property_photos set caption = '', storage_path = null, removed_at = now() where property_update_id = src and removed_at is null;
  end if;
  return null;
end;
$$;
create trigger deal_updates_wording_removed after update of removed_at on public.deal_updates
  for each row when (old.removed_at is null and new.removed_at is not null) execute function public.property_update_wording_removed();

-- -----------------------------------------------------------------------------
-- Photos
-- -----------------------------------------------------------------------------
create or replace function public.add_property_photo(p_update_id uuid, p_caption text, p_size integer)
returns table (picture_id uuid, storage_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := gen_random_uuid();
  words text := btrim(coalesce(p_caption, ''));
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  perform public.my_property((select u.property_id from public.property_updates u where u.id = p_update_id));
  if char_length(words) not between 3 and 120 then raise exception 'say what the photo shows, in 3 to 120 characters' using errcode = '22023'; end if;
  if public.wording_problem(words) is not null then raise exception '%', public.wording_problem(words) using errcode = '22023'; end if;
  if p_size is null or p_size not between 1 and 5242880 then raise exception 'photos can be up to 5 MB' using errcode = '22023'; end if;
  if exists (select 1 from public.property_update_loans x join public.deal_updates u on u.id = x.deal_update_id where x.property_update_id = p_update_id and u.removed_at is not null) then
    raise exception 'staff removed this update, so it cannot have new photos' using errcode = '42501';
  end if;
  if exists (select 1 from public.property_updates u where u.id = p_update_id and u.created_at < now() - interval '7 days') then
    raise exception 'photos can be added for 7 days after an update. Post a new update instead' using errcode = '22023';
  end if;
  if (select count(*) from public.property_photos x where x.property_update_id = p_update_id) >= 12
     or (select count(*) from public.property_photos x where x.property_update_id = p_update_id and x.removed_at is null) >= 6 then
    raise exception 'an update can hold 6 photos' using errcode = '22023';
  end if;
  insert into public.property_photos (id, property_update_id, caption, storage_path, size_bytes)
  values (new_id, p_update_id, words, p_update_id || '/' || new_id || '.jpg', p_size);
  perform public.write_audit('property_photo.added', 'property_update:' || p_update_id, null);
  return query select new_id, p_update_id || '/' || new_id || '.jpg';
end;
$$;

-- A photo nobody else has seen simply goes. One that lenders could see leaves a line behind.
create or replace function public.remove_property_photo(p_picture_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.property_photos%rowtype;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  select x.* into f from public.property_photos x where x.id = p_picture_id and x.removed_at is null for update;
  perform public.my_property((select u.property_id from public.property_updates u where u.id = f.property_update_id));
  if f.ready_at is null then
    delete from public.property_photos where id = f.id;
  else
    insert into public.files_to_delete (storage_path, store) values (f.storage_path, 'project-photos') on conflict do nothing;
    update public.property_photos set caption = '', storage_path = null, removed_at = now() where id = f.id;
  end if;
  perform public.write_audit('property_photo.removed', 'property_update:' || f.property_update_id, null);
  return f.storage_path;
end;
$$;

create or replace function public.property_photo_checked(p_picture_id uuid, p_size integer)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.property_photos set ready_at = now(), size_bytes = p_size where id = p_picture_id and ready_at is null and removed_at is null;
$$;

-- The stored path, if this person may see the photo now: the operator, a lender
-- whose loan was sent that update, or staff while a report about it is open.
create or replace function public.open_property_photo(p_picture_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  path text;
begin
  if not public.strong_session() then return null; end if;
  select x.storage_path into path from public.property_photos x
   where x.id = p_picture_id and x.ready_at is not null and x.removed_at is null
     and exists (select 1 from public.property_update_loans l join public.deal_updates u on u.id = l.deal_update_id
                  where l.property_update_id = x.property_update_id
                    and (public.is_deal_party(u.deal_id)
                      or (public.is_staff_aal2() and exists (select 1 from public.content_reports r where r.target_type = 'update' and r.target_id = u.id::text and r.status = 'open'))));
  if path is not null and public.is_staff_aal2() then perform public.write_audit('property_photo.opened_by_staff', 'photo:' || p_picture_id, null); end if;
  return path;
end;
$$;

-- The figures and photos behind a loan's updates, for its two sides. Says
-- nothing about the property or any other loan.
create or replace function public.deal_update_extras(p_deal_id uuid)
returns table (deal_update_id uuid, budget_pounds integer, spent_pounds integer, photos jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, p.budget_pounds, p.spent_pounds,
         (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'caption', x.caption, 'removed_at', x.removed_at) order by x.created_at), '[]')
            from public.property_photos x where x.property_update_id = p.id and x.ready_at is not null)
    from public.deal_updates u join public.property_update_loans l on l.deal_update_id = u.id join public.property_updates p on p.id = l.property_update_id
   where u.deal_id = p_deal_id and public.strong_session() and public.is_deal_party(p_deal_id)
   order by u.created_at desc;
$$;

-- For staff, while a report about that update is open.
create or replace function public.reported_update_photos()
returns table (update_id uuid, photo_id uuid, caption text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct l.deal_update_id, x.id, x.caption
    from public.content_reports r join public.property_update_loans l on l.deal_update_id::text = r.target_id
    join public.property_photos x on x.property_update_id = l.property_update_id
   where r.target_type = 'update' and r.status = 'open' and x.ready_at is not null and x.removed_at is null and (select public.is_staff_aal2());
$$;

-- -----------------------------------------------------------------------------
-- Closing an account, and a copy of your data
-- -----------------------------------------------------------------------------
create or replace function public.properties_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.properties p where p.operator_id = new.user_id and not exists (select 1 from public.property_updates u where u.property_id = p.id);
  delete from public.property_loans l using public.properties p where p.id = l.property_id and p.operator_id = new.user_id;
  -- What lenders were sent stays on their loans. The name was only ever the operator's.
  update public.properties set name = 'Property', town = '' where operator_id = new.user_id;
  return new;
end;
$$;
create trigger closed_accounts_properties after insert on public.closed_accounts for each row execute function public.properties_on_close();

do $$
declare
  def text := pg_get_functiondef('public.export_my_data()'::regprocedure);
begin
  if strpos(def, E'    ''invitation'', (select') = 0 then raise exception 'export_my_data(): place to add properties not found'; end if;
  execute replace(def, E'    ''invitation'', (select', E'    ''properties'', (select coalesce(jsonb_agg(jsonb_build_object(''name'', p.name, ''town'', p.town, ''added_at'', p.created_at,
        ''loans'', (select coalesce(jsonb_agg(d.title order by l.added_at), ''[]'') from public.property_loans l join public.deals d on d.id = l.deal_id where l.property_id = p.id)) order by p.created_at), ''[]'') from public.properties p where p.operator_id = me),
    ''budget_figures_and_photos'', (select coalesce(jsonb_agg(jsonb_build_object(''loan'', d.title, ''sent_at'', u.created_at, ''budget_pounds'', x.budget_pounds, ''spent_pounds'', x.spent_pounds,
        ''photos'', (select coalesce(jsonb_agg(case when f ->> ''removed_at'' is null then f ->> ''caption'' else ''Photo removed'' end), ''[]'') from jsonb_array_elements(x.photos) f)) order by u.created_at), ''[]'')
        from public.deals d cross join lateral public.deal_update_extras(d.id) x join public.deal_updates u on u.id = x.deal_update_id where me in (d.operator_id, d.investor_id)),
    ''invitation'', (select');
end;
$$;

-- =============================================================================
-- Row level security and privileges
-- =============================================================================
alter table public.properties            enable row level security;
alter table public.property_loans        enable row level security;
alter table public.property_updates      enable row level security;
alter table public.property_update_loans enable row level security;
alter table public.property_photos       enable row level security;

create policy properties_select_own on public.properties
  for select to authenticated using (operator_id = (select auth.uid()) and (select public.strong_session()));
create policy property_loans_select_own on public.property_loans
  for select to authenticated using (exists (select 1 from public.properties p where p.id = property_id));
create policy property_updates_select_own on public.property_updates
  for select to authenticated using (exists (select 1 from public.properties p where p.id = property_id));
create policy property_update_loans_select_own on public.property_update_loans
  for select to authenticated using (exists (select 1 from public.property_updates u where u.id = property_update_id));
create policy property_photos_select_own on public.property_photos
  for select to authenticated using (exists (select 1 from public.property_updates u where u.id = property_update_id));

revoke all on table public.properties, public.property_loans, public.property_updates, public.property_update_loans, public.property_photos from public, anon, authenticated, service_role;
grant select on public.properties, public.property_loans, public.property_updates, public.property_update_loans, public.property_photos to authenticated;

do $$
declare f text;
begin
  foreach f in array array['property_history_guard()', 'queue_property_photo()', 'property_update_loan_gone()', 'my_property(uuid)', 'property_update_targets(uuid)',
                           'property_update_wording_removed()', 'properties_on_close()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
  end loop;
  execute 'revoke all on function public.property_photo_checked(uuid, integer) from public, anon, authenticated';
  execute 'grant execute on function public.property_photo_checked(uuid, integer) to service_role';
  foreach f in array array['save_property(uuid, text, text)', 'delete_property(uuid)', 'set_loan_property(uuid, uuid)', 'post_property_update(uuid, integer, integer, text, integer, integer)',
                           'correct_property_update(uuid, text)', 'add_property_photo(uuid, text, integer)', 'remove_property_photo(uuid)', 'open_property_photo(uuid)',
                           'deal_update_extras(uuid)', 'reported_update_photos()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
