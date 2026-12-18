-- =============================================================================
-- Discovery waitlist.
--
-- Finding lenders and operators through the site (discovery) is switched off
-- until a written legal assessment says it can be done lawfully. Until then,
-- people can only ask to be told if it opens.
--
--   * Stores an email address, which side they are on and that they agreed.
--     Nothing about money, projects or loans.
--   * Nobody can read the list through the API: no select policy for members,
--     and anon can only add through join_discovery_waitlist().
--   * Anyone could add someone else's address, so the one email we send when
--     discovery opens must ask them to confirm, and unconfirmed rows are
--     deleted. At most 200 sign-ups an hour are accepted.
--   * Joining twice does nothing and says nothing, so the form cannot be used
--     to find out whether someone is already on the list.
-- =============================================================================

create table public.discovery_waitlist (
  id          bigint generated always as identity primary key,
  email       text not null check (char_length(email) between 3 and 254 and email = lower(btrim(email)) and email like '%_@_%'),
  side        text not null check (side in ('operator', 'lender')),
  consented_at timestamptz not null default now(),
  -- Which wording they agreed to (see src/app/discover/forms.tsx).
  consent_version text not null check (char_length(consent_version) between 1 and 40),
  unique (email, side)
);

comment on table public.discovery_waitlist is
  'People who asked to hear when discovery opens. Email and side only. Read only by staff through the database, never through the API.';

alter table public.discovery_waitlist enable row level security;
revoke all on table public.discovery_waitlist from public, anon, authenticated;

create or replace function public.join_discovery_waitlist(p_email text, p_side text, p_consent boolean, p_consent_version text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  e text := lower(btrim(coalesce(p_email, '')));
begin
  if p_consent is distinct from true then
    raise exception 'consent is required' using errcode = '22023';
  end if;
  if p_side is null or p_side not in ('operator', 'lender') then
    raise exception 'choose operator or lender' using errcode = '22023';
  end if;
  if char_length(e) not between 3 and 254 or e not like '%_@_%' then
    raise exception 'enter a valid email address' using errcode = '22023';
  end if;
  if p_consent_version is null or char_length(p_consent_version) not between 1 and 40 then
    raise exception 'consent wording version is required' using errcode = '22023';
  end if;
  -- The function is callable with the public key, so cap how fast the list
  -- can grow. Far above any real sign-up rate; stops flooding.
  if (select count(*) from public.discovery_waitlist w where w.consented_at > now() - interval '1 hour') >= 200 then
    raise exception 'too many sign-ups just now, try again later' using errcode = '54000';
  end if;
  insert into public.discovery_waitlist (email, side, consent_version) values (e, p_side, p_consent_version)
  on conflict (email, side) do nothing;
end;
$$;

revoke all on function public.join_discovery_waitlist(text, text, boolean, text) from public;
grant execute on function public.join_discovery_waitlist(text, text, boolean, text) to anon, authenticated;
