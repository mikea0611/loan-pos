begin;
-- The owner-only write interface is deliberately narrow. Single business-wide transaction lock
-- serializes money changes (including reference generation and retries). No client table writes.
create function loan_pos_private.today() returns date language sql stable set search_path='' as $$
 select (now() at time zone 'Asia/Manila')::date
$$;
create function loan_pos_private.money(v numeric, positive boolean default false) returns numeric
language plpgsql immutable set search_path='' as $$
begin
 if v is null or v::text in ('NaN','Infinity','-Infinity') or v<0 or v>999999999999.99 or v<>round(v,2)
   or (positive and v=0) then raise exception 'Invalid centavo amount'; end if;
 return v;
end $$;
create function loan_pos_private.validate_date(d date, reason text) returns void language plpgsql stable set search_path='' as $$
begin
 if d is null or not isfinite(d) or d>loan_pos_private.today() then raise exception 'Invalid or future received date'; end if;
 if d<loan_pos_private.today() and coalesce(btrim(reason),'')='' then raise exception 'Historical date requires reason'; end if;
end $$;
create function loan_pos_private.authorize(p_confirm boolean) returns void language plpgsql set search_path='' as $$
begin
 if not public.lp_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if p_confirm is distinct from true then raise exception 'Explicit confirmation required'; end if;
 perform pg_advisory_xact_lock(728039130);
end $$;
create function loan_pos_private.start_request(p_request uuid,p_operation text,p_payload jsonb,p_confirm boolean) returns uuid
language plpgsql set search_path='' as $$
declare existing loan_pos_private.operation_requests%rowtype;
begin
 perform loan_pos_private.authorize(p_confirm);
 if p_request is null then raise exception 'Request UUID required'; end if;
 select * into existing from loan_pos_private.operation_requests where request_id=p_request;
 if found then
  if existing.operation<>p_operation or existing.payload<>p_payload or existing.actor_id<>auth.uid() then raise exception 'Request UUID already used with different inputs'; end if;
  if existing.result_id is null then raise exception 'Incomplete request'; end if;
  return existing.result_id;
 end if;
 insert into loan_pos_private.operation_requests(request_id,operation,payload,actor_id) values(p_request,p_operation,p_payload,auth.uid());
 return null;
end $$;
create function loan_pos_private.complete_request(p_request uuid,p_result uuid,p_operation text,p_entity text,p_detail jsonb default '{}') returns uuid
language plpgsql set search_path='' as $$
begin
 update loan_pos_private.operation_requests set result_id=p_result where request_id=p_request and result_id is null;
 if not found then raise exception 'Missing open request'; end if;
 insert into public.activity_logs(actor_id,action,entity_type,entity_id,detail) values(auth.uid(),p_operation,p_entity,p_result,p_detail);
 return p_result;
end $$;
create function loan_pos_private.component_sign(c text) returns integer language sql immutable set search_path='' as $$
 select case when c in ('initialCapital','additionalCapital','principalRecovered','interestRecognized','penaltyReceived','advanceReceived','missingRecovered','verifiedCashAdjustment') then 1
 when c in ('capitalWithdrawn','principalDisbursed','advanceRecognized','expense','salary','missingLoss','profitWithdrawn') then -1
 when c in ('principalWaived','interestWaived') then 0 else null end
$$;
create function loan_pos_private.component_total(c text, cutoff date default null) returns numeric language sql stable set search_path='' as $$
 select coalesce(sum(i.amount),0) from public.financial_transaction_items i join public.financial_transactions t on t.id=i.transaction_id
 where i.component=c and (cutoff is null or t.effective_date<=cutoff)
$$;
create function loan_pos_private.cash_at(cutoff date default null) returns numeric language sql stable set search_path='' as $$
 select coalesce(sum(cash_delta),0) from public.financial_transactions where cutoff is null or effective_date<=cutoff
$$;
-- Checks the full historical cash path for a proposed outflow rather than only today's balance.
create function loan_pos_private.ensure_cash(p_date date,p_amount numeric) returns void
language plpgsql stable set search_path='' as $$
begin
 if loan_pos_private.cash_at(p_date)<p_amount or exists(
   select 1 from (select distinct effective_date from public.financial_transactions where effective_date>=p_date) d
   where loan_pos_private.cash_at(d.effective_date)<p_amount
 ) then raise exception 'Insufficient available cash'; end if;
end $$;
create function loan_pos_private.post_ledger(
 p_kind text,p_date date,p_source text,p_source_id uuid,p_description text,p_reason text,p_items jsonb,
 p_category uuid default null,p_recipient text default null,p_salary_period text default null,p_loss uuid default null
) returns uuid language plpgsql set search_path='' as $$
declare result uuid; row_item record; cash numeric:=0; cnt integer:=0;
begin
 for row_item in select key,value from jsonb_each_text(p_items) loop
   if loan_pos_private.component_sign(row_item.key) is null then raise exception 'Unknown financial component'; end if;
   perform loan_pos_private.money(row_item.value::numeric,true);
   cash:=cash+row_item.value::numeric*loan_pos_private.component_sign(row_item.key);
   cnt:=cnt+1;
 end loop;
 if cnt=0 then raise exception 'Ledger components required'; end if;
 insert into public.financial_transactions(kind,effective_date,cash_delta,source_type,source_id,description,reason,expense_category_id,recipient_name,salary_period,related_loss_id)
 values(p_kind,p_date,cash,p_source,p_source_id,p_description,p_reason,p_category,p_recipient,p_salary_period,p_loss) returning id into result;
 insert into public.financial_transaction_items(transaction_id,component,amount)
 select result,key,value::numeric from jsonb_each_text(p_items);
 return result;
end $$;
-- Deferred ledger integrity assertion: no orphan/incorrect aggregate even with privileged SQL writes.
create function loan_pos_private.check_ledger() returns trigger language plpgsql security definer set search_path='' as $$
declare target uuid; expected numeric; actual numeric; n bigint;
begin
 if tg_table_name='financial_transactions' then
  target:=new.id;
 else
  if tg_op='DELETE' then target:=old.transaction_id; else target:=new.transaction_id; end if;
 end if;
 select cash_delta into actual from public.financial_transactions where id=target;
 if not found then return null; end if;
 select count(*),coalesce(sum(amount*loan_pos_private.component_sign(component)),0) into n,expected
 from public.financial_transaction_items where transaction_id=target;
 if n=0 or expected<>actual then raise exception 'Financial ledger components do not match cash movement'; end if;
 if tg_table_name='financial_transaction_items' then
  if tg_op='UPDATE' then
   if old.transaction_id<>new.transaction_id then
    select cash_delta into actual from public.financial_transactions where id=old.transaction_id;
    if found then
     select count(*),coalesce(sum(amount*loan_pos_private.component_sign(component)),0) into n,expected
     from public.financial_transaction_items where transaction_id=old.transaction_id;
     if n=0 or expected<>actual then raise exception 'Previous transaction component mismatch'; end if;
    end if;
   end if;
  end if;
 end if;
 return null;
end $$;
create constraint trigger lp_ledger_check after insert or update on public.financial_transactions
 deferrable initially deferred for each row execute function loan_pos_private.check_ledger();
create constraint trigger lp_item_check after insert or update or delete on public.financial_transaction_items
 deferrable initially deferred for each row execute function loan_pos_private.check_ledger();

create function public.lp_register_borrower(p_request uuid,p_name text,p_contact text,p_address text,p_remarks text,p_confirm boolean,p_duplicate_reviewed boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 result:=loan_pos_private.start_request(p_request,'register_borrower',jsonb_build_array(p_name,p_contact,p_address,p_remarks,p_duplicate_reviewed),p_confirm);
 if result is not null then return result; end if;
 if coalesce(length(btrim(p_name)),0) not between 1 and 200 then raise exception 'Borrower name required'; end if;
 if p_duplicate_reviewed is distinct from true and exists(select 1 from public.borrowers where lower(btrim(full_name))=lower(btrim(p_name))
 or (coalesce(btrim(p_contact),'')<>'' and btrim(contact_number)=btrim(p_contact))) then raise exception 'Possible duplicate borrower; review existing records'; end if;
 insert into public.borrowers(full_name,contact_number,address,remarks) values(btrim(p_name),nullif(btrim(p_contact),''),nullif(btrim(p_address),''),nullif(btrim(p_remarks),'')) returning id into result;
 return loan_pos_private.complete_request(p_request,result,'registered','borrower',jsonb_build_object('duplicate_reviewed',p_duplicate_reviewed));
end $$;
create function public.lp_create_loan(p_request uuid,p_borrower uuid,p_principal numeric,p_mode text,p_months integer,p_weeks integer,
 p_rate numeric,p_custom_interest numeric,p_release date,p_first_due date,p_remarks text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; interest numeric; n int; weekly numeric; last_payment numeric; int_regular numeric; int_last numeric; idx int; scheduled numeric; part_interest numeric;
begin
 result:=loan_pos_private.start_request(p_request,'create_loan',jsonb_build_array(p_borrower,p_principal,p_mode,p_months,p_weeks,p_rate,p_custom_interest,p_release,p_first_due,p_remarks),p_confirm);
 if result is not null then return result; end if;
 if not exists(select 1 from public.borrowers where id=p_borrower and status='active') then raise exception 'Active borrower required'; end if;
 perform loan_pos_private.money(p_principal,true);
 if p_release is null or p_first_due is null or not isfinite(p_release) or not isfinite(p_first_due) or p_first_due<=p_release then raise exception 'First due date must follow proposed release'; end if;
 if p_mode='monthly' then
  if p_months is null or p_months not between 1 and 1300 or p_rate is null or p_rate::text in ('NaN','Infinity','-Infinity') or p_rate<0 or p_rate>999999.9999 or round(p_rate,4)<>p_rate then raise exception 'Invalid monthly terms'; end if;
  n:=p_months*4; interest:=round(p_principal*p_rate*p_months/100,2);
 elsif p_mode='custom-weekly' then
  if p_weeks is null or p_weeks not between 1 and 5200 then raise exception 'Invalid weekly terms'; end if;
  n:=p_weeks;interest:=loan_pos_private.money(p_custom_interest);
 else raise exception 'Unknown loan term'; end if;
 perform loan_pos_private.money(p_principal+interest,true);
 weekly:=ceil((p_principal+interest)/n);
 last_payment:=p_principal+interest-weekly*(n-1);
 int_regular:=trunc(interest/n,2);int_last:=interest-int_regular*(n-1);
 if last_payment<=0 or int_regular>weekly or int_last>last_payment then raise exception 'Rounding exceeds final installment'; end if;
 insert into public.loans(borrower_id,principal,agreed_interest,term_mode,term_months,installment_count,monthly_interest_rate,proposed_release_date,first_due_date,maturity_date,remarks)
 values(p_borrower,p_principal,interest,p_mode,case when p_mode='monthly' then p_months end,n,case when p_mode='monthly' then p_rate end,p_release,p_first_due,p_first_due+(n-1)*7,p_remarks) returning id into result;
 for idx in 1..n loop
  scheduled:=case when idx=n then last_payment else weekly end;
  part_interest:=case when idx=n then int_last else int_regular end;
  insert into public.installments(loan_id,sequence_no,due_date,principal_due,interest_due)
  values(result,idx,p_first_due+(idx-1)*7,scheduled-part_interest,part_interest);
 end loop;
 return loan_pos_private.complete_request(p_request,result,'loan_draft_created','loan');
end $$;
create function public.lp_release_loan(p_request uuid,p_loan uuid,p_date date,p_reason text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; l public.loans%rowtype;
begin
 result:=loan_pos_private.start_request(p_request,'release_loan',jsonb_build_array(p_loan,p_date,p_reason),p_confirm);
 if result is not null then return result; end if;
 perform loan_pos_private.validate_date(p_date,p_reason);
 select * into l from public.loans where id=p_loan for update;
 if not found or l.status<>'pending' then raise exception 'Only pending loans can be released'; end if;
 if p_date<>l.proposed_release_date then raise exception 'Release date differs from approved draft; review a replacement draft'; end if;
 if not exists(select 1 from public.borrowers where id=l.borrower_id and status='active') then raise exception 'Active borrower required'; end if;
 perform loan_pos_private.ensure_cash(p_date,l.principal);
 perform loan_pos_private.post_ledger('loan_disbursement',p_date,'loan',p_loan,'Principal released',p_reason,jsonb_build_object('principalDisbursed',l.principal));
 update public.loans set status='active',release_date=p_date where id=p_loan;
 return loan_pos_private.complete_request(p_request,p_loan,'loan_released','loan');
end $$;

create function loan_pos_private.pending_advance(p_installment uuid) returns numeric language sql stable set search_path='' as $$
 select coalesce(sum(a.amount-coalesce((select sum(r.recognized_amount) from public.advance_recognitions r where r.advance_allocation_id=a.id),0)),0)
 from public.advance_allocations a where a.installment_id=p_installment
$$;
create function loan_pos_private.maybe_complete(p_loan uuid) returns void language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.installments where loan_id=p_loan and (remaining_amount>0 or penalty_assessed>penalty_paid))
 and not exists(select 1 from public.installments where loan_id=p_loan and loan_pos_private.pending_advance(id)>0) then
  update public.loans set status='completed',closed_at=now() where id=p_loan and status='active';
 end if;
end $$;
create function loan_pos_private.recognize_due(p_loan uuid,p_through date) returns integer
language plpgsql set search_path='' as $$
declare a record; inst public.installments%rowtype; amount_left numeric; interest_part numeric; principal_part numeric; rec uuid; items jsonb; n int:=0;
begin
 for a in
  select aa.*,i.due_date,p.payment_date from public.advance_allocations aa
   join public.installments i on i.id=aa.installment_id join public.payments p on p.id=aa.payment_id
   where aa.loan_id=p_loan and i.due_date<=p_through and p.payment_date<=p_through and p.status='recorded'
   order by i.due_date,i.sequence_no,p.payment_date,aa.allocated_at,aa.id
 loop
  select a.amount-coalesce(sum(recognized_amount),0) into amount_left from public.advance_recognitions where advance_allocation_id=a.id;
  if amount_left<=0 then continue; end if;
  select * into inst from public.installments where id=a.installment_id for update;
  if amount_left>inst.remaining_amount then raise exception 'Reserved advance exceeds installment balance'; end if;
  interest_part:=least(amount_left,inst.interest_due-inst.interest_paid-inst.interest_waived);
  principal_part:=amount_left-interest_part;
  update public.installments set interest_paid=interest_paid+interest_part,principal_paid=principal_paid+principal_part where id=inst.id;
  insert into public.advance_recognitions(advance_allocation_id,loan_id,installment_id,effective_date,principal_amount,interest_amount)
  values(a.id,p_loan,inst.id,greatest(a.due_date,a.payment_date),principal_part,interest_part) returning id into rec;
  items:=jsonb_build_object('advanceRecognized',amount_left);
  if principal_part>0 then items:=items||jsonb_build_object('principalRecovered',principal_part);end if;
  if interest_part>0 then items:=items||jsonb_build_object('interestRecognized',interest_part);end if;
  perform loan_pos_private.post_ledger('advance_recognition',greatest(a.due_date,a.payment_date),'advance',rec,'Due advance recognized',null,items);
  n:=n+1;
 end loop;
 perform loan_pos_private.maybe_complete(p_loan);
 return n;
end $$;
create function public.lp_recognize_due_advances(p_confirm boolean) returns integer
language plpgsql security definer set search_path='' as $$
declare l record; n int:=0;
begin
 perform loan_pos_private.authorize(p_confirm);
 for l in select id from public.loans where status='active' and not exists(select 1 from public.early_settlements s where s.loan_id=loans.id and s.status='pending') order by id loop
  n:=n+loan_pos_private.recognize_due(l.id,loan_pos_private.today());
 end loop;
 if n>0 then insert into public.activity_logs(actor_id,action,entity_type,detail) values(auth.uid(),'due_advances_recognized','advance',jsonb_build_object('count',n)); end if;
 return n;
end $$;
-- Penalty amount is a separately assessed obligation, never an automatic percentage.
create function public.lp_assess_penalty(p_request uuid,p_installment uuid,p_amount numeric,p_reason text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; i public.installments%rowtype;
begin
 result:=loan_pos_private.start_request(p_request,'assess_penalty',jsonb_build_array(p_installment,p_amount,p_reason),p_confirm);
 if result is not null then return result; end if;
 perform loan_pos_private.money(p_amount,true);
 if coalesce(btrim(p_reason),'')='' then raise exception 'Penalty reason required'; end if;
 select * into i from public.installments where id=p_installment;
 if not found or i.due_date>=loan_pos_private.today() or i.remaining_amount=0 or not exists(select 1 from public.loans where id=i.loan_id and status='active') then raise exception 'Penalty requires unpaid overdue installment'; end if;
 if exists(select 1 from public.early_settlements where loan_id=i.loan_id and status='pending') then raise exception 'Review pending settlement first'; end if;
 update public.installments set penalty_assessed=penalty_assessed+p_amount where id=i.id;
 return loan_pos_private.complete_request(p_request,p_installment,'penalty_assessed','installment',jsonb_build_object('amount',p_amount,'reason',p_reason));
end $$;
create function public.lp_record_payment(
 p_request uuid,p_loan uuid,p_date date,p_regular numeric,p_advance numeric,p_penalty numeric,p_method uuid,p_manual_method text,
 p_external_reference text,p_reason text,p_confirm boolean,p_duplicate_reviewed boolean default false,p_confirm_future_advance boolean default false
) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; l public.loans%rowtype; i public.installments%rowtype; method text; regular_left numeric; advance_left numeric; penalty_left numeric;
  amount_paid numeric; part_interest numeric; part_principal numeric; part_penalty numeric; total_principal numeric:=0; total_interest numeric:=0;
  reserved numeric; due_total numeric; future_total numeric; penalties numeric; items jsonb:='{}'; pay public.payments%rowtype; borrower_name text;
  actual_regular numeric; actual_advance numeric; latest_date date;
begin
 result:=loan_pos_private.start_request(p_request,'record_payment',jsonb_build_array(p_loan,p_date,p_regular,p_advance,p_penalty,p_method,p_manual_method,p_external_reference,p_reason,p_duplicate_reviewed,p_confirm_future_advance),p_confirm);
 if result is not null then return result; end if;
 perform loan_pos_private.money(p_regular);perform loan_pos_private.money(p_advance);perform loan_pos_private.money(p_penalty);
 perform loan_pos_private.money(p_regular+p_advance+p_penalty,true);
 perform loan_pos_private.validate_date(p_date,p_reason);
 if p_penalty>0 and p_date<loan_pos_private.today() then raise exception 'Historical penalty payment requires assessment chronology review';end if;
 select * into l from public.loans where id=p_loan for update;
 if not found or l.status<>'active' or p_date<l.release_date then raise exception 'Active released loan required'; end if;
 if exists(select 1 from public.early_settlements where loan_id=p_loan and status='pending') then raise exception 'Review pending settlement first'; end if;
 select max(payment_date) into latest_date from public.payments where loan_id=p_loan;
 if p_date<latest_date or exists(select 1 from public.advance_recognitions where loan_id=p_loan and effective_date>p_date) then raise exception 'Historical payment conflicts with later records; controlled review required'; end if;
 if p_method is not null then
  select name into method from public.payment_methods where id=p_method and active;
  if method is null then raise exception 'Payment method unavailable'; end if;
 else
  method:=nullif(btrim(p_manual_method),'');
  if method is null or length(method)>60 or method ~ '[[:cntrl:]]' or not exists(select 1 from public.settings where key='allow_manual_method' and value='true'::jsonb) then raise exception 'Manual payment method unavailable'; end if;
  if exists(select 1 from public.payment_methods where lower(btrim(name))=lower(method) and not active) then raise exception 'Payment method disabled'; end if;
 end if;
 if p_duplicate_reviewed is distinct from true and exists(select 1 from public.payments where loan_id=p_loan and status='recorded' and payment_date=p_date and total_received=p_regular+p_advance+p_penalty and lower(method_label)=lower(method)) then raise exception 'Similar payment found; review before confirmation'; end if;
 perform loan_pos_private.recognize_due(p_loan,p_date);
 if not exists(select 1 from public.loans where id=p_loan and status='active') then raise exception 'Due advance recognition already completed the loan';end if;
 select coalesce(sum(remaining_amount) filter(where due_date<=p_date),0),
  coalesce(sum(remaining_amount-loan_pos_private.pending_advance(id)) filter(where due_date>p_date),0),
  coalesce(sum(penalty_assessed-penalty_paid) filter(where due_date<p_date),0)
 into due_total,future_total,penalties from public.installments where loan_id=p_loan;
 actual_regular:=least(p_regular,due_total); actual_advance:=p_advance+(p_regular-actual_regular);
 if p_regular>actual_regular and p_confirm_future_advance is distinct from true then raise exception 'Confirm overflow as advance'; end if;
 if actual_advance>future_total or p_penalty>penalties then raise exception 'Payment exceeds outstanding obligations'; end if;
 if actual_regular+actual_advance+p_penalty=0 then raise exception 'No payable components'; end if;
 insert into public.payments(loan_id,payment_date,regular_amount,advance_amount,penalty_amount,payment_method_id,method_label,external_reference,reason)
 values(p_loan,p_date,actual_regular,actual_advance,p_penalty,p_method,method,nullif(btrim(p_external_reference),''),p_reason) returning * into pay;
 result:=pay.id;regular_left:=actual_regular;advance_left:=actual_advance;penalty_left:=p_penalty;
 for i in select * from public.installments where loan_id=p_loan and due_date<=p_date order by due_date,sequence_no for update loop
  amount_paid:=least(regular_left,i.remaining_amount);
  part_interest:=least(amount_paid,i.interest_due-i.interest_paid-i.interest_waived);
  part_principal:=amount_paid-part_interest;
  part_penalty:=case when i.due_date<p_date then least(penalty_left,i.penalty_assessed-i.penalty_paid) else 0 end;
  if amount_paid+part_penalty>0 then
   insert into public.payment_allocations(payment_id,loan_id,installment_id,principal_amount,interest_amount,penalty_amount)
   values(result,p_loan,i.id,part_principal,part_interest,part_penalty);
   update public.installments set principal_paid=principal_paid+part_principal,interest_paid=interest_paid+part_interest,penalty_paid=penalty_paid+part_penalty where id=i.id;
   regular_left:=regular_left-amount_paid;penalty_left:=penalty_left-part_penalty;
   total_principal:=total_principal+part_principal;total_interest:=total_interest+part_interest;
  end if;
 end loop;
 for i in select * from public.installments where loan_id=p_loan and due_date>p_date order by due_date,sequence_no for update loop
  reserved:=loan_pos_private.pending_advance(i.id); amount_paid:=least(advance_left,i.remaining_amount-reserved);
  if amount_paid>0 then insert into public.advance_allocations(payment_id,loan_id,installment_id,amount) values(result,p_loan,i.id,amount_paid);advance_left:=advance_left-amount_paid;end if;
  exit when advance_left=0;
 end loop;
 if regular_left<>0 or advance_left<>0 or penalty_left<>0 then raise exception 'Allocation did not reconcile'; end if;
 if total_principal>0 then items:=items||jsonb_build_object('principalRecovered',total_principal);end if;
 if total_interest>0 then items:=items||jsonb_build_object('interestRecognized',total_interest);end if;
 if actual_advance>0 then items:=items||jsonb_build_object('advanceReceived',actual_advance);end if;
 if p_penalty>0 then items:=items||jsonb_build_object('penaltyReceived',p_penalty);end if;
 perform loan_pos_private.post_ledger('payment_received',p_date,'payment',result,'Payment received',p_reason,items);
 select full_name into borrower_name from public.borrowers where id=l.borrower_id;
 insert into public.payment_receipts(payment_id,issuance_snapshot) values(result,jsonb_build_object('payment_reference',pay.reference,'loan_reference',l.reference,'borrower_name',borrower_name,'payment_date',p_date,'method',method,'regular',actual_regular,'advance',actual_advance,'penalty',p_penalty,'total',pay.total_received));
 perform loan_pos_private.maybe_complete(p_loan);
 return loan_pos_private.complete_request(p_request,result,'payment_recorded','payment');
end $$;

create function public.lp_record_financial_transaction(
 p_request uuid,p_kind text,p_date date,p_amount numeric,p_description text,p_reason text,p_confirm boolean,
 p_category uuid default null,p_recipient text default null,p_salary_period text default null,p_loss uuid default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; component text; net_capital numeric; profit numeric; recovered numeric; original public.financial_transactions%rowtype; cutoff date;
begin
 result:=loan_pos_private.start_request(p_request,'financial_transaction',jsonb_build_array(p_kind,p_date,p_amount,p_description,p_reason,p_category,p_recipient,p_salary_period,p_loss),p_confirm);
 if result is not null then return result; end if;
 perform loan_pos_private.validate_date(p_date,p_reason);perform loan_pos_private.money(p_amount,true);
 if coalesce(btrim(p_description),'')='' then raise exception 'Financial description required'; end if;
 case p_kind
 when 'initial_capital' then
  if exists(select 1 from public.financial_transactions where kind in ('initial_capital','additional_capital')) then raise exception 'Initial capital already recorded'; end if;
  component:='initialCapital';
 when 'additional_capital' then
  if not exists(select 1 from public.financial_transactions where kind='initial_capital' and effective_date<=p_date) then raise exception 'Record initial capital first';end if;
  component:='additionalCapital';
 when 'capital_withdrawal' then
  component:='capitalWithdrawn';
  for cutoff in select p_date union select effective_date from public.financial_transactions where effective_date>=p_date loop
   net_capital:=loan_pos_private.component_total('initialCapital',cutoff)+loan_pos_private.component_total('additionalCapital',cutoff)-loan_pos_private.component_total('capitalWithdrawn',cutoff);
   if p_amount>net_capital then raise exception 'Withdrawal exceeds net contributed capital';end if;
  end loop;
 when 'profit_withdrawal' then
  component:='profitWithdrawn';
  for cutoff in select p_date union select effective_date from public.financial_transactions where effective_date>=p_date loop
   profit:=loan_pos_private.component_total('interestRecognized',cutoff)+loan_pos_private.component_total('penaltyReceived',cutoff)-loan_pos_private.component_total('expense',cutoff)-loan_pos_private.component_total('salary',cutoff)-loan_pos_private.component_total('missingLoss',cutoff)+loan_pos_private.component_total('missingRecovered',cutoff)-loan_pos_private.component_total('profitWithdrawn',cutoff);
   if p_amount>profit then raise exception 'Withdrawal exceeds undistributed actual profit'; end if;
  end loop;
 when 'expense' then
  if not exists(select 1 from public.expense_categories where id=p_category and active) then raise exception 'Active expense category required'; end if;
  component:='expense';
 when 'salary' then
  if coalesce(btrim(p_recipient),'')='' then raise exception 'Salary recipient required'; end if;
  component:='salary';
 when 'missing_funds_recovery' then
  if coalesce(btrim(p_reason),'')='' then raise exception 'Recovery verification reason required';end if;
  select * into original from public.financial_transactions where id=p_loss and kind='missing_funds';
  if not found or p_date<original.effective_date or exists(select 1 from public.financial_transactions where reverses_id=p_loss) then raise exception 'Valid confirmed loss required';end if;
  select coalesce(sum(cash_delta),0) into recovered from public.financial_transactions where kind='missing_funds_recovery' and related_loss_id=p_loss;
  if p_amount> -original.cash_delta-recovered then raise exception 'Recovery exceeds confirmed loss';end if;
  component:='missingRecovered';
 else raise exception 'Financial type must use its originating workflow';
 end case;
 if loan_pos_private.component_sign(component)=-1 then perform loan_pos_private.ensure_cash(p_date,p_amount);end if;
 result:=loan_pos_private.post_ledger(p_kind,p_date,'manual',null,p_description,p_reason,jsonb_build_object(component,p_amount),p_category,p_recipient,p_salary_period,p_loss);
 return loan_pos_private.complete_request(p_request,result,'financial_transaction_recorded','financial_transaction');
end $$;

create function public.lp_record_cash_count(p_request uuid,p_date date,p_actual numeric,p_breakdown jsonb,p_related uuid,p_reason text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; expected numeric; cutoff bigint; item record; sum_items numeric:=0; item_count int:=0;
begin
 result:=loan_pos_private.start_request(p_request,'cash_count',jsonb_build_array(p_date,p_actual,p_breakdown,p_related,p_reason),p_confirm);
 if result is not null then return result;end if;
 perform loan_pos_private.validate_date(p_date,p_reason);perform loan_pos_private.money(p_actual);
 if jsonb_typeof(p_breakdown) is distinct from 'array' then raise exception 'Breakdown must be an array';end if;
 for item in select * from jsonb_to_recordset(p_breakdown) as x(label text,amount numeric) loop
  if coalesce(btrim(item.label),'')='' then raise exception 'Count label required';end if;
  sum_items:=sum_items+loan_pos_private.money(item.amount);item_count:=item_count+1;
 end loop;
 if item_count>0 and sum_items<>p_actual then raise exception 'Cash count breakdown does not match entered total';end if;
 if p_related is not null then
  if coalesce(btrim(p_reason),'')='' then raise exception 'Related count explanation required';end if;
  if not exists(select 1 from public.reconciliations r where r.id=p_related and r.status='recorded' and r.related_count_id is null and r.count_date<=p_date
    and abs(r.discrepancy)>coalesce((select sum(amount) from public.reconciliation_resolutions where reconciliation_id=r.id),0)) then raise exception 'Related count must be unresolved';end if;
 elsif exists(select 1 from public.reconciliations r where r.status='recorded' and r.related_count_id is null
    and abs(r.discrepancy)>coalesce((select sum(amount) from public.reconciliation_resolutions where reconciliation_id=r.id),0)) then
  raise exception 'Review or link existing unresolved cash count before another independent count';
 end if;
 expected:=loan_pos_private.cash_at(p_date);
 select coalesce(max(ledger_order),0) into cutoff from public.financial_transactions;
 insert into public.reconciliations(count_date,ledger_cutoff,expected_cash,actual_cash,related_count_id,reason)
 values(p_date,cutoff,expected,p_actual,p_related,p_reason) returning id into result;
 insert into public.reconciliation_count_items(reconciliation_id,label,amount) select result,label,amount from jsonb_to_recordset(p_breakdown) as x(label text,amount numeric);
 return loan_pos_private.complete_request(p_request,result,'cash_count_recorded','reconciliation');
end $$;
create function public.lp_resolve_cash_count(p_request uuid,p_count uuid,p_amount numeric,p_reason text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; r public.reconciliations%rowtype; resolved numeric; kind text; component text; txn uuid; d date:=loan_pos_private.today();
begin
 result:=loan_pos_private.start_request(p_request,'resolve_cash_count',jsonb_build_array(p_count,p_amount,p_reason),p_confirm);
 if result is not null then return result;end if;
 perform loan_pos_private.money(p_amount,true);
 if coalesce(btrim(p_reason),'')='' then raise exception 'Investigation reason required';end if;
 select * into r from public.reconciliations where id=p_count for update;
 if not found or r.status<>'recorded' or r.related_count_id is not null or r.count_date>d then raise exception 'Only original active count may be resolved';end if;
 select coalesce(sum(amount),0) into resolved from public.reconciliation_resolutions where reconciliation_id=p_count;
 if p_amount>abs(r.discrepancy)-resolved then raise exception 'Resolution exceeds unresolved discrepancy';end if;
 if exists(select 1 from public.financial_transactions t where t.ledger_order>r.ledger_cutoff and t.effective_date<=r.count_date
  and not exists(select 1 from public.reconciliation_resolutions z where z.reconciliation_id=r.id and z.transaction_id=t.id)) then
  raise exception 'Historical ledger changed; controlled count review required';
 end if;
 if r.discrepancy<0 then kind:='missing_funds';component:='missingLoss'; else kind:='verified_excess';component:='verifiedCashAdjustment';end if;
 result:=gen_random_uuid();
 -- A confirmed cash shortage records the loss even if expected cash would then be negative.
 txn:=loan_pos_private.post_ledger(kind,d,'reconciliation',result,'Verified count resolution',p_reason,jsonb_build_object(component,p_amount));
 insert into public.reconciliation_resolutions(id,reconciliation_id,transaction_id,resolution_type,amount,reason,effective_date)
 values(result,p_count,txn,kind,p_amount,p_reason,d);
 return loan_pos_private.complete_request(p_request,result,'cash_discrepancy_resolved','reconciliation_resolution');
end $$;
create function public.lp_change_setting(p_request uuid,p_key text,p_value jsonb,p_reason text,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; previous jsonb; rate numeric;
begin
 result:=loan_pos_private.start_request(p_request,'change_setting',jsonb_build_array(p_key,p_value,p_reason),p_confirm);
 if result is not null then return result;end if;
 case p_key
 when 'date_format' then
  if p_value is null or p_value not in ('"MMM D, YYYY"'::jsonb,'"DD/MM/YYYY"'::jsonb,'"MM/DD/YYYY"'::jsonb,'"YYYY-MM-DD"'::jsonb) then raise exception 'Invalid date format'; end if;
 when 'default_monthly_rate' then
  if jsonb_typeof(p_value) is distinct from 'number' then raise exception 'Rate must be a number'; end if;
  rate:=(p_value#>>'{}')::numeric;
  if rate<0 or rate>999999.9999 or round(rate,4)<>rate then raise exception 'Invalid monthly rate';end if;
 when 'allow_manual_method' then
  if jsonb_typeof(p_value) is distinct from 'boolean' then raise exception 'Expected boolean';end if;
  if p_value='false'::jsonb and not exists(select 1 from public.payment_methods where active) then raise exception 'Enable at least one payment method';end if;
 else raise exception 'Setting is fixed or unavailable';
 end case;
 select value into previous from public.settings where key=p_key for update;
 insert into public.setting_changes(setting_key,previous_value,new_value,reason) values(p_key,previous,p_value,p_reason) returning id into result;
 update public.settings set value=p_value,updated_at=now() where key=p_key;
 return loan_pos_private.complete_request(p_request,result,'setting_changed','setting_change',jsonb_build_object('key',p_key));
end $$;

create function public.lp_save_payment_method(p_request uuid,p_method uuid,p_name text,p_active boolean,p_confirm boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; old_name text;
begin
 result:=loan_pos_private.start_request(p_request,'payment_method',jsonb_build_array(p_method,p_name,p_active),p_confirm);
 if result is not null then return result;end if;
 if p_active is null or coalesce(length(btrim(p_name)),0) not between 1 and 60 or p_name ~ '[[:cntrl:]]' then raise exception 'Invalid payment method';end if;
 if p_method is null then
  insert into public.payment_methods(name,active) values(btrim(p_name),p_active) returning id into result;
 else
  select name into old_name from public.payment_methods where id=p_method;
  if not found or old_name<>btrim(p_name) then raise exception 'Existing method name is immutable; add a new method';end if;
  update public.payment_methods set active=p_active where id=p_method returning id into result;
 end if;
 if not exists(select 1 from public.payment_methods where active) and exists(select 1 from public.settings where key='allow_manual_method' and value='false'::jsonb) then raise exception 'Enable at least one payment method';end if;
 return loan_pos_private.complete_request(p_request,result,'payment_method_saved','payment_method');
end $$;

-- Revoke all default function execute permissions; explicitly expose only guarded entry points.
revoke all on all functions in schema loan_pos_private from public, anon, authenticated;
do $$
declare f record;
begin
 for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
  and p.proname in ('lp_register_borrower','lp_create_loan','lp_release_loan','lp_recognize_due_advances','lp_assess_penalty','lp_record_payment','lp_record_financial_transaction','lp_record_cash_count','lp_resolve_cash_count','lp_change_setting','lp_save_payment_method') loop
  execute format('revoke all on function %s from public, anon, authenticated',f.signature);
  execute format('grant execute on function %s to authenticated',f.signature);
 end loop;
end $$;
commit;
