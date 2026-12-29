-- LOCAL STUDIO ONLY: http://127.0.0.1:54323
-- First create a fictional, email-confirmed user in Authentication > Users.
-- Copy the exact UUID. Replace ONLY the null on the next declaration with
-- a quoted UUID, e.g. '00000000-0000-4000-8000-000000000000' (example only).
begin;
do $$
declare approved_owner uuid := null;
begin
 if approved_owner is null then raise exception 'Enter the verified local owner UUID'; end if;
 if not exists(select 1 from auth.users where id=approved_owner and email_confirmed_at is not null) then
  raise exception 'Verified local auth user not found';
 end if;
 if exists(select 1 from loan_pos_private.owner_access where user_id<>approved_owner) then
  raise exception 'A different owner is already configured; no change made';
 end if;
 insert into loan_pos_private.owner_access(user_id) values(approved_owner) on conflict do nothing;
end $$;
commit;
select oa.user_id,au.email,au.email_confirmed_at from loan_pos_private.owner_access oa join auth.users au on au.id=oa.user_id;
