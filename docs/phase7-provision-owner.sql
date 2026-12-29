-- MANUAL ADMINISTRATOR TEMPLATE ONLY. Do not apply to an existing production environment
-- until the migration/test and security review are complete.
-- Create/sign in the intended owner via your chosen Supabase Auth provider;
-- copy the UUID of that exact verified account from Authentication > Users.
-- Replace the zero UUID below with the intended user's UUID.
-- Never place the owner UUID or service-role key into a public registration rule.
begin;
do $$
declare approved_owner uuid:='00000000-0000-0000-0000-000000000000';
begin
 if approved_owner='00000000-0000-0000-0000-000000000000'::uuid then raise exception 'Replace the placeholder with the verified owner UUID';end if;
 if not exists(select 1 from auth.users where id=approved_owner and email_confirmed_at is not null) then raise exception 'Verified auth user not found';end if;
 insert into loan_pos_private.owner_access(user_id) values(approved_owner);
end $$;
commit;
