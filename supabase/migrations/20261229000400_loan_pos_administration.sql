begin;
-- Lower-risk administrative workflows; all operations still audited and owner-only.
create function public.lp_update_borrower(p_request uuid,p_borrower uuid,p_name text,p_contact text,p_address text,p_remarks text,p_reason text,p_confirm boolean,p_duplicate_reviewed boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; old_row public.borrowers%rowtype; new_row public.borrowers%rowtype;
begin
 result:=loan_pos_private.start_request(p_request,'update_borrower',jsonb_build_array(p_borrower,p_name,p_contact,p_address,p_remarks,p_reason,p_duplicate_reviewed),p_confirm);
 if result is not null then return result;end if;
 select * into old_row from public.borrowers where id=p_borrower for update;
 if not found or old_row.status<>'active' then raise exception 'Active borrower required';end if;
 if coalesce(length(btrim(p_name)),0) not between 1 and 200 or coalesce(btrim(p_reason),'')='' then raise exception 'Name and change reason required';end if;
 if p_duplicate_reviewed is distinct from true and exists(select 1 from public.borrowers where id<>p_borrower and (lower(btrim(full_name))=lower(btrim(p_name))
 or (coalesce(btrim(p_contact),'')<>'' and btrim(contact_number)=btrim(p_contact)))) then raise exception 'Possible duplicate borrower; review existing records';end if;
 update public.borrowers set full_name=btrim(p_name),contact_number=nullif(btrim(p_contact),''),address=nullif(btrim(p_address),''),remarks=nullif(btrim(p_remarks),''),updated_at=now()
 where id=p_borrower returning * into new_row;
 return loan_pos_private.complete_request(p_request,p_borrower,'borrower_updated','borrower',jsonb_build_object('reason',p_reason,'before',to_jsonb(old_row),'after',to_jsonb(new_row)));
end $$;
create function public.lp_set_borrower_archive(p_request uuid,p_borrower uuid,p_archive boolean,p_reason text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; b public.borrowers%rowtype;
begin
 result:=loan_pos_private.start_request(p_request,'borrower_archive',jsonb_build_array(p_borrower,p_archive,p_reason),p_confirm);
 if result is not null then return result;end if;
 if p_archive is null or coalesce(btrim(p_reason),'')='' then raise exception 'Archive or restore reason required';end if;
 select * into b from public.borrowers where id=p_borrower for update;
 if not found then raise exception 'Borrower not found';end if;
 if p_archive then
  if b.status<>'active' or exists(select 1 from public.loans where borrower_id=p_borrower and status in ('pending','active')) then raise exception 'Archive blocked by active or pending loan';end if;
  update public.borrowers set status='archived',archived_at=now(),archive_reason=p_reason,updated_at=now() where id=p_borrower;
 else
  if b.status<>'archived' then raise exception 'Borrower is not archived';end if;
  update public.borrowers set status='active',archived_at=null,archive_reason=null,updated_at=now() where id=p_borrower;
 end if;
 return loan_pos_private.complete_request(p_request,p_borrower,case when p_archive then 'borrower_archived' else 'borrower_restored' end,'borrower',jsonb_build_object('reason',p_reason,'previous_status',b.status));
end $$;
create function public.lp_cancel_draft(p_request uuid,p_loan uuid,p_reason text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 result:=loan_pos_private.start_request(p_request,'cancel_draft',jsonb_build_array(p_loan,p_reason),p_confirm);
 if result is not null then return result;end if;
 if coalesce(btrim(p_reason),'')='' then raise exception 'Cancellation reason required';end if;
 update public.loans set status='cancelled',closed_at=now() where id=p_loan and status='pending';
 if not found then raise exception 'Only pending drafts may be cancelled';end if;
 return loan_pos_private.complete_request(p_request,p_loan,'draft_cancelled','loan',jsonb_build_object('reason',p_reason));
end $$;
create function public.lp_create_expense_category(p_request uuid,p_name text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 result:=loan_pos_private.start_request(p_request,'expense_category',jsonb_build_array(p_name),p_confirm);
 if result is not null then return result;end if;
 if coalesce(length(btrim(p_name)),0) not between 1 and 100 or p_name ~ '[[:cntrl:]]' then raise exception 'Invalid category';end if;
 insert into public.expense_categories(name) values(btrim(p_name)) returning id into result;
 return loan_pos_private.complete_request(p_request,result,'expense_category_created','expense_category');
end $$;
create function public.lp_save_notification_preferences(p_request uuid,p_enabled boolean,p_due_today boolean,p_upcoming boolean,p_overdue boolean,p_reminders boolean,p_financial boolean,p_reconciliation boolean,p_lead_days int,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; old_value jsonb; next_value jsonb;
begin
 result:=loan_pos_private.start_request(p_request,'notification_preferences',jsonb_build_array(p_enabled,p_due_today,p_upcoming,p_overdue,p_reminders,p_financial,p_reconciliation,p_lead_days),p_confirm);
 if result is not null then return result;end if;
 if p_lead_days is null or p_lead_days not between 0 and 30 or num_nulls(p_enabled,p_due_today,p_upcoming,p_overdue,p_reminders,p_financial,p_reconciliation)>0 then raise exception 'Invalid notification preferences';end if;
 select to_jsonb(n) into old_value from public.notification_preferences n where singleton;
 update public.notification_preferences set enabled=p_enabled,due_today=p_due_today,upcoming=p_upcoming,overdue=p_overdue,reminders=p_reminders,financial=p_financial,reconciliation=p_reconciliation,lead_days=p_lead_days where singleton;
 select to_jsonb(n) into next_value from public.notification_preferences n where singleton;
 result:=gen_random_uuid();
 return loan_pos_private.complete_request(p_request,result,'notification_preferences_updated','notification_preferences',jsonb_build_object('before',old_value,'after',next_value));
end $$;
create function public.lp_create_reminder(p_request uuid,p_borrower uuid,p_loan uuid,p_installment uuid,p_date date,p_method text,p_message text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 result:=loan_pos_private.start_request(p_request,'create_reminder',jsonb_build_array(p_borrower,p_loan,p_installment,p_date,p_method,p_message),p_confirm);
 if result is not null then return result;end if;
 if p_date is null or not isfinite(p_date) or coalesce(btrim(p_method),'')='' or coalesce(btrim(p_message),'')='' then raise exception 'Reminder date, method and message required';end if;
 if not exists(select 1 from public.borrowers where id=p_borrower and status='active') then raise exception 'Active borrower required';end if;
 if p_loan is not null and not exists(select 1 from public.loans where id=p_loan and borrower_id=p_borrower and status='active') then raise exception 'Loan must belong to active borrower';end if;
 if p_installment is not null and not exists(select 1 from public.installments where id=p_installment and loan_id=p_loan) then raise exception 'Installment must belong to selected loan';end if;
 insert into public.reminders(borrower_id,loan_id,installment_id,reminder_date,method,message) values(p_borrower,p_loan,p_installment,p_date,p_method,p_message) returning id into result;
 return loan_pos_private.complete_request(p_request,result,'reminder_created','reminder');
end $$;
create function public.lp_update_reminder(p_request uuid,p_reminder uuid,p_status text,p_note text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; r public.reminders%rowtype;
begin
 result:=loan_pos_private.start_request(p_request,'update_reminder',jsonb_build_array(p_reminder,p_status,p_note),p_confirm);
 if result is not null then return result;end if;
 select * into r from public.reminders where id=p_reminder for update;
 if not found or r.status in ('completed','cancelled') then raise exception 'Reminder is closed or missing';end if;
 if p_status is null or p_status not in ('pending','sent','completed','cancelled') then raise exception 'Invalid reminder status';end if;
 update public.reminders set status=p_status,updated_at=now(),follow_up_notes=case when coalesce(btrim(p_note),'')='' then follow_up_notes else follow_up_notes||jsonb_build_array(jsonb_build_object('note',p_note,'at',now(),'actor',auth.uid())) end where id=p_reminder;
 return loan_pos_private.complete_request(p_request,p_reminder,'manual_reminder_updated','reminder',jsonb_build_object('status',p_status));
end $$;
-- Privileged, internal scheduler entrypoint. Not exposed to clients; scheduling remains opt-in
-- after local tests and owner provisioning. Uses effective due date, not run date.
create function loan_pos_private.run_due_advances_worker() returns integer
language plpgsql set search_path='' as $$
declare owner_id uuid; l record; n int:=0;
begin
 perform pg_advisory_xact_lock(728039130);
 select user_id into owner_id from loan_pos_private.owner_access;
 if not found then return 0;end if;
 for l in select id from public.loans where status='active' and not exists(select 1 from public.early_settlements s where s.loan_id=loans.id and s.status='pending') order by id loop
  n:=n+loan_pos_private.recognize_due(l.id,loan_pos_private.today());
 end loop;
 if n>0 then insert into public.activity_logs(actor_id,action,entity_type,detail) values(owner_id,'scheduled_due_advances_recognized','advance',jsonb_build_object('count',n,'execution','database_scheduler'));end if;
 return n;
end $$;
revoke all on all functions in schema loan_pos_private from public,anon,authenticated;
do $$
declare f record;
begin
 for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
 and p.proname in ('lp_update_borrower','lp_set_borrower_archive','lp_cancel_draft','lp_create_expense_category','lp_save_notification_preferences','lp_create_reminder','lp_update_reminder') loop
  execute format('revoke all on function %s from public,anon,authenticated',f.signature);
  execute format('grant execute on function %s to authenticated',f.signature);
 end loop;
end $$;
commit;
