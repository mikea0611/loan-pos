begin;
-- Security-invoker views retain the owner-only RLS of every underlying table.
create view public.lp_loan_balances with (security_invoker=true) as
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
left join lateral (select sum(x.amount-coalesce((select sum(r.recognized_amount) from public.advance_recognitions r where r.advance_allocation_id=x.id),0)) unrecognized_advance
 from public.advance_allocations x where x.loan_id=l.id) a on true;
create view public.lp_financial_summary with (security_invoker=true) as
with c as (
 select coalesce(sum(amount) filter(where component='initialCapital'),0) initial_capital,
 coalesce(sum(amount) filter(where component='additionalCapital'),0) additional_capital,
 coalesce(sum(amount) filter(where component='capitalWithdrawn'),0) capital_withdrawn,
 coalesce(sum(amount) filter(where component='principalDisbursed'),0) principal_disbursed,
 coalesce(sum(amount) filter(where component='principalRecovered'),0) principal_recovered,
 coalesce(sum(amount) filter(where component='interestRecognized'),0) interest_recognized,
 coalesce(sum(amount) filter(where component='penaltyReceived'),0) penalties,
 coalesce(sum(amount) filter(where component='advanceReceived'),0) advance_received,
 coalesce(sum(amount) filter(where component='advanceRecognized'),0) advance_recognized,
 coalesce(sum(amount) filter(where component='expense'),0) expenses,
 coalesce(sum(amount) filter(where component='salary'),0) salaries,
 coalesce(sum(amount) filter(where component='missingLoss'),0) missing_loss,
 coalesce(sum(amount) filter(where component='missingRecovered'),0) missing_recovered,
 coalesce(sum(amount) filter(where component='profitWithdrawn'),0) profit_withdrawn,
 coalesce(sum(amount) filter(where component='verifiedCashAdjustment'),0) verified_adjustment,
 coalesce(sum(amount) filter(where component='principalWaived'),0) principal_waived,
 coalesce(sum(amount) filter(where component='interestWaived'),0) interest_waived
 from public.financial_transaction_items i join public.financial_transactions t on t.id=i.transaction_id
 where t.effective_date<=(now() at time zone 'Asia/Manila')::date
), b as (
 select c.*,initial_capital+additional_capital lifetime_invested,
 initial_capital+additional_capital-capital_withdrawn net_capital,
 principal_disbursed-principal_recovered-principal_waived outstanding_principal,
 advance_received-advance_recognized unrecognized_advance,
 interest_recognized+penalties-expenses-salaries-missing_loss+missing_recovered-principal_waived actual_profit,
 coalesce((select sum(cash_delta) from public.financial_transactions where effective_date<=(now() at time zone 'Asia/Manila')::date),0) expected_cash
 from c
), d as (
 select b.*,actual_profit-profit_withdrawn undistributed_profit,
 actual_profit+coalesce((select sum(interest_remaining) from public.lp_loan_balances where status='active'),0) projected_profit
 from b
)
select d.*,expected_cash-lifetime_invested as cash_above_target,
 lifetime_invested-expected_cash as remaining_break_even,
 100*expected_cash/nullif(lifetime_invested,0) as cash_recovery_percent,
 100*principal_recovered/nullif(lifetime_invested,0) as principal_recovery_percent,
 expected_cash-(net_capital-outstanding_principal+undistributed_profit+unrecognized_advance+verified_adjustment) as consistency_difference
from d where public.lp_is_owner();

create view public.lp_reconciliation_status with (security_invoker=true) as
select r.*,coalesce(x.resolved,0) resolved_amount,
 greatest(abs(r.discrepancy)-coalesce(x.resolved,0),0) remaining_discrepancy,
 case when r.status<>'recorded' then r.status when r.related_count_id is not null then 'related'
 when r.discrepancy=0 then 'matched' when abs(r.discrepancy)=coalesce(x.resolved,0) then 'resolved'
 when coalesce(x.resolved,0)>0 then 'partial' else 'unresolved' end resolution_status,
 coalesce((select sum(t.cash_delta) from public.financial_transactions t where t.effective_date<=r.count_date),0) recalculated_expected_cash
from public.reconciliations r
left join lateral(select sum(amount) resolved from public.reconciliation_resolutions where reconciliation_id=r.id) x on true;

-- Source-to-ledger checker independent of the aggregate cash identity.
create view public.lp_source_checks with (security_invoker=true) as
select p.id source_id,'payment'::text source_type,p.reference,p.total_received expected_cash,
 coalesce((select sum(t.cash_delta) from public.financial_transactions t where t.source_type='payment' and t.source_id=p.id and t.kind='payment_received'),0) ledger_cash,
 p.regular_amount-coalesce((select sum(a.principal_amount+a.interest_amount) from public.payment_allocations a where a.payment_id=p.id),0) regular_difference,
 p.advance_amount-coalesce((select sum(a.amount) from public.advance_allocations a where a.payment_id=p.id),0) advance_difference,
 p.penalty_amount-coalesce((select sum(a.penalty_amount) from public.payment_allocations a where a.payment_id=p.id),0) penalty_difference
from public.payments p where p.status='recorded'
union all
select l.id,'loan',l.reference,-l.principal,
 coalesce((select sum(t.cash_delta) from public.financial_transactions t where t.source_type='loan' and t.source_id=l.id and t.kind='loan_disbursement'),0),0,0,0
from public.loans l where l.release_date is not null;
revoke all on public.lp_loan_balances,public.lp_financial_summary,public.lp_reconciliation_status,public.lp_source_checks from public,anon,authenticated;
grant select on public.lp_loan_balances,public.lp_financial_summary,public.lp_reconciliation_status,public.lp_source_checks to authenticated;
commit;
