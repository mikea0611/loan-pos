begin;
-- Phase 9: additive, owner-only workflows. Original postings and documents are retained.
alter table public.early_settlements add column completed_effective_date date;
alter table public.settlement_items add column penalty_paid numeric(14,2) not null default 0 check(penalty_paid>=0);
alter table public.early_settlements add constraint lp_settlement_id_loan_unique unique(id,loan_id);
alter table public.advance_allocations add constraint lp_advance_id_loan_unique unique(id,loan_id);
create table public.settlement_advance_recognitions (
 id uuid primary key default gen_random_uuid(),
 loan_id uuid not null,
 settlement_id uuid not null,
 advance_allocation_id uuid not null,
 installment_id uuid not null,
 foreign key(settlement_id,loan_id) references public.early_settlements(id,loan_id),
 foreign key(advance_allocation_id,loan_id) references public.advance_allocations(id,loan_id),
 foreign key(installment_id,loan_id) references public.installments(id,loan_id),
 effective_date date not null,
 principal_amount numeric(14,2) not null check(principal_amount>=0),
 interest_amount numeric(14,2) not null check(interest_amount>=0),
 check(principal_amount+interest_amount>0),
 unique(settlement_id,advance_allocation_id,installment_id)
);
alter table public.settlement_advance_recognitions enable row level security;
create policy owner_read on public.settlement_advance_recognitions for select to authenticated using (public.lp_is_owner());
revoke all on public.settlement_advance_recognitions from public,anon,authenticated;
grant select on public.settlement_advance_recognitions to authenticated;

create function loan_pos_private.reason9(p_reason text) returns void language plpgsql immutable set search_path='' as $$
begin
 if coalesce(length(btrim(p_reason)),0)=0 then raise exception 'A specific investigation or agreement reason is required';end if;
end $$;

create function loan_pos_private.advance_left9(p_allocation uuid) returns numeric language sql stable set search_path='' as $$
 select a.amount-coalesce((select sum(r.recognized_amount) from public.advance_recognitions r where r.advance_allocation_id=a.id),0)
 -coalesce((select sum(r.principal_amount+r.interest_amount) from public.settlement_advance_recognitions r join public.early_settlements s on s.id=r.settlement_id where r.advance_allocation_id=a.id and s.status='completed'),0)
 from public.advance_allocations a join public.payments p on p.id=a.payment_id where a.id=p_allocation and p.status='recorded'
$$;
create or replace function loan_pos_private.pending_advance(p_installment uuid) returns numeric language sql stable set search_path='' as $$
 select coalesce(sum(loan_pos_private.advance_left9(a.id)),0) from public.advance_allocations a where a.installment_id=p_installment
$$;

create function loan_pos_private.guard_count9(p_date date) returns void language plpgsql set search_path='' as $$
begin
 if exists(select 1 from public.reconciliations where status='recorded' and count_date>=p_date) then
 raise exception 'A recorded cash count depends on this date; review the count before making this adjustment';end if;
end $$;

create function loan_pos_private.active_borrower9(p_loan uuid) returns void language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.loans l join public.borrowers b on b.id=l.borrower_id where l.id=p_loan and b.status='active') then
 raise exception 'Restore or select an active borrower first';end if;
end $$;

-- An accounting correction is an inverse entry on the original effective date.
-- Actual full refunds use a separate cash outflow on the current business date.
create function loan_pos_private.inverse9(p_txn uuid,p_reason text,p_refund boolean default false,p_adjustment uuid default null) returns uuid
language plpgsql set search_path='' as $$
declare t public.financial_transactions%rowtype; r uuid; d date;
begin
 select * into t from public.financial_transactions where id=p_txn for update;
 if not found or t.kind in ('reversal','payment_refund') or exists(select 1 from public.financial_transactions where reverses_id=t.id) then raise exception 'Original ledger posting not available';end if;
 d:=case when p_refund then loan_pos_private.today() else t.effective_date end;
 perform loan_pos_private.guard_count9(d);
 insert into public.financial_transactions(kind,effective_date,cash_delta,source_type,source_id,description,reason,reverses_id)
 values(case when p_refund then 'payment_refund' else 'reversal' end,d,-t.cash_delta,'adjustment',case when p_refund then p_adjustment else t.id end,
 case when p_refund then 'Actual full refund of ' else 'Accounting reversal of ' end||t.reference,p_reason,case when p_refund then null else t.id end)
 returning id into r;
 insert into public.financial_transaction_items(transaction_id,component,amount)
 select r,component,-amount from public.financial_transaction_items where transaction_id=t.id;
 return r;
end $$;

-- Do not allow corrections to make existing cash or withdrawals unsupported.
create function loan_pos_private.check_adjusted_path9(p_date date) returns void language plpgsql set search_path='' as $$
declare d date; capital numeric; profit numeric; withdrawals numeric;
begin
 perform loan_pos_private.ensure_cash(p_date,0);
 for d in select p_date union select effective_date from public.financial_transactions where effective_date>=p_date loop
  capital:=loan_pos_private.component_total('initialCapital',d)+loan_pos_private.component_total('additionalCapital',d)-loan_pos_private.component_total('capitalWithdrawn',d);
  if capital<0 then raise exception 'Adjustment would exceed contributed capital';end if;
  withdrawals:=loan_pos_private.component_total('profitWithdrawn',d);
  profit:=loan_pos_private.component_total('interestRecognized',d)+loan_pos_private.component_total('penaltyReceived',d)-loan_pos_private.component_total('expense',d)-loan_pos_private.component_total('salary',d)-loan_pos_private.component_total('missingLoss',d)+loan_pos_private.component_total('missingRecovered',d)-loan_pos_private.component_total('principalWaived',d);
  if withdrawals>0 and withdrawals>profit then raise exception 'Adjustment would leave existing profit withdrawals unsupported';end if;
 end loop;
end $$;

create function loan_pos_private.settlement_totals9(p_loan uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('principal',coalesce(sum(principal_due-principal_paid-principal_waived),0),
 'interest',coalesce(sum(interest_due-interest_paid-interest_waived),0),'penalty',coalesce(sum(penalty_assessed-penalty_paid),0),
 'advance',coalesce(sum(loan_pos_private.pending_advance(id)),0)) from public.installments where loan_id=p_loan
$$;

create function loan_pos_private.plan_settlement9(p_loan uuid,p_principal numeric,p_interest numeric,p_reason text) returns uuid
language plpgsql set search_path='' as $$
declare totals jsonb; r uuid; cash numeric;
begin
 perform loan_pos_private.reason9(p_reason);
 perform loan_pos_private.money(p_principal);perform loan_pos_private.money(p_interest);
 perform loan_pos_private.active_borrower9(p_loan);
 if not exists(select 1 from public.loans where id=p_loan and status='active') then raise exception 'Active released loan required';end if;
 if exists(select 1 from public.early_settlements where loan_id=p_loan and status='pending') then raise exception 'Pending settlement already exists';end if;
 totals:=loan_pos_private.settlement_totals9(p_loan);
 if p_principal>(totals->>'principal')::numeric or p_interest>(totals->>'interest')::numeric then raise exception 'Waiver exceeds unpaid component';end if;
 cash:=(totals->>'principal')::numeric+(totals->>'interest')::numeric-p_principal-p_interest-(totals->>'advance')::numeric;
 if cash<0 then raise exception 'Excess reserved advance: review credit and refund before settlement';end if;
 insert into public.early_settlements(loan_id,settlement_date,principal_before,interest_before,principal_waiver,interest_waiver,advance_applied,cash_required,penalty_due,reason)
 values(p_loan,loan_pos_private.today(),(totals->>'principal')::numeric,(totals->>'interest')::numeric,p_principal,p_interest,(totals->>'advance')::numeric,cash+(totals->>'penalty')::numeric,(totals->>'penalty')::numeric,p_reason) returning id into r;
 return r;
end $$;

create function loan_pos_private.complete_settlement9(p_settlement uuid,p_cash numeric,p_zero boolean,p_method uuid,p_manual text,p_reason text) returns uuid
language plpgsql set search_path='' as $$
declare s public.early_settlements%rowtype; l public.loans%rowtype; i public.installments%rowtype; a record; totals jsonb;
 d date:=loan_pos_private.today(); pw numeric; iw numeric; part_p numeric; part_i numeric; part_pen numeric;
 left_credit numeric; use_i numeric; use_p numeric; adv_p numeric:=0; adv_i numeric:=0; cash_p numeric:=0; cash_i numeric:=0;
 method text; pay public.payments%rowtype; items jsonb:='{}'; ack jsonb; borrower_name text;
begin
 perform loan_pos_private.reason9(p_reason);perform loan_pos_private.money(p_cash);
 select * into s from public.early_settlements where id=p_settlement for update;
 if not found or s.status<>'pending' then raise exception 'Pending settlement required';end if;
 select * into l from public.loans where id=s.loan_id for update;
 perform loan_pos_private.active_borrower9(l.id);
 if l.status<>'active' then raise exception 'Active loan required';end if;
 totals:=loan_pos_private.settlement_totals9(l.id);
 if (totals->>'principal')::numeric<>s.principal_before or (totals->>'interest')::numeric<>s.interest_before or (totals->>'penalty')::numeric<>s.penalty_due or (totals->>'advance')::numeric<>s.advance_applied then raise exception 'Settlement balance changed; cancel and prepare a new agreement';end if;
 if p_cash<>s.cash_required or (p_cash=0 and p_zero is distinct from true) then raise exception 'Exact settlement cash or explicit zero-cash confirmation required';end if;
 if p_cash>0 then
  perform loan_pos_private.guard_count9(d);
  if p_method is not null then select name into method from public.payment_methods where id=p_method and active;
  elsif (select value from public.settings where key='allow_manual_method')='true'::jsonb then method:=nullif(btrim(p_manual),'');end if;
  if method is null or length(method)>60 or method ~ '[[:cntrl:]]' or exists(select 1 from public.payment_methods where lower(btrim(name))=lower(method) and not active) then raise exception 'Valid payment method required';end if;
 end if;
 pw:=s.principal_waiver;iw:=s.interest_waiver;
 for i in select * from public.installments where loan_id=l.id order by due_date desc,sequence_no desc for update loop
  part_p:=least(pw,i.principal_due-i.principal_paid-i.principal_waived);
  part_i:=least(iw,i.interest_due-i.interest_paid-i.interest_waived);
  insert into public.settlement_items(settlement_id,installment_id,principal_waived,interest_waived) values(s.id,i.id,part_p,part_i);
  update public.installments set principal_waived=principal_waived+part_p,interest_waived=interest_waived+part_i where id=i.id;
  pw:=pw-part_p;iw:=iw-part_i;
 end loop;
 if pw<>0 or iw<>0 then raise exception 'Waiver allocation mismatch';end if;
 -- Original credit stays linked to its receipt; settlement can recognize it against
 -- remaining interest first across the loan, then remaining principal.
 for a in select aa.id,loan_pos_private.advance_left9(aa.id) available from public.advance_allocations aa join public.payments p on p.id=aa.payment_id where aa.loan_id=l.id and p.status='recorded' order by p.payment_date,aa.allocated_at,aa.id loop
  left_credit:=a.available;
  for pass in 1..2 loop
   for i in select * from public.installments where loan_id=l.id order by due_date,sequence_no loop
    exit when left_credit=0;
    use_i:=case when pass=1 then least(left_credit,i.interest_due-i.interest_paid-i.interest_waived) else 0 end;
    use_p:=case when pass=2 then least(left_credit,i.principal_due-i.principal_paid-i.principal_waived) else 0 end;
    if use_p+use_i>0 then
     insert into public.settlement_advance_recognitions as r(loan_id,settlement_id,advance_allocation_id,installment_id,effective_date,principal_amount,interest_amount) values(l.id,s.id,a.id,i.id,d,use_p,use_i)
     on conflict(settlement_id,advance_allocation_id,installment_id) do update set principal_amount=r.principal_amount+excluded.principal_amount,interest_amount=r.interest_amount+excluded.interest_amount;
     update public.installments set principal_paid=principal_paid+use_p,interest_paid=interest_paid+use_i where id=i.id;
     update public.settlement_items set principal_paid=principal_paid+use_p,interest_paid=interest_paid+use_i where settlement_id=s.id and installment_id=i.id;
     left_credit:=left_credit-use_p-use_i;adv_p:=adv_p+use_p;adv_i:=adv_i+use_i;
    end if;
   end loop;
  end loop;
  if left_credit<>0 then raise exception 'Unallocated settlement advance';end if;
 end loop;
 if adv_p+adv_i<>s.advance_applied then raise exception 'Advance settlement mismatch';end if;
 if p_cash>0 then
  insert into public.payments(loan_id,payment_date,settlement_amount,penalty_amount,payment_method_id,method_label,reason)
  values(l.id,d,p_cash-s.penalty_due,s.penalty_due,p_method,method,p_reason) returning * into pay;
 end if;
 for i in select * from public.installments where loan_id=l.id order by due_date,sequence_no loop
  part_p:=i.principal_due-i.principal_paid-i.principal_waived;part_i:=i.interest_due-i.interest_paid-i.interest_waived;part_pen:=i.penalty_assessed-i.penalty_paid;
  if part_p+part_i+part_pen>0 then
   if pay.id is null then raise exception 'Missing settlement payment';end if;
   insert into public.payment_allocations(payment_id,loan_id,installment_id,principal_amount,interest_amount,penalty_amount) values(pay.id,l.id,i.id,part_p,part_i,part_pen);
   update public.installments set principal_paid=principal_paid+part_p,interest_paid=interest_paid+part_i,penalty_paid=penalty_paid+part_pen where id=i.id;
   update public.settlement_items set principal_paid=principal_paid+part_p,interest_paid=interest_paid+part_i,penalty_paid=part_pen where settlement_id=s.id and installment_id=i.id;
   cash_p:=cash_p+part_p;cash_i:=cash_i+part_i;
  end if;
 end loop;
 if cash_p+cash_i+s.penalty_due<>p_cash then raise exception 'Settlement cash allocation mismatch';end if;
 if s.principal_waiver>0 then items:=items||jsonb_build_object('principalWaived',s.principal_waiver);end if;
 if s.interest_waiver>0 then items:=items||jsonb_build_object('interestWaived',s.interest_waiver);end if;
 if items<>'{}'::jsonb then perform loan_pos_private.post_ledger('settlement_waiver',d,'settlement',s.id,'Early settlement waiver',p_reason,items);end if;
 if s.advance_applied>0 then
  items:=jsonb_build_object('advanceRecognized',s.advance_applied);
  if adv_p>0 then items:=items||jsonb_build_object('principalRecovered',adv_p);end if;
  if adv_i>0 then items:=items||jsonb_build_object('interestRecognized',adv_i);end if;
  perform loan_pos_private.post_ledger('advance_recognition',d,'settlement',s.id,'Settlement advance recognition',p_reason,items);
 end if;
 select full_name into borrower_name from public.borrowers where id=l.borrower_id;
 if pay.id is not null then
  items:='{}';
  if cash_p>0 then items:=items||jsonb_build_object('principalRecovered',cash_p);end if;
  if cash_i>0 then items:=items||jsonb_build_object('interestRecognized',cash_i);end if;
  if s.penalty_due>0 then items:=items||jsonb_build_object('penaltyReceived',s.penalty_due);end if;
  perform loan_pos_private.post_ledger('payment_received',d,'payment',pay.id,'Early settlement cash received',p_reason,items);
  insert into public.payment_receipts(payment_id,issuance_snapshot) values(pay.id,jsonb_build_object('payment_reference',pay.reference,'loan_reference',l.reference,'borrower_name',borrower_name,'payment_date',d,'method',method,'regular',0,'advance',0,'settlement',pay.settlement_amount,'penalty',s.penalty_due,'total',p_cash,'settlement_reference',s.reference));
 end if;
 ack:=jsonb_build_object('settlement_reference',s.reference,'loan_reference',l.reference,'borrower_name',borrower_name,'agreement_date',s.settlement_date,'completion_date',d,'principal_before',s.principal_before,'interest_before',s.interest_before,'principal_waiver',s.principal_waiver,'interest_waiver',s.interest_waiver,'advance_applied',s.advance_applied,'penalty',s.penalty_due,'cash_received',p_cash,'payment_reference',pay.reference,'agreement_reason',s.reason,'completion_reason',p_reason);
 update public.early_settlements set status='completed',completed_at=now(),completed_effective_date=d,payment_id=pay.id,acknowledgment_snapshot=ack where id=s.id;
 if exists(select 1 from public.installments where loan_id=l.id and (remaining_amount<>0 or penalty_assessed<>penalty_paid or loan_pos_private.pending_advance(id)<>0)) then raise exception 'Settlement does not reconcile';end if;
 update public.loans set status='settled_early',closed_at=now() where id=l.id;
 return s.id;
end $$;

create function loan_pos_private.reverse_settlement9(p_id uuid,p_reason text) returns uuid
language plpgsql set search_path='' as $$
declare s public.early_settlements%rowtype; t record; i record; adj uuid;
begin
 perform loan_pos_private.reason9(p_reason);
 select * into s from public.early_settlements where id=p_id for update;
 if not found or s.status<>'completed' or s.completed_effective_date is null then raise exception 'Completed Phase 9 settlement required';end if;
 perform loan_pos_private.active_borrower9(s.loan_id);
 if not exists(select 1 from public.loans where id=s.loan_id and status='settled_early') then raise exception 'Settlement loan status has changed';end if;
 perform loan_pos_private.guard_count9(s.completed_effective_date);
 -- Only correction of an erroneous posting. Actual cash refunds of settlements
 -- are deliberately gated pending a separate approved refund workflow.
 if exists(select 1 from public.payments where loan_id=s.loan_id and status='recorded' and id is distinct from s.payment_id and created_at>s.completed_at)
 or exists(select 1 from public.advance_recognitions where loan_id=s.loan_id and recognized_at>s.completed_at) then raise exception 'Later loan activity requires dependency review';end if;
 if s.payment_id is not null and not exists(select 1 from public.payments where id=s.payment_id and status='recorded') then raise exception 'Settlement payment is no longer recorded';end if;
 insert into public.settlement_adjustments(settlement_id,reason,review_snapshot,effective_date)
 values(s.id,p_reason,s.acknowledgment_snapshot,s.completed_effective_date) returning id into adj;
 for i in select * from public.settlement_items where settlement_id=s.id loop
  update public.installments set principal_paid=principal_paid-i.principal_paid,interest_paid=interest_paid-i.interest_paid,
  principal_waived=principal_waived-i.principal_waived,interest_waived=interest_waived-i.interest_waived,penalty_paid=penalty_paid-i.penalty_paid where id=i.installment_id;
 end loop;
 for t in select id from public.financial_transactions where (source_type='settlement' and source_id=s.id) or (source_type='payment' and source_id=s.payment_id) loop
  perform loan_pos_private.inverse9(t.id,p_reason);
 end loop;
 update public.payments set status='voided' where id=s.payment_id;
 update public.payment_receipts set status='voided' where payment_id=s.payment_id;
 update public.early_settlements set status='reversed' where id=s.id;
 update public.loans set status='active',closed_at=null where id=s.loan_id;
 perform loan_pos_private.check_adjusted_path9(s.completed_effective_date);
 return adj;
end $$;

create function loan_pos_private.adjust_payment9(p_payment uuid,p_action text,p_args jsonb,p_reason text) returns uuid
language plpgsql set search_path='' as $$
declare p public.payments%rowtype; a record; adj uuid; replacement uuid; original_txn uuid; d date;
begin
 perform loan_pos_private.reason9(p_reason);
 if p_action is null or p_action not in ('void','correction','refund') then raise exception 'Invalid adjustment action';end if;
 select * into p from public.payments where id=p_payment for update;
 if not found or p.status<>'recorded' or p.settlement_amount>0 or exists(select 1 from public.early_settlements where payment_id=p.id) then raise exception 'Recorded ordinary payment required; settlement payments use settlement review';end if;
 perform loan_pos_private.active_borrower9(p.loan_id);
 if not exists(select 1 from public.loans where id=p.loan_id and status in ('active','completed')) then raise exception 'Loan not eligible for payment adjustment';end if;
 if exists(select 1 from public.early_settlements where loan_id=p.loan_id and status in ('pending','completed'))
 or exists(select 1 from public.payments q where q.loan_id=p.loan_id and q.status='recorded' and q.id<>p.id and (q.payment_date>p.payment_date or q.created_at>p.created_at or (q.created_at=p.created_at and substring(q.reference from 5)::bigint>substring(p.reference from 5)::bigint)))
 or exists(select 1 from public.activity_logs log join public.installments i on i.id=log.entity_id where i.loan_id=p.loan_id and log.action='penalty_assessed' and log.created_at>p.created_at)
 or exists(select 1 from public.advance_recognitions r where r.loan_id=p.loan_id and (r.recognized_at>p.created_at or r.effective_date>p.payment_date or r.advance_allocation_id in (select id from public.advance_allocations where payment_id=p.id)))
 or exists(select 1 from public.settlement_advance_recognitions r join public.advance_allocations aa on aa.id=r.advance_allocation_id join public.early_settlements s on s.id=r.settlement_id where aa.payment_id=p.id and s.status='completed')
 then raise exception 'Later or recognized allocations depend on the payment; controlled dependency review required';end if;
 -- Conservative: penalty corrections after the payment date need assessment chronology.
 if p.penalty_amount>0 and p.payment_date<>loan_pos_private.today() then raise exception 'Historical penalty adjustment requires chronology review';end if;
 d:=case when p_action='refund' then loan_pos_private.today() else p.payment_date end;
 if p_action='refund' and (p_args->>'refund_confirmed')::boolean is distinct from true then raise exception 'Confirm the entire cash refund actually occurred';end if;
 perform loan_pos_private.guard_count9(d);
 select id into original_txn from public.financial_transactions where source_type='payment' and source_id=p.id and kind='payment_received';
 if original_txn is null then raise exception 'Original payment posting missing';end if;
 insert into public.payment_adjustments(payment_id,adjustment_type,reason,effective_date,actual_refund)
 values(p.id,p_action,p_reason,d,case when p_action='refund' then p.total_received else 0 end) returning id into adj;
 for a in select * from public.payment_allocations where payment_id=p.id loop
  update public.installments set principal_paid=principal_paid-a.principal_amount,interest_paid=interest_paid-a.interest_amount,penalty_paid=penalty_paid-a.penalty_amount where id=a.installment_id;
  insert into public.payment_adjustment_items(adjustment_id,payment_allocation_id,component,signed_amount)
  select adj,a.id,v.component,-v.amount from (values ('principal',a.principal_amount),('interest',a.interest_amount),('penalty',a.penalty_amount)) v(component,amount) where v.amount>0;
 end loop;
 insert into public.payment_adjustment_items(adjustment_id,advance_allocation_id,component,signed_amount)
 select adj,id,'advance',-amount from public.advance_allocations where payment_id=p.id;
 perform loan_pos_private.inverse9(original_txn,p_reason,p_action='refund',adj);
 update public.payments set status=case when p_action='correction' then 'superseded' else 'voided' end where id=p.id;
 update public.payment_receipts set status=case when p_action='correction' then 'superseded' else 'voided' end where payment_id=p.id;
 update public.loans set status='active',closed_at=null where id=p.loan_id and status='completed';
 if p_action='correction' then
  replacement:=public.lp_record_payment(gen_random_uuid(),p.loan_id,p.payment_date,(p_args->>'regular')::numeric,(p_args->>'advance')::numeric,(p_args->>'penalty')::numeric,(p_args->>'method')::uuid,p_args->>'manual_method',p_args->>'external_reference',p_reason,true,(p_args->>'duplicate_reviewed')::boolean,(p_args->>'confirm_future_advance')::boolean);
  update public.payments set replaces_payment_id=p.id where id=replacement;
  update public.payment_adjustments set replacement_payment_id=replacement where id=adj;
 end if;
 perform loan_pos_private.check_adjusted_path9(d);
 return adj;
end $$;

create function loan_pos_private.adjust_finance9(p_txn uuid,p_action text,p_amount numeric,p_description text,p_reason text) returns uuid
language plpgsql set search_path='' as $$
declare t public.financial_transactions%rowtype; inverse uuid; replacement uuid; r uuid;
begin
 perform loan_pos_private.reason9(p_reason);
 if p_action is null or p_action not in ('void','correction') then raise exception 'Invalid finance adjustment';end if;
 select * into t from public.financial_transactions where id=p_txn for update;
 if not found or t.source_type<>'manual' or t.kind not in ('additional_capital','capital_withdrawal','profit_withdrawal','expense','salary') then raise exception 'Only supported independent manual transactions are eligible';end if;
 inverse:=loan_pos_private.inverse9(t.id,p_reason);
 if p_action='correction' then
  replacement:=public.lp_record_financial_transaction(gen_random_uuid(),t.kind,t.effective_date,p_amount,p_description,p_reason,true,t.expense_category_id,t.recipient_name,t.salary_period,null);
 end if;
 insert into public.financial_adjustments(original_transaction_id,reversal_transaction_id,replacement_transaction_id,reason) values(t.id,inverse,replacement,p_reason) returning id into r;
 perform loan_pos_private.check_adjusted_path9(t.effective_date);
 return r;
end $$;

create function loan_pos_private.adjust_count9(p_id uuid,p_action text,p_actual numeric,p_breakdown jsonb,p_reason text) returns uuid
language plpgsql set search_path='' as $$
declare c public.reconciliations%rowtype; replacement uuid; r uuid; snap jsonb;
begin
 perform loan_pos_private.reason9(p_reason);
 if p_action is null or p_action not in ('void','correction') then raise exception 'Invalid cash count adjustment';end if;
 select * into c from public.reconciliations where id=p_id for update;
 if not found or c.status<>'recorded' or c.related_count_id is not null then raise exception 'Independent recorded count required';end if;
 if exists(select 1 from public.reconciliation_resolutions where reconciliation_id=c.id)
 or exists(select 1 from public.reconciliations where status='recorded' and id<>c.id and (related_count_id=c.id or count_date>=c.count_date)) then
  raise exception 'Linked resolutions or subsequent counts require dependency review';end if;
 snap:=to_jsonb(c)||jsonb_build_object('count_items',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.reconciliation_count_items x where reconciliation_id=c.id));
 update public.reconciliations set status=case when p_action='correction' then 'superseded' else 'voided' end where id=c.id;
 if p_action='correction' then
  replacement:=public.lp_record_cash_count(gen_random_uuid(),c.count_date,p_actual,p_breakdown,null,p_reason,true);
  update public.reconciliations set replaces_count_id=c.id where id=replacement;
 end if;
 insert into public.reconciliation_adjustments(reconciliation_id,replacement_id,action,reason,review_snapshot) values(c.id,replacement,p_action,p_reason,snap) returning id into r;
 return r;
end $$;

-- All new commands share the Phase 8 transactional review/confirm interface.
create function loan_pos_private.phase9_execute(p_operation text,p_args jsonb,p_request uuid) returns uuid
language plpgsql set search_path='' as $$
declare result uuid; reason text:=p_args->>'reason'; target uuid;
begin
 result:=loan_pos_private.start_request(p_request,'phase9_'||p_operation,p_args,true);
 if result is not null then return result;end if;
 case p_operation
 when 'plan_settlement' then result:=loan_pos_private.plan_settlement9((p_args->>'loan')::uuid,(p_args->>'principal_waiver')::numeric,(p_args->>'interest_waiver')::numeric,reason);
 when 'complete_settlement' then result:=loan_pos_private.complete_settlement9((p_args->>'settlement')::uuid,(p_args->>'cash')::numeric,(p_args->>'zero_confirmed')::boolean,(p_args->>'method')::uuid,p_args->>'manual_method',reason);
 when 'cancel_settlement' then
  perform loan_pos_private.reason9(reason);
  update public.early_settlements set status='cancelled' where id=(p_args->>'settlement')::uuid and status='pending' returning id into result;
  if result is null then raise exception 'Pending settlement required';end if;
 when 'reverse_settlement' then
  if (p_args->>'book_correction')::boolean is distinct from true then raise exception 'Confirm this is an erroneous posting, not an actual cash refund';end if;
  result:=loan_pos_private.reverse_settlement9((p_args->>'settlement')::uuid,reason);
 when 'adjust_payment' then
  if p_args->>'action' in ('void','correction') and (p_args->>'book_correction')::boolean is distinct from true then raise exception 'Confirm accounting correction rather than actual cash refund';end if;
  result:=loan_pos_private.adjust_payment9((p_args->>'payment')::uuid,p_args->>'action',p_args,reason);
 when 'adjust_finance' then
  if (p_args->>'book_correction')::boolean is distinct from true then raise exception 'Confirm this is an accounting correction';end if;
  result:=loan_pos_private.adjust_finance9((p_args->>'transaction')::uuid,p_args->>'action',(p_args->>'amount')::numeric,p_args->>'description',reason);
 when 'adjust_count' then result:=loan_pos_private.adjust_count9((p_args->>'count')::uuid,p_args->>'action',(p_args->>'actual')::numeric,p_args->'breakdown',reason);
 else raise exception 'Unsupported Phase 9 command';
 end case;
 target:=result;
 return loan_pos_private.complete_request(p_request,target,'phase9_'||p_operation,'financial_workflow',p_args);
end $$;

create or replace view public.lp_loan_balances with (security_invoker=true) as
select l.id,l.reference,l.borrower_id,l.status,l.principal,l.agreed_interest,l.agreed_payable,l.release_date,l.first_due_date,l.maturity_date,
 case when l.status='active' and exists(select 1 from public.installments i where i.loan_id=l.id and i.remaining_amount>0 and i.due_date<(now() at time zone 'Asia/Manila')::date)
 then 'overdue' else l.status end as display_status,
 coalesce(s.principal_remaining,0) principal_remaining,coalesce(s.interest_remaining,0) interest_remaining,
 coalesce(s.loan_balance,0) loan_balance,coalesce(s.penalty_remaining,0) penalty_remaining,
 coalesce(a.unrecognized_advance,0) unrecognized_advance,
 coalesce(s.loan_balance,0)-coalesce(a.unrecognized_advance,0) unreserved_loan_balance
from public.loans l
left join lateral (select sum(principal_due-principal_paid-principal_waived) principal_remaining,
 sum(interest_due-interest_paid-interest_waived) interest_remaining,
 sum(remaining_amount) loan_balance,sum(penalty_assessed-penalty_paid) penalty_remaining
 from public.installments where loan_id=l.id) s on l.release_date is not null
left join lateral (select sum(x.amount-coalesce((select sum(r.recognized_amount) from public.advance_recognitions r where r.advance_allocation_id=x.id),0)-coalesce((select sum(r.principal_amount+r.interest_amount) from public.settlement_advance_recognitions r join public.early_settlements z on z.id=r.settlement_id where r.advance_allocation_id=x.id and z.status='completed'),0)) unrecognized_advance
 from public.advance_allocations x join public.payments p on p.id=x.payment_id where x.loan_id=l.id and p.status='recorded') a on true;

create or replace view public.lp_source_checks with (security_invoker=true) as
select p.id source_id,'payment'::text source_type,p.reference,p.total_received expected_cash,
 coalesce((select sum(t.cash_delta) from public.financial_transactions t where t.source_type='payment' and t.source_id=p.id and t.kind='payment_received'),0) ledger_cash,
 p.regular_amount+p.settlement_amount-coalesce((select sum(a.principal_amount+a.interest_amount) from public.payment_allocations a where a.payment_id=p.id),0) regular_difference,
 p.advance_amount-coalesce((select sum(a.amount) from public.advance_allocations a where a.payment_id=p.id),0) advance_difference,
 p.penalty_amount-coalesce((select sum(a.penalty_amount) from public.payment_allocations a where a.payment_id=p.id),0) penalty_difference
from public.payments p where p.status='recorded'
union all
select l.id,'loan',l.reference,-l.principal,
 coalesce((select sum(t.cash_delta) from public.financial_transactions t where t.source_type='loan' and t.source_id=l.id and t.kind='loan_disbursement'),0),0,0,0
from public.loans l where l.release_date is not null;

create or replace function public.lp_record_financial_transaction(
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
   profit:=loan_pos_private.component_total('interestRecognized',cutoff)+loan_pos_private.component_total('penaltyReceived',cutoff)-loan_pos_private.component_total('expense',cutoff)-loan_pos_private.component_total('salary',cutoff)-loan_pos_private.component_total('missingLoss',cutoff)+loan_pos_private.component_total('missingRecovered',cutoff)-loan_pos_private.component_total('profitWithdrawn',cutoff)-loan_pos_private.component_total('principalWaived',cutoff);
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
create or replace function public.lp_record_payment(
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
 select max(payment_date) into latest_date from public.payments where loan_id=p_loan and status='recorded';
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
create or replace function public.lp_workspace_snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare output jsonb; n integer; t text; rows jsonb;
begin
 if not public.lp_is_owner() then raise exception 'Owner access required' using errcode='42501';end if;
 output:=jsonb_build_object('today',loan_pos_private.today(),'revision',loan_pos_private.phase8_revision());
 foreach t in array array['borrowers','loans','installments','lp_loan_balances','payments','payment_allocations','advance_allocations','advance_recognitions','payment_receipts','financial_transactions','financial_transaction_items','lp_financial_summary','lp_reconciliation_status','reconciliation_resolutions','lp_source_checks','payment_methods','expense_categories','settings','notification_preferences','reminders','activity_logs','early_settlements','settlement_items','settlement_advance_recognitions','settlement_adjustments','payment_adjustments','payment_adjustment_items','financial_adjustments','reconciliation_adjustments'] loop
  execute format('select count(*)::integer,coalesce(jsonb_agg(loan_pos_private.phase8_display_row(to_jsonb(x))),''[]''::jsonb) from (select * from public.%I limit 10001) x',t) into n,rows;
  if n>10000 then raise exception 'Local workspace size exceeded; use a paginated read model';end if;
  output:=output||jsonb_build_object(t,rows);
 end loop;
 return output;
end $$;
create or replace function loan_pos_private.phase8_execute(p_operation text,p_args jsonb,p_request uuid) returns uuid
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
 when 'plan_settlement','complete_settlement','cancel_settlement','reverse_settlement','adjust_payment','adjust_finance','adjust_count' then
  return loan_pos_private.phase9_execute(p_operation,p_args,p_request);
 else raise exception 'Unsupported or gated operation';
 end case;
end $$;
create or replace function loan_pos_private.phase8_effect(p_operation text,p_result uuid) returns jsonb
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
 when 'plan_settlement','complete_settlement','cancel_settlement' then
  select loan_pos_private.phase8_display_row(to_jsonb(s)) into result from public.early_settlements s where id=p_result;
  result:=result||jsonb_build_object('settlement_allocations',coalesce((select jsonb_agg(jsonb_build_object('due_date',i.due_date,'principal_waived',x.principal_waived::text,'interest_waived',x.interest_waived::text,'principal_paid',x.principal_paid::text,'interest_paid',x.interest_paid::text,'penalty_paid',x.penalty_paid::text) order by i.sequence_no) from public.settlement_items x join public.installments i on i.id=x.installment_id where x.settlement_id=p_result),'[]'::jsonb));
 when 'reverse_settlement' then select loan_pos_private.phase8_display_row(to_jsonb(a))||jsonb_build_object('status','reversed') into result from public.settlement_adjustments a where id=p_result;
 when 'adjust_payment' then
  select loan_pos_private.phase8_display_row(to_jsonb(a))||jsonb_build_object('replacement', (select loan_pos_private.phase8_display_row(to_jsonb(p)) from public.payments p where p.id=a.replacement_payment_id),'adjustment_items',(select coalesce(jsonb_agg(loan_pos_private.phase8_display_row(to_jsonb(i))),'[]'::jsonb) from public.payment_adjustment_items i where i.adjustment_id=a.id)) into result from public.payment_adjustments a where id=p_result;
 when 'adjust_finance' then select loan_pos_private.phase8_display_row(to_jsonb(a)) into result from public.financial_adjustments a where id=p_result;
 when 'adjust_count' then select loan_pos_private.phase8_display_row(to_jsonb(a)) into result from public.reconciliation_adjustments a where id=p_result;
 else result:='{}';
 end case;
 return coalesce(result,'{}');
end $$;
revoke all on all functions in schema loan_pos_private from public,anon,authenticated;
commit;
