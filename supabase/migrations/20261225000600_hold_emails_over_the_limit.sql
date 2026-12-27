-- Emails the email service would not take because of us, not because of the address.
--
-- The free plan sends 100 emails a day. Past that, and when our key or our domain
-- is refused, every email fails, and the five tries used to run out in about three
-- hours: the welcome was given up on and the person came off the list. These
-- emails now wait an hour at a time without using up a try. After 35 days, longer
-- than any monthly limit, the ordinary rules apply again.
create function public.hold_email(p_id uuid, p_problem text)
returns void language plpgsql security definer set search_path = ''
as $$
declare e public.email_outbox%rowtype;
begin
  select * into e from public.email_outbox x where x.id = p_id and x.status = 'sending' for update;
  if not found then return; end if;
  if e.created_at < now() - interval '35 days' then
    perform public.finish_email(p_id, false, p_problem);
  else
    update public.email_outbox set status = 'waiting', attempts = greatest(e.attempts - 1, 0), problem = left(p_problem, 200), send_after = now() + interval '1 hour' where id = p_id;
  end if;
end;
$$;
revoke all on function public.hold_email(uuid, text) from public, anon, authenticated;
grant execute on function public.hold_email(uuid, text) to service_role;
