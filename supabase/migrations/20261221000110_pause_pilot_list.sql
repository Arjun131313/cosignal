-- Paused by the founder on 21 December 2026: nobody can add an email address to
-- the pilot list until the privacy notice is published.
--
-- To open it again: a new migration that grants execute back to anon and
-- authenticated, together with PILOT_LIST_OPEN in src/app/discover/consent.ts.
revoke execute on function public.join_discovery_waitlist(text, text, boolean, text) from anon, authenticated;
