-- =============================================================================
-- An investor's own lending, in one view.
--
-- Two private notes that only the investor can read, so the view works even if
-- the operator never joins:
--   lender_loan_names   who they lent to, for a loan the operator has not joined
--   lender_receipts     payments they received, for a yearly summary
-- Neither is evidence: no operator, other member or staff member sees them,
-- nothing on a loan record or track record counts them, and the investor can
-- change or delete them. Payments happen elsewhere. We never hold or move money.
-- =============================================================================

create table public.lender_loan_names (
  deal_id       uuid primary key references public.deals (id) on delete cascade,
  lender_id     uuid not null references public.profiles (id) on delete cascade,
  operator_name text not null check (char_length(operator_name) between 2 and 120)
);
create index lender_loan_names_lender_idx on public.lender_loan_names (lender_id);

create table public.lender_receipts (
  id             uuid primary key default gen_random_uuid(),
  deal_id        uuid not null references public.deals (id) on delete cascade,
  lender_id      uuid not null references public.profiles (id) on delete cascade,
  received_on    date not null,
  capital_pence  bigint not null default 0 check (capital_pence between 0 and 10000000000),
  interest_pence bigint not null default 0 check (interest_pence between 0 and 10000000000),
  created_at     timestamptz not null default now(),
  constraint something_received check (capital_pence + interest_pence > 0)
);
create index lender_receipts_lender_idx on public.lender_receipts (lender_id, received_on);
create index lender_receipts_deal_idx on public.lender_receipts (deal_id);
comment on table public.lender_receipts is 'Private to the investor: what they say they received, for their own yearly summary. Not evidence and not shown to anyone else.';

-- The investor's own loan, joined by the operator or not, or an error.
create or replace function public.my_lent_loan(p_deal_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.deals d where d.id = p_deal_id and d.investor_id = auth.uid() and d.status in ('invited', 'active')) then
    raise exception 'not a loan you made' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.name_my_operator(p_deal_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare words text := btrim(coalesce(p_name, ''));
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  perform public.my_lent_loan(p_deal_id);
  if words = '' then
    delete from public.lender_loan_names n where n.deal_id = p_deal_id and n.lender_id = auth.uid();
    return;
  end if;
  if char_length(words) not between 2 and 120 then raise exception 'enter a name of 2 to 120 characters' using errcode = '22023'; end if;
  insert into public.lender_loan_names (deal_id, lender_id, operator_name) values (p_deal_id, auth.uid(), words)
  on conflict (deal_id) do update set operator_name = excluded.operator_name;
  perform public.write_audit('lending.operator_named', 'deal:' || p_deal_id, null);
end;
$$;

create or replace function public.add_lender_receipt(p_deal_id uuid, p_received_on date, p_capital_pence bigint, p_interest_pence bigint)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare new_id uuid;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  perform public.my_lent_loan(p_deal_id);
  if p_received_on is null or p_received_on > current_date or p_received_on < date '2000-01-01' then
    raise exception 'enter the date you received it, today or earlier' using errcode = '22023';
  end if;
  if p_capital_pence is null or p_interest_pence is null or p_capital_pence not between 0 and 10000000000 or p_interest_pence not between 0 and 10000000000 or p_capital_pence + p_interest_pence = 0 then
    raise exception 'enter what you received, as capital, interest or both' using errcode = '22023';
  end if;
  if (select count(*) from public.lender_receipts r where r.deal_id = p_deal_id) >= 200 then raise exception 'you can note up to 200 payments on one loan' using errcode = '54000'; end if;
  insert into public.lender_receipts (deal_id, lender_id, received_on, capital_pence, interest_pence)
  values (p_deal_id, auth.uid(), p_received_on, p_capital_pence, p_interest_pence) returning id into new_id;
  perform public.write_audit('lending.receipt_added', 'deal:' || p_deal_id, null);
  return new_id;
end;
$$;

create or replace function public.remove_lender_receipt(p_receipt_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare loan uuid;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  delete from public.lender_receipts r where r.id = p_receipt_id and r.lender_id = auth.uid() returning r.deal_id into loan;
  if loan is null then raise exception 'payment not found' using errcode = 'P0002'; end if;
  perform public.write_audit('lending.receipt_removed', 'deal:' || loan, null);
end;
$$;

-- The typed name is only for a loan the operator has not joined.
create or replace function public.forget_typed_operator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.lender_loan_names n where n.deal_id = new.id;
  return null;
end;
$$;
create trigger deals_forget_typed_operator after update of status on public.deals
  for each row when (new.status <> 'invited') execute function public.forget_typed_operator();

create or replace function public.lending_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.lender_receipts where lender_id = new.user_id;
  delete from public.lender_loan_names where lender_id = new.user_id;
  return new;
end;
$$;
create trigger closed_accounts_lending after insert on public.closed_accounts for each row execute function public.lending_on_close();

do $$
declare def text := pg_get_functiondef('public.export_my_data()'::regprocedure);
begin
  if strpos(def, E'    ''invitation'', (select') = 0 then raise exception 'export_my_data(): place to add lending not found'; end if;
  execute replace(def, E'    ''invitation'', (select', E'    ''payments_received'', (select coalesce(jsonb_agg(jsonb_build_object(''loan'', d.title, ''received_on'', r.received_on, ''capital_pounds'', r.capital_pence / 100.0, ''interest_pounds'', r.interest_pence / 100.0) order by r.received_on, r.created_at), ''[]'')
        from public.lender_receipts r join public.deals d on d.id = r.deal_id where r.lender_id = me),
    ''who_you_lent_to'', (select coalesce(jsonb_agg(jsonb_build_object(''loan'', d.title, ''your_note_of_the_operator'', n.operator_name) order by d.created_at), ''[]'')
        from public.lender_loan_names n join public.deals d on d.id = n.deal_id where n.lender_id = me),
    ''invitation'', (select');
end;
$$;

alter table public.lender_loan_names enable row level security;
alter table public.lender_receipts   enable row level security;
create policy lender_loan_names_own on public.lender_loan_names
  for select to authenticated using (lender_id = (select auth.uid()) and (select public.strong_session()));
create policy lender_receipts_own on public.lender_receipts
  for select to authenticated using (lender_id = (select auth.uid()) and (select public.strong_session()));
revoke all on table public.lender_loan_names, public.lender_receipts from public, anon, authenticated, service_role;
grant select on public.lender_loan_names, public.lender_receipts to authenticated;

do $$
declare f text;
begin
  foreach f in array array['my_lent_loan(uuid)', 'lending_on_close()', 'forget_typed_operator()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
  end loop;
  foreach f in array array['name_my_operator(uuid, text)', 'add_lender_receipt(uuid, date, bigint, bigint)', 'remove_lender_receipt(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
