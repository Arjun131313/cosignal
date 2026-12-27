-- The email list without a confirmation step (decided by the founder, 27 December 2026).
--
-- Pressing Join puts somebody on the list. Their first email is a welcome with a
-- private link to leave, so an address typed in by somebody else is one press
-- from being deleted. Nobody stays on the list without that email: an address we
-- may not write to today (three a day, ten a month) is not added, and one whose
-- email could not be delivered comes off. The answer is the same every time, so
-- it never says whether an address was already there.

create or replace function public.join_discovery_waitlist(p_email text, p_side text, p_consent boolean, p_consent_version text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  e text := lower(btrim(coalesce(p_email, '')));
  link text;
  code text;
begin
  if not public.pilot_list_open() then
    raise exception 'the email list is not open yet' using errcode = '42501';
  end if;
  if p_consent is distinct from true then
    raise exception 'consent is required' using errcode = '22023';
  end if;
  if p_side is null or p_side not in ('operator', 'lender') then
    raise exception 'choose operator or lender' using errcode = '22023';
  end if;
  -- Starts with a letter or number, so an address can never run as a formula
  -- when staff open the list in a spreadsheet.
  if char_length(e) not between 3 and 254 or e !~ '^[a-z0-9][a-z0-9._%+''-]*@[a-z0-9-]+(\.[a-z0-9-]+)+$' then
    raise exception 'enter a valid email address' using errcode = '22023';
  end if;
  if p_consent_version is null or p_consent_version !~ '^[a-z0-9-]{1,40}$' then
    raise exception 'consent wording version is required' using errcode = '22023';
  end if;
  -- The function is callable with the public key, so cap how fast the list
  -- can grow. Far above any real sign-up rate; stops flooding. Before
  -- anything about this address, so the refusal says nothing about it.
  if (select count(*) from public.discovery_waitlist w where w.consented_at > now() - interval '1 hour') >= 200 then
    raise exception 'too many sign-ups just now, try again later' using errcode = '54000';
  end if;
  -- Two presses at once count as one.
  perform pg_advisory_xact_lock(hashtext('list:' || e));
  -- Already on it from this side: nothing to do.
  if exists (select 1 from public.discovery_waitlist w where w.email = e and w.side = p_side and w.confirmed_at is not null) then return; end if;
  -- On it from the other side already: the link they have works for both, so no second email.
  select w.link_hash into link from public.discovery_waitlist w where w.email = e and w.confirmed_at is not null and w.link_hash is not null limit 1;
  if link is null then
    if not public.may_email_stranger(e) then return; end if;
    code := public.make_link_code();
    link := public.invite_code_hash(code);
    perform public.queue_email('list_welcome', null, e, jsonb_build_object('code', code));
  end if;
  insert into public.discovery_waitlist as w (email, side, consent_version, link_hash, emailed_at, confirmed_at) values (e, p_side, p_consent_version, link, now(), now())
  on conflict (email, side) do update set consent_version = excluded.consent_version, consented_at = now(), link_hash = excluded.link_hash, emailed_at = now(), confirmed_at = now();
end;
$$;

drop function public.confirm_list(text);
drop function public.email_list_link(text);

-- A welcome we gave up on takes its address off the list, because the only copy
-- of the way off is gone.
create function public.list_welcome_failed()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.discovery_waitlist w where w.link_hash = public.invite_code_hash(old.details ->> 'code');
  return null;
end;
$$;
create trigger email_outbox_list_welcome_failed after update on public.email_outbox for each row
  when (old.kind = 'list_welcome' and old.status <> 'failed' and new.status = 'failed') execute function public.list_welcome_failed();

-- Somebody taken off before their welcome went out is not then welcomed.
create function public.list_left()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.email_outbox o where o.kind = 'list_welcome' and o.status = 'waiting' and o.to_email = old.email
    and not exists (select 1 from public.discovery_waitlist w where w.email = old.email);
  return null;
end;
$$;
create trigger discovery_waitlist_left after delete on public.discovery_waitlist for each row execute function public.list_left();

revoke all on function public.list_welcome_failed(), public.list_left() from public, anon, authenticated, service_role;
