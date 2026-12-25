-- When an investor's money is free. A private reminder for that investor on the project page: it
-- never decides a match, and no operator or member of staff can read it. The export, closing an
-- account and its rules already cover the whole row.
alter table public.investor_preferences
  add column funds_from date check (funds_from between '2020-01-01' and '2100-01-01');
comment on column public.investor_preferences.funds_from is 'When the investor expects to have money free. Private to them.';
grant insert (funds_from), update (funds_from) on public.investor_preferences to authenticated;
