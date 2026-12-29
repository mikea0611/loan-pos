begin;
-- Phase 8: local integration, no changes to previously tested loan/ledger RPCs.
create function loan_pos_private.phase8_revision() returns text
language sql stable set search_path='' as $$
 select concat(loan_pos_private.today(),':',count(*)) from public.activity_logs
$$;

-- Preserve numeric precision in display payloads; nested receipt snapshots stay unchanged.
create function loan_pos_private.phase8_display_row(p_row jsonb) returns jsonb
language sql immutable set search_path='' as $$
 select coalesce(jsonb_object_agg(key,case when jsonb_typeof(value)='number' then to_jsonb(value#>>'{}') else value end),'{}'::jsonb)
 from jsonb_each(p_row)
$$;

-- Explicitly bounded to a local prototype. Reject rather than silently truncate.
create function public.lp_workspace_snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare output jsonb; n integer; t text; rows jsonb;
begin
 if not public.lp_is_owner() then raise exception 'Owner access required' using errcode='42501';end if;
 output:=jsonb_build_object('today',loan_pos_private.today(),'revision',loan_pos_private.phase8_revision());
 foreach t in array array['borrowers','loans','installments','lp_loan_balances','payments','payment_allocations','advance_allocations','advance_recognitions','payment_receipts','financial_transactions','financial_transaction_items','lp_financial_summary','lp_reconciliation_status','reconciliation_resolutions','lp_source_checks','payment_methods','expense_categories','settings','notification_preferences','reminders','activity_logs','early_settlements'] loop
  execute format('select count(*)::integer,coalesce(jsonb_agg(loan_pos_private.phase8_display_row(to_jsonb(x))),''[]''::jsonb) from (select * from public.%I limit 10001) x',t) into n,rows;
  if n>10000 then raise exception 'Local workspace size exceeded; use a paginated read model';end if;
  output:=output||jsonb_build_object(t,rows);
 end loop;
 return output;
end $$;

-- Never expose the dispatcher to browser roles. No dynamic RPC identifier or SQL
-- fragments from users. Each case calls its existing guarded, typed Phase 7 RPC.
create function loan_pos_private.phase8_execute(p_operation text,p_args jsonb,p_request uuid) returns uuid
language plpgsql set search_path='' as $$
declare result uuid; n integer;
begin
 if jsonb_typeof(p_args) is distinct from 'object' then raise exception 'Command arguments must be an object';end if;
 case p_operation
 when 'register_borrower' then return public.lp_register_borrower(p_request=>p_request,p_confirm=>true,
  p_name=>(p_args->>'name'),
  p_contact=>(p_args->>'contact'),
  p_address=>(p_args->>'address'),
  p_remarks=>(p_args->>'remarks'),
  p_duplicate_reviewed=>(p_args->>'duplicate_reviewed')::boolean);
 when 'update_borrower' then return public.lp_update_borrower(p_request=>p_request,p_confirm=>true,
  p_borrower=>(p_args->>'borrower')::uuid,
  p_name=>(p_args->>'name'),
  p_contact=>(p_args->>'contact'),
  p_address=>(p_args->>'address'),
  p_remarks=>(p_args->>'remarks'),
  p_reason=>(p_args->>'reason'),
  p_duplicate_reviewed=>(p_args->>'duplicate_reviewed')::boolean);
 when 'archive_borrower' then return public.lp_set_borrower_archive(p_request=>p_request,p_confirm=>true,
  p_borrower=>(p_args->>'borrower')::uuid,
  p_archive=>(p_args->>'archive')::boolean,
  p_reason=>(p_args->>'reason'));
 when 'create_loan' then return public.lp_create_loan(p_request=>p_request,p_confirm=>true,
  p_borrower=>(p_args->>'borrower')::uuid,
  p_principal=>(p_args->>'principal')::numeric,
  p_mode=>(p_args->>'mode'),
  p_months=>(p_args->>'months')::integer,
  p_weeks=>(p_args->>'weeks')::integer,
  p_rate=>(p_args->>'rate')::numeric,
  p_custom_interest=>(p_args->>'custom_interest')::numeric,
  p_release=>(p_args->>'release')::date,
  p_first_due=>(p_args->>'first_due')::date,
  p_remarks=>(p_args->>'remarks'));
 when 'release_loan' then return public.lp_release_loan(p_request=>p_request,p_confirm=>true,
  p_loan=>(p_args->>'loan')::uuid,
  p_date=>(p_args->>'date')::date,
  p_reason=>(p_args->>'reason'));
 when 'cancel_loan' then return public.lp_cancel_draft(p_request=>p_request,p_confirm=>true,
  p_loan=>(p_args->>'loan')::uuid,
  p_reason=>(p_args->>'reason'));
 when 'record_payment' then return public.lp_record_payment(p_request=>p_request,p_confirm=>true,
  p_loan=>(p_args->>'loan')::uuid,
  p_date=>(p_args->>'date')::date,
  p_regular=>(p_args->>'regular')::numeric,
  p_advance=>(p_args->>'advance')::numeric,
  p_penalty=>(p_args->>'penalty')::numeric,
  p_method=>(p_args->>'method')::uuid,
  p_manual_method=>(p_args->>'manual_method'),
  p_external_reference=>(p_args->>'external_reference'),
  p_reason=>(p_args->>'reason'),
  p_duplicate_reviewed=>(p_args->>'duplicate_reviewed')::boolean,
  p_confirm_future_advance=>(p_args->>'confirm_future_advance')::boolean);
 when 'assess_penalty' then return public.lp_assess_penalty(p_request=>p_request,p_confirm=>true,
  p_installment=>(p_args->>'installment')::uuid,
  p_amount=>(p_args->>'amount')::numeric,
  p_reason=>(p_args->>'reason'));
 when 'record_finance' then return public.lp_record_financial_transaction(p_request=>p_request,p_confirm=>true,
  p_kind=>(p_args->>'kind'),
  p_date=>(p_args->>'date')::date,
  p_amount=>(p_args->>'amount')::numeric,
  p_description=>(p_args->>'description'),
  p_reason=>(p_args->>'reason'),
  p_category=>(p_args->>'category')::uuid,
  p_recipient=>(p_args->>'recipient'),
  p_salary_period=>(p_args->>'salary_period'),
  p_loss=>(p_args->>'loss')::uuid);
 when 'cash_count' then return public.lp_record_cash_count(p_request=>p_request,p_confirm=>true,
  p_date=>(p_args->>'date')::date,
  p_actual=>(p_args->>'actual')::numeric,
  p_breakdown=>p_args->'breakdown',
  p_related=>(p_args->>'related')::uuid,
  p_reason=>(p_args->>'reason'));
 when 'resolve_count' then return public.lp_resolve_cash_count(p_request=>p_request,p_confirm=>true,
  p_count=>(p_args->>'count')::uuid,
  p_amount=>(p_args->>'amount')::numeric,
  p_reason=>(p_args->>'reason'));
 when 'change_setting' then return public.lp_change_setting(p_request=>p_request,p_confirm=>true,
  p_key=>(p_args->>'key'),
  p_value=>p_args->'value',
  p_reason=>(p_args->>'reason'));
 when 'payment_method' then return public.lp_save_payment_method(p_request=>p_request,p_confirm=>true,
  p_method=>(p_args->>'method')::uuid,
  p_name=>(p_args->>'name'),
  p_active=>(p_args->>'active')::boolean);
 when 'expense_category' then return public.lp_create_expense_category(p_request=>p_request,p_confirm=>true,
  p_name=>(p_args->>'name'));
 when 'notification_preferences' then return public.lp_save_notification_preferences(p_request=>p_request,p_confirm=>true,
  p_enabled=>(p_args->>'enabled')::boolean,
  p_due_today=>(p_args->>'due_today')::boolean,
  p_upcoming=>(p_args->>'upcoming')::boolean,
  p_overdue=>(p_args->>'overdue')::boolean,
  p_reminders=>(p_args->>'reminders')::boolean,
  p_financial=>(p_args->>'financial')::boolean,
  p_reconciliation=>(p_args->>'reconciliation')::boolean,
  p_lead_days=>(p_args->>'lead_days')::integer);
 when 'create_reminder' then return public.lp_create_reminder(p_request=>p_request,p_confirm=>true,
  p_borrower=>(p_args->>'borrower')::uuid,
  p_loan=>(p_args->>'loan')::uuid,
  p_installment=>(p_args->>'installment')::uuid,
  p_date=>(p_args->>'date')::date,
  p_method=>(p_args->>'method'),
  p_message=>(p_args->>'message'));
 when 'update_reminder' then return public.lp_update_reminder(p_request=>p_request,p_confirm=>true,
  p_reminder=>(p_args->>'reminder')::uuid,
  p_status=>(p_args->>'status'),
  p_note=>(p_args->>'note'));
 when 'recognize_advances' then
  result:=loan_pos_private.start_request(p_request,'phase8_recognition','{}'::jsonb,true);
  if result is not null then return result;end if;
  n:=public.lp_recognize_due_advances(true);
  return loan_pos_private.complete_request(p_request,gen_random_uuid(),'phase8_recognition_checked','advance',jsonb_build_object('count',n));
 else raise exception 'Unsupported or gated operation';
 end case;
end $$;

create function loan_pos_private.phase8_effect(p_operation text,p_result uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare result jsonb:='{}';
begin
 case p_operation
 when 'create_loan','release_loan','cancel_loan' then
  select loan_pos_private.phase8_display_row(to_jsonb(l)) into result from public.loans l where id=p_result;
  result:=result||jsonb_build_object('first_installment',(select scheduled_amount::text from public.installments where loan_id=p_result order by sequence_no limit 1),
    'last_installment',(select scheduled_amount::text from public.installments where loan_id=p_result order by sequence_no desc limit 1));
 when 'record_payment' then
  select loan_pos_private.phase8_display_row(to_jsonb(p)) into result from public.payments p where id=p_result;
  result:=result||jsonb_build_object('allocations',coalesce((select jsonb_agg(jsonb_build_object('due_date',i.due_date,'principal',a.principal_amount::text,'interest',a.interest_amount::text,'penalty',a.penalty_amount::text) order by i.due_date,i.sequence_no) from public.payment_allocations a join public.installments i on i.id=a.installment_id where a.payment_id=p_result),'[]'::jsonb),
   'advance_reservations',coalesce((select jsonb_agg(jsonb_build_object('due_date',i.due_date,'amount',a.amount::text) order by i.due_date,i.sequence_no) from public.advance_allocations a join public.installments i on i.id=a.installment_id where a.payment_id=p_result),'[]'::jsonb));
 when 'cash_count' then select loan_pos_private.phase8_display_row(to_jsonb(r)) into result from public.reconciliations r where id=p_result;
 when 'record_finance' then select loan_pos_private.phase8_display_row(to_jsonb(t)) into result from public.financial_transactions t where id=p_result;
 when 'resolve_count' then select loan_pos_private.phase8_display_row(to_jsonb(r)) into result from public.reconciliation_resolutions r where id=p_result;
 when 'recognize_advances' then select detail into result from public.activity_logs where entity_id=p_result and action='phase8_recognition_checked';
 when 'assess_penalty' then select loan_pos_private.phase8_display_row(to_jsonb(i)) into result from public.installments i where id=p_result;
 else result:='{}';
 end case;
 return coalesce(result,'{}');
end $$;

-- Review actually executes the same transaction logic in a subtransaction and
-- intentionally rolls it back. No committed receipt, reference, balance or activity.
-- PostgreSQL identity sequences may advance (ledger_order permits gaps).
create function public.lp_preview_command(p_operation text,p_args jsonb,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare rev text; prior jsonb; after_state jsonb; effect jsonb; result uuid; replayed boolean; token text;
begin
 perform loan_pos_private.authorize(true);
 if p_request is null then raise exception 'Request UUID required';end if;
 rev:=loan_pos_private.phase8_revision();
 token:=md5(jsonb_build_array(p_operation,p_args,p_request,rev)::text);
 select exists(select 1 from loan_pos_private.operation_requests where request_id=p_request) into replayed;
 select loan_pos_private.phase8_display_row(to_jsonb(s)) into prior from public.lp_financial_summary s;
 begin
  result:=loan_pos_private.phase8_execute(p_operation,p_args,p_request);
  set constraints all immediate;
  select loan_pos_private.phase8_display_row(to_jsonb(s)) into after_state from public.lp_financial_summary s;
  effect:=loan_pos_private.phase8_effect(p_operation,result);
  raise exception using errcode='P8001',message='Intentional preview rollback';
 exception when sqlstate 'P8001' then
  if result is null or after_state is null then raise;end if;
 end;
 return jsonb_build_object('token',token,'revision',rev,'before',prior,'after',after_state,'effect',effect,'replayed',replayed);
end $$;

create function public.lp_commit_command(p_operation text,p_args jsonb,p_request uuid,p_token text,p_confirm boolean) returns uuid
language plpgsql security definer set search_path='' as $$
begin
 perform loan_pos_private.authorize(p_confirm);
 if p_request is null then raise exception 'Request UUID required';end if;
 -- A replay is validated by the existing RPC (operation, actor, exact original payload).
 if not exists(select 1 from loan_pos_private.operation_requests where request_id=p_request) then
  if p_token is distinct from md5(jsonb_build_array(p_operation,p_args,p_request,loan_pos_private.phase8_revision())::text) then
   raise exception 'Review expired or inputs changed; review again';
  end if;
 end if;
 return loan_pos_private.phase8_execute(p_operation,p_args,p_request);
end $$;
revoke all on all functions in schema loan_pos_private from public,anon,authenticated;
revoke all on function public.lp_workspace_snapshot(),public.lp_preview_command(text,jsonb,uuid),public.lp_commit_command(text,jsonb,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.lp_workspace_snapshot(),public.lp_preview_command(text,jsonb,uuid),public.lp_commit_command(text,jsonb,uuid,text,boolean) to authenticated;
commit;
