-- =============================================================================
-- Stage 2 follow-up: milestone_status() and milestone_party_position() take a
-- milestone id and do not check who is asking. Only the SECURITY DEFINER
-- functions (which run as their owner) need them; members read statuses
-- through deal_milestone_states(), which checks the caller is a party or staff.
-- =============================================================================
revoke execute on function public.milestone_status(uuid) from authenticated;
revoke execute on function public.milestone_party_position(uuid, text) from authenticated;
