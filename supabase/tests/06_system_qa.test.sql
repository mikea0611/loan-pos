-- Phase 11 real database regressions. Run ONLY in the disposable QA stack.
-- Fixture writes, authorization changes and ledger entries are rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();

-- Check the actual ACLs and RLS on the entire application data surface.
create temp table qa_tables(name text primary key) on commit drop;
insert into qa_tables values
 ('borrowers'),('borrower_documents'),('loans'),('installments'),('payments'),
 ('payment_allocations'),('advance_allocations'),('advance_recognitions'),
 ('payment_adjustments'),('payment_adjustment_items'),('payment_receipts'),
 ('early_settlements'),('settlement_items'),('settlement_adjustments'),
 ('settlement_advance_recognitions'),('financial_transactions'),
 ('financial_transaction_items'),('financial_adjustments'),('expense_categories'),
 ('financial_documents'),('reconciliations'),('reconciliation_count_items'),
 ('reconciliation_resolutions'),('reconciliation_adjustments'),('settings'),
 ('setting_changes'),('payment_methods'),('notification_preferences'),('notifications'),
 ('reminders'),('import_batches'),('import_records'),('import_issues'),
 ('legacy_excel_records'),('backup_records'),('restore_records'),('activity_logs');
select is((select count(*) from qa_tables t join pg_class c on c.relname=t.name
 join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relrowsecurity),
 37::bigint,'all 37 business tables enforce RLS');
select is((select count(*) from qa_tables where has_table_privilege('anon','public.'||name,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')),
 0::bigint,'anon has no read/write grants on business tables');
select is((select count(*) from qa_tables where has_table_privilege('authenticated','public.'||name,'INSERT,UPDATE,DELETE,TRUNCATE')),
 0::bigint,'authenticated cannot directly mutate business tables');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and left(p.proname,3)='lp_' and has_function_privilege('anon',p.oid,'EXECUTE')),
 0::bigint,'all public Loan POS RPCs deny anon execution');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='loan_pos_private' and has_function_privilege('authenticated',p.oid,'EXECUTE')),
 0::bigint,'all private helpers deny authenticated execution');
select is((select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relname=any(array['lp_loan_balances','lp_financial_summary','lp_reconciliation_status','lp_source_checks'])
 and 'security_invoker=true'=any(c.reloptions)),4::bigint,'all four finance views retain invoker security');

-- Fixed fictitious subjects, never reuse a real user. This stack must be empty.
do $$ begin
 if exists(select 1 from public.borrowers) or exists(select 1 from public.financial_transactions)
 or exists(select 1 from loan_pos_private.owner_access) then
 raise exception 'Phase 11 requires a clean disposable QA database';
 end if;
end $$;
insert into auth.users(id,email,email_confirmed_at) values
 ('a1100000-0000-4000-8000-000000000001','phase11-owner@example.invalid',now()),
 ('a1100000-0000-4000-8000-000000000002','phase11-other@example.invalid',now());
insert into loan_pos_private.owner_access(user_id) values('a1100000-0000-4000-8000-000000000001');
set local role authenticated;
do $$ begin perform set_config('request.jwt.claim.sub','a1100000-0000-4000-8000-000000000001',true);end $$;
create temp table qa_state(key text primary key, id uuid, args jsonb, request uuid, review jsonb) on commit drop;
create function pg_temp.qa_today() returns date language sql stable as $$select (now() at time zone 'Asia/Manila')::date$$;
create function pg_temp.qa_run(op text,args jsonb) returns uuid language plpgsql as $$
declare req uuid:=gen_random_uuid(); review jsonb;
begin
 review:=public.lp_preview_command(op,args,req);
 return public.lp_commit_command(op,args,req,review->>'token',true);
end $$;
insert into qa_state(key,id) values
 ('borrower1',pg_temp.qa_run('register_borrower','{"name":"Phase 11 fictional QA borrower A","duplicate_reviewed":true}')),
 ('borrower2',pg_temp.qa_run('register_borrower','{"name":"Phase 11 fictional QA borrower B","duplicate_reviewed":true}')),
 ('capital',pg_temp.qa_run('record_finance',jsonb_build_object('kind','initial_capital','date',pg_temp.qa_today()-25,'amount','10000.00','description','QA capital','reason','QA fixture')));
insert into qa_state(key,id) select 'loan1',pg_temp.qa_run('create_loan',jsonb_build_object('borrower',id,'principal','1000','mode','custom-weekly','weeks',4,'custom_interest','200','release',pg_temp.qa_today()-8,'first_due',pg_temp.qa_today()-1)) from qa_state where key='borrower1';
insert into qa_state(key,id) select 'loan2',pg_temp.qa_run('create_loan',jsonb_build_object('borrower',id,'principal','1000','mode','custom-weekly','weeks',4,'custom_interest','200','release',pg_temp.qa_today()-15,'first_due',pg_temp.qa_today()-8)) from qa_state where key='borrower2';
select lives_ok($$select pg_temp.qa_run('release_loan',jsonb_build_object('loan',id,'date',pg_temp.qa_today()-8,'reason','QA historical release')) from qa_state where key='loan1'$$,'release first reviewed draft');
select lives_ok($$select pg_temp.qa_run('release_loan',jsonb_build_object('loan',id,'date',pg_temp.qa_today()-15,'reason','QA historical release')) from qa_state where key='loan2'$$,'release second reviewed draft');
select is((select expected_cash from public.lp_financial_summary),8000::numeric,'two releases subtract principal once');
select is((select sum(scheduled_amount) from public.installments where loan_id=(select id from qa_state where key='loan1')),1200::numeric,'schedule equals agreement');

-- Safeguard 3: a penalty-only payment is distinct from installment debt.
select lives_ok($$select pg_temp.qa_run('assess_penalty',jsonb_build_object('installment',id,'amount','25.00','reason','QA overdue assessment')) from public.installments where loan_id=(select id from qa_state where key='loan1') and sequence_no=1$$,'separate overdue penalty assessment');
insert into qa_state(key,id) select 'penalty',pg_temp.qa_run('record_payment',jsonb_build_object('loan',id,'date',pg_temp.qa_today(),'regular','0','advance','0','penalty','25','method',(select id from public.payment_methods where name='Cash'))) from qa_state where key='loan1';
select is((select sum(principal_amount+interest_amount) from public.payment_allocations where payment_id=(select id from qa_state where key='penalty')),0::numeric,'penalty-only allocates no principal or interest');
select is((select sum(penalty_amount) from public.payment_allocations where payment_id=(select id from qa_state where key='penalty')),25::numeric,'penalty allocated separately');
select is((select loan_balance from public.lp_loan_balances where id=(select id from qa_state where key='loan1')),1200::numeric,'penalty-only leaves loan balance unchanged');
select is((select expected_cash from public.lp_financial_summary),8025::numeric,'penalty cash received exactly once');

-- Safeguards 1 and 4: current and future cash separated; retry same persistent UUID.
insert into qa_state(key,args,request) select 'overflow',jsonb_build_object('loan',id,'date',pg_temp.qa_today(),'regular','316','advance','0','penalty','0','method',(select id from public.payment_methods where name='Cash'),'confirm_future_advance',false),gen_random_uuid() from qa_state where key='loan1';
select throws_ok($$select public.lp_preview_command('record_payment',args,request) from qa_state where key='overflow'$$,'P0001','Confirm overflow as advance','overflow cannot silently become advance');
update qa_state set args=args||'{"confirm_future_advance":true}' where key='overflow';
update qa_state set review=public.lp_preview_command('record_payment',args,request) where key='overflow';
select is((select (review->'effect'->>'regular_amount')::numeric from qa_state where key='overflow'),300::numeric,'only due installment is regular');
select is((select (review->'effect'->>'advance_amount')::numeric from qa_state where key='overflow'),16::numeric,'future overflow explicitly reserved');
select is((select count(*) from public.payments),1::bigint,'preview does not persist new payment');
select throws_ok($$select public.lp_commit_command('record_payment',args,request,review->>'token',false) from qa_state where key='overflow'$$,'P0001','Explicit confirmation required','commit requires confirmation');
update qa_state set id=public.lp_commit_command('record_payment',args,request,review->>'token',true) where key='overflow';
select is((select public.lp_commit_command('record_payment',args,request,review->>'token',true) from qa_state where key='overflow'),(select id from qa_state where key='overflow'),'same UUID returns original payment');
select throws_ok($$select public.lp_commit_command('record_payment',args||'{"regular":"317"}',request,review->>'token',true) from qa_state where key='overflow'$$,'P0001','Request UUID already used with different inputs','same UUID with changed amount rejected');
select is((select count(*) from public.payment_receipts where payment_id=(select id from qa_state where key='overflow')),1::bigint,'one immutable issuance receipt after retry');
select is((select count(*) from public.financial_transactions where source_type='payment' and source_id=(select id from qa_state where key='overflow') and kind='payment_received'),1::bigint,'one cash posting after retry');
select is((select unrecognized_advance from public.lp_financial_summary),16::numeric,'future rest remains reserved');
select is((select sum(remaining_amount) from public.installments where loan_id=(select id from qa_state where key='loan1') and sequence_no>1),900::numeric,'future installments are not paid early');
select is(public.lp_recognize_due_advances(true),0,'future credit is not eligible today');

-- Safeguards 2 and 5: historical receipt before due dates, actual scheduler worker,
-- regular/principal/interest/cash source reconciliation. The clock is not changed.
insert into qa_state(key,id) select 'historical',pg_temp.qa_run('record_payment',jsonb_build_object('loan',id,'date',pg_temp.qa_today()-9,'regular','0','advance','650','penalty','0','method',(select id from public.payment_methods where name='Cash'),'reason','QA historical receipt')) from qa_state where key='loan2';
select is((select expected_cash from public.lp_financial_summary),8991::numeric,'cash includes receipt on original effective date');
select is((select unrecognized_advance from public.lp_financial_summary),666::numeric,'all future reservations remain unrecognized before worker');
reset role;
select is(loan_pos_private.run_due_advances_worker(),2,'worker recognizes only two now-due installments');
select is(loan_pos_private.run_due_advances_worker(),0,'worker repeated run posts nothing');
set local role authenticated;
select is((select sum(recognized_amount) from public.advance_recognitions where loan_id=(select id from qa_state where key='loan2')),600::numeric,'eligible advances recognized precisely');
select is((select unrecognized_advance from public.lp_financial_summary),66::numeric,'remaining future credits retained');
select is((select sum(cash_delta) from public.financial_transactions where kind='advance_recognition'),0::numeric,'recognition has zero cash impact');
select is((select expected_cash from public.lp_financial_summary),8991::numeric,'recognition does not add cash again');
select is((select sum(loan_balance) from public.lp_loan_balances),1500::numeric,'both loan balances reconcile after recognition');
select is((select principal_recovered from public.lp_financial_summary),750::numeric,'principal split reconciles');
select is((select interest_recognized from public.lp_financial_summary),150::numeric,'interest recognized only when applied');
select is((select actual_profit from public.lp_financial_summary),175::numeric,'profit includes penalty separately');
select is((select consistency_difference from public.lp_financial_summary),0::numeric,'cash accounting identity balances');
select is((select count(*) from public.lp_source_checks where expected_cash<>ledger_cash or regular_difference<>0 or advance_difference<>0 or penalty_difference<>0),0::bigint,'all source postings reconcile');
select is((select count(*) from public.advance_recognitions r join public.installments i on i.id=r.installment_id where r.effective_date<i.due_date),0::bigint,'no ordinary advance recognized before due date');

-- Recheck non-owner privacy using real populated data, not an empty database.
do $$ begin perform set_config('request.jwt.claim.sub','a1100000-0000-4000-8000-000000000002',true);end $$;
select ok(not public.lp_is_owner(),'other authenticated user is not authorized');
select is((select count(*) from public.borrowers),0::bigint,'non-owner sees no borrowers');
select is((select count(*) from public.payments),0::bigint,'non-owner sees no payments');
select is((select count(*) from public.financial_transactions),0::bigint,'non-owner sees no ledger');
select is((select count(*) from public.lp_source_checks),0::bigint,'non-owner sees no source checks');
select is((select count(*) from public.lp_financial_summary),0::bigint,'non-owner sees no financial aggregate');
select throws_ok($$select public.lp_workspace_snapshot()$$,'42501','Owner access required','non-owner snapshot rejected');
select throws_ok($$select public.lp_commit_command('record_payment','{}',gen_random_uuid(),'bad',true)$$,'42501','Owner access required','non-owner commit rejected');
reset role;
set constraints all immediate;
select pass('deferred financial constraints hold after all QA operations');
select * from finish();
rollback;
