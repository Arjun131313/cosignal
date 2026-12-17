-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Signing up creates a profile with full_name from the sign-up metadata.
insert into auth.users (id, email, raw_user_meta_data)
values ('11111111-1111-1111-1111-111111111111', 'new@example.test', '{"full_name":"New Person"}'),
       ('22222222-2222-2222-2222-222222222222', 'blank@example.test', null);
select tests.ok((select full_name from public.profiles where id = '11111111-1111-1111-1111-111111111111') = 'New Person', 'profile created with full_name');
select tests.ok((select full_name from public.profiles where id = '22222222-2222-2222-2222-222222222222') = '', 'missing full_name defaults to empty string');
select tests.ok((select phone_verified from public.profiles where id = '11111111-1111-1111-1111-111111111111') = false, 'phone_verified defaults to false');
-- Deleting the auth user removes the profile.
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select tests.ok(not exists (select 1 from public.profiles where id = '11111111-1111-1111-1111-111111111111'), 'profile removed with auth user');
