-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- has_role and is_staff answer for the signed-in user only.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok(public.has_role('operator'), 'olivia has operator');
select tests.ok(not public.has_role('investor'), 'olivia lacks investor');
select tests.ok(not public.is_staff(), 'olivia not staff');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e5';
select tests.ok(public.is_staff(), 'rita is staff');
select tests.ok(not public.has_role('operator'), 'rita has no member role');
reset role;
set local request.jwt.claim.sub = '';
select tests.ok(not public.is_staff() and not public.has_role('investor'), 'no user, no roles');
