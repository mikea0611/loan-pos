-- Loan POS Phase 7: 36 approved logical tables. Apply to an empty Loan POS database.
-- No DROP, no demo/legacy financial seed, no automatic assignment of the owner.
begin;
create schema loan_pos_private;
revoke all on schema loan_pos_private from public, anon, authenticated;
create table loan_pos_private.owner_access (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete restrict,
  configured_at timestamptz not null default now()
);
create table loan_pos_private.reference_counters (
  prefix text primary key check (prefix in ('BR','LN','PAY','RCP','STL','TXN','REC','REM','IMP','BKP','RST','ACT')),
  last_number bigint not null default 0 check (last_number>=0)
);
insert into loan_pos_private.reference_counters(prefix)
select unnest(array['BR','LN','PAY','RCP','STL','TXN','REC','REM','IMP','BKP','RST','ACT']);
create function loan_pos_private.next_reference(p_prefix text) returns text
language plpgsql set search_path='' as $$
declare n bigint;
begin
  update loan_pos_private.reference_counters set last_number=last_number+1
  where prefix=p_prefix returning last_number into n;
  if n is null then raise exception 'Unknown reference prefix'; end if;
  return p_prefix||'-'||lpad(n::text,greatest(4,length(n::text)),'0');
end $$;
create table loan_pos_private.operation_requests (
  request_id uuid primary key,
  operation text not null,
  payload jsonb not null,
  result_id uuid,
  actor_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create function public.lp_is_owner() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from loan_pos_private.owner_access where user_id=(select auth.uid()))
$$;

create table public.borrowers (
 id uuid primary key default gen_random_uuid(),
 reference text not null unique default loan_pos_private.next_reference('BR'),
 full_name text not null check (length(btrim(full_name)) between 1 and 200),
 contact_number text, address text, remarks text,
 status text not null default 'active' check(status in ('active','archived')),
 archived_at timestamptz, archive_reason text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check ((status='active' and archived_at is null and archive_reason is null) or
        (status='archived' and archived_at is not null and coalesce(length(btrim(archive_reason)),0)>0))
);
create table public.borrower_documents (
 id uuid primary key default gen_random_uuid(), borrower_id uuid not null references public.borrowers(id),
 document_type text not null, file_name text not null, storage_path text not null unique,
 mime_type text not null check(mime_type in ('image/png','image/jpeg','application/pdf')),
 size_bytes bigint not null check(size_bytes between 1 and 5242880),
 is_active boolean not null default true, remarks text, created_at timestamptz not null default now()
);
create table public.loans (
 id uuid primary key default gen_random_uuid(), reference text not null unique default loan_pos_private.next_reference('LN'),
 borrower_id uuid not null references public.borrowers(id),
 principal numeric(14,2) not null check(principal>0), agreed_interest numeric(14,2) not null check(agreed_interest>=0),
 agreed_payable numeric(14,2) generated always as (principal+agreed_interest) stored,
 term_mode text not null check(term_mode in ('monthly','custom-weekly')),
 term_months integer, installment_count integer not null check(installment_count between 1 and 5200),
 monthly_interest_rate numeric(10,4) check(monthly_interest_rate>=0),
 proposed_release_date date not null, first_due_date date not null, maturity_date date not null,
 release_date date, closed_at timestamptz, remarks text,
 status text not null default 'pending' check(status in ('pending','active','completed','settled_early','cancelled')),
 created_at timestamptz not null default now(),
 check (first_due_date>proposed_release_date and maturity_date>=first_due_date),
 check ((term_mode='monthly' and term_months is not null and term_months>0 and installment_count=term_months*4 and monthly_interest_rate is not null)
    or (term_mode='custom-weekly' and term_months is null and monthly_interest_rate is null)),
 check ((status in ('pending','cancelled') and release_date is null) or
    (status in ('active','completed','settled_early') and release_date is not null)),
 check (status not in ('completed','settled_early','cancelled') or closed_at is not null)
);
create table public.installments (
 id uuid primary key default gen_random_uuid(), loan_id uuid not null references public.loans(id),
 sequence_no integer not null check(sequence_no>0), due_date date not null,
 principal_due numeric(14,2) not null check(principal_due>=0), interest_due numeric(14,2) not null check(interest_due>=0),
 scheduled_amount numeric(14,2) generated always as (principal_due+interest_due) stored,
 principal_paid numeric(14,2) not null default 0 check(principal_paid>=0),
 interest_paid numeric(14,2) not null default 0 check(interest_paid>=0),
 principal_waived numeric(14,2) not null default 0 check(principal_waived>=0),
 interest_waived numeric(14,2) not null default 0 check(interest_waived>=0),
 penalty_assessed numeric(14,2) not null default 0 check(penalty_assessed>=0),
 penalty_paid numeric(14,2) not null default 0 check(penalty_paid>=0),
 remaining_amount numeric(14,2) generated always as
 (principal_due+interest_due-principal_paid-interest_paid-principal_waived-interest_waived) stored,
 unique(loan_id,sequence_no), unique(id,loan_id),
 check(principal_due+interest_due>0), check(principal_paid+principal_waived<=principal_due),
 check(interest_paid+interest_waived<=interest_due), check(penalty_paid<=penalty_assessed)
);
create table public.payment_methods (
 id uuid primary key default gen_random_uuid(), name text not null check(length(btrim(name)) between 1 and 60),
 active boolean not null default true, created_at timestamptz not null default now()
);
create unique index lp_payment_method_name on public.payment_methods(lower(btrim(name)));
insert into public.payment_methods(name) values ('Cash'),('GCash'),('Bank Transfer'),('Other');
create table public.payments (
 id uuid primary key default gen_random_uuid(), reference text not null unique default loan_pos_private.next_reference('PAY'),
 loan_id uuid not null references public.loans(id), payment_date date not null,
 regular_amount numeric(14,2) not null default 0 check(regular_amount>=0),
 advance_amount numeric(14,2) not null default 0 check(advance_amount>=0),
 penalty_amount numeric(14,2) not null default 0 check(penalty_amount>=0),
 settlement_amount numeric(14,2) not null default 0 check(settlement_amount>=0),
 total_received numeric(14,2) generated always as (regular_amount+advance_amount+penalty_amount+settlement_amount) stored,
 payment_method_id uuid references public.payment_methods(id), method_label text not null check(length(btrim(method_label)) between 1 and 60),
 external_reference text, reason text, status text not null default 'recorded' check(status in ('recorded','superseded','voided')),
 replaces_payment_id uuid unique references public.payments(id),
 created_at timestamptz not null default now(),
 unique(id,loan_id), check(regular_amount+advance_amount+penalty_amount+settlement_amount>0),
 check(replaces_payment_id is distinct from id)
);
create table public.payment_allocations (
 id uuid primary key default gen_random_uuid(),
 payment_id uuid not null, loan_id uuid not null, installment_id uuid not null,
 principal_amount numeric(14,2) not null default 0 check(principal_amount>=0),
 interest_amount numeric(14,2) not null default 0 check(interest_amount>=0),
 penalty_amount numeric(14,2) not null default 0 check(penalty_amount>=0),
 created_at timestamptz not null default now(),
 foreign key(payment_id,loan_id) references public.payments(id,loan_id),
 foreign key(installment_id,loan_id) references public.installments(id,loan_id),
 unique(payment_id,installment_id), check(principal_amount+interest_amount+penalty_amount>0)
);
create table public.advance_allocations (
 id uuid primary key default gen_random_uuid(), payment_id uuid not null, loan_id uuid not null, installment_id uuid not null,
 amount numeric(14,2) not null check(amount>0), allocated_at timestamptz not null default now(),
 foreign key(payment_id,loan_id) references public.payments(id,loan_id),
 foreign key(installment_id,loan_id) references public.installments(id,loan_id),
 unique(payment_id,installment_id), unique(id,loan_id,installment_id)
);
create table public.advance_recognitions (
 id uuid primary key default gen_random_uuid(), advance_allocation_id uuid not null, loan_id uuid not null, installment_id uuid not null,
 effective_date date not null, principal_amount numeric(14,2) not null check(principal_amount>=0),
 interest_amount numeric(14,2) not null check(interest_amount>=0),
 recognized_amount numeric(14,2) generated always as (principal_amount+interest_amount) stored,
 recognized_at timestamptz not null default now(),
 foreign key(advance_allocation_id,loan_id,installment_id) references public.advance_allocations(id,loan_id,installment_id),
 check(principal_amount+interest_amount>0)
);
create table public.payment_adjustments (
 id uuid primary key default gen_random_uuid(), payment_id uuid not null references public.payments(id),
 replacement_payment_id uuid references public.payments(id), adjustment_type text not null check(adjustment_type in ('correction','void','refund','allocation_adjustment','recognition_reversal')),
 reason text not null check(length(btrim(reason))>0), effective_date date not null, actual_refund numeric(14,2) not null default 0 check(actual_refund>=0),
 created_at timestamptz not null default now(), check(replacement_payment_id is distinct from payment_id)
);
create table public.payment_adjustment_items (
 id uuid primary key default gen_random_uuid(), adjustment_id uuid not null references public.payment_adjustments(id),
 payment_allocation_id uuid references public.payment_allocations(id), advance_allocation_id uuid references public.advance_allocations(id),
 advance_recognition_id uuid references public.advance_recognitions(id),
 component text not null check(component in ('principal','interest','advance','penalty','settlement')),
 signed_amount numeric(14,2) not null check(signed_amount<>0),
 check(num_nonnulls(payment_allocation_id,advance_allocation_id,advance_recognition_id)<=1)
);
create table public.payment_receipts (
 id uuid primary key default gen_random_uuid(), reference text not null unique default loan_pos_private.next_reference('RCP'),
 payment_id uuid not null unique references public.payments(id),
 issuance_snapshot jsonb not null check(jsonb_typeof(issuance_snapshot)='object'),
 status text not null default 'issued' check(status in ('issued','superseded','voided')),
 pdf_path text, image_path text, issued_at timestamptz not null default now()
);
create table public.early_settlements (
 id uuid primary key default gen_random_uuid(), reference text not null unique default loan_pos_private.next_reference('STL'),
 loan_id uuid not null references public.loans(id), settlement_date date not null,
 principal_before numeric(14,2) not null check(principal_before>=0), interest_before numeric(14,2) not null check(interest_before>=0),
 principal_waiver numeric(14,2) not null check(principal_waiver between 0 and principal_before),
 interest_waiver numeric(14,2) not null check(interest_waiver between 0 and interest_before),
 advance_applied numeric(14,2) not null default 0 check(advance_applied>=0),
 cash_required numeric(14,2) not null check(cash_required>=0),
 penalty_due numeric(14,2) not null default 0 check(penalty_due>=0),
 payment_id uuid unique references public.payments(id), reason text not null check(length(btrim(reason))>0),
 status text not null default 'pending' check(status in ('pending','completed','cancelled','reversed')),
 acknowledgment_snapshot jsonb, image_path text, pdf_path text, created_at timestamptz not null default now(), completed_at timestamptz,
 check(principal_before+interest_before-principal_waiver-interest_waiver-advance_applied+penalty_due=cash_required),
 check(status<>'completed' or (completed_at is not null and acknowledgment_snapshot is not null and (cash_required=0 or payment_id is not null)))
);
create unique index lp_one_pending_settlement on public.early_settlements(loan_id) where status='pending';
create table public.settlement_items (
 id uuid primary key default gen_random_uuid(), settlement_id uuid not null references public.early_settlements(id),
 installment_id uuid not null references public.installments(id),
 principal_waived numeric(14,2) not null default 0 check(principal_waived>=0),
 interest_waived numeric(14,2) not null default 0 check(interest_waived>=0),
 principal_paid numeric(14,2) not null default 0 check(principal_paid>=0),
 interest_paid numeric(14,2) not null default 0 check(interest_paid>=0),
 unique(settlement_id,installment_id)
);
create table public.settlement_adjustments (
 id uuid primary key default gen_random_uuid(), settlement_id uuid not null references public.early_settlements(id),
 reason text not null check(length(btrim(reason))>0), review_snapshot jsonb not null, effective_date date not null,
 created_at timestamptz not null default now()
);
create table public.expense_categories (
 id uuid primary key default gen_random_uuid(), name text not null check(length(btrim(name)) between 1 and 100),
 active boolean not null default true
);
create unique index lp_category_name on public.expense_categories(lower(btrim(name)));
insert into public.expense_categories(name) values ('Transportation'),('Office Supplies'),('Utilities'),('Communication'),('Bank Fees'),('Other');
create table public.financial_transactions (
 id uuid primary key default gen_random_uuid(), reference text not null unique default loan_pos_private.next_reference('TXN'),
 ledger_order bigint generated always as identity unique,
 kind text not null check(kind in ('initial_capital','additional_capital','capital_withdrawal','profit_withdrawal','loan_disbursement','payment_received','advance_recognition','expense','salary','missing_funds','missing_funds_recovery','verified_excess','settlement_waiver','payment_refund','reversal')),
 effective_date date not null, cash_delta numeric(14,2) not null,
 source_type text not null check(source_type in ('manual','loan','payment','advance','settlement','reconciliation','adjustment')),
 source_id uuid, description text not null, reason text,
 expense_category_id uuid references public.expense_categories(id), recipient_name text, salary_period text,
 related_loss_id uuid references public.financial_transactions(id),
 reverses_id uuid unique references public.financial_transactions(id),
 created_at timestamptz not null default now(),
 check(kind<>'salary' or coalesce(length(btrim(recipient_name)),0)>0),
 check(kind<>'expense' or expense_category_id is not null),
 check(kind<>'missing_funds_recovery' or related_loss_id is not null),
 check((kind='reversal')=(reverses_id is not null)),
 check(reverses_id is distinct from id)
);
create unique index lp_financial_source_once on public.financial_transactions(source_type,source_id,kind) where source_id is not null and source_type<>'manual';
create table public.financial_transaction_items (
 id uuid primary key default gen_random_uuid(), transaction_id uuid not null references public.financial_transactions(id),
 component text not null check(component in ('initialCapital','additionalCapital','capitalWithdrawn','principalDisbursed','principalRecovered','interestRecognized','penaltyReceived','advanceReceived','advanceRecognized','expense','salary','missingLoss','missingRecovered','profitWithdrawn','verifiedCashAdjustment','principalWaived','interestWaived')),
 amount numeric(14,2) not null check(amount<>0),
 unique(transaction_id,component)
);
create table public.financial_adjustments (
 id uuid primary key default gen_random_uuid(), original_transaction_id uuid not null unique references public.financial_transactions(id),
 reversal_transaction_id uuid not null unique references public.financial_transactions(id),
 replacement_transaction_id uuid references public.financial_transactions(id),
 reason text not null check(length(btrim(reason))>0), created_at timestamptz not null default now()
);
create table public.financial_documents (
 id uuid primary key default gen_random_uuid(), transaction_id uuid not null references public.financial_transactions(id),
 file_name text not null, storage_path text not null unique, mime_type text not null,
 size_bytes bigint not null check(size_bytes between 1 and 5242880), created_at timestamptz not null default now()
);
create table public.reconciliations (
 id uuid primary key default gen_random_uuid(), reference text not null unique default loan_pos_private.next_reference('REC'),
 count_date date not null, ledger_cutoff bigint not null check(ledger_cutoff>=0),
 expected_cash numeric(14,2) not null, actual_cash numeric(14,2) not null check(actual_cash>=0),
 discrepancy numeric(14,2) generated always as (actual_cash-expected_cash) stored,
 related_count_id uuid references public.reconciliations(id), replaces_count_id uuid unique references public.reconciliations(id),
 reason text, status text not null default 'recorded' check(status in ('recorded','superseded','voided')),
 created_at timestamptz not null default now(), check(related_count_id is distinct from id), check(replaces_count_id is distinct from id)
);
create table public.reconciliation_count_items (
 id uuid primary key default gen_random_uuid(), reconciliation_id uuid not null references public.reconciliations(id),
 label text not null, amount numeric(14,2) not null check(amount>=0)
);
create table public.reconciliation_resolutions (
 id uuid primary key default gen_random_uuid(), reconciliation_id uuid not null references public.reconciliations(id),
 transaction_id uuid not null unique references public.financial_transactions(id),
 resolution_type text not null check(resolution_type in ('missing_funds','verified_excess')),
 amount numeric(14,2) not null check(amount>0), reason text not null check(length(btrim(reason))>0),
 effective_date date not null, created_at timestamptz not null default now()
);
create table public.reconciliation_adjustments (
 id uuid primary key default gen_random_uuid(), reconciliation_id uuid not null references public.reconciliations(id),
 replacement_id uuid references public.reconciliations(id), action text not null check(action in ('correction','void')),
 reason text not null check(length(btrim(reason))>0), review_snapshot jsonb not null, created_at timestamptz not null default now()
);
create table public.settings (
 key text primary key, value jsonb not null, updated_at timestamptz not null default now()
);
insert into public.settings(key,value) values
 ('currency','"PHP"'),('timezone','"Asia/Manila"'),('date_format','"MMM D, YYYY"'),
 ('default_monthly_rate','10'),('allow_manual_method','true');
create table public.setting_changes (
 id uuid primary key default gen_random_uuid(), setting_key text not null references public.settings(key),
 previous_value jsonb not null, new_value jsonb not null, reason text, changed_at timestamptz not null default now()
);
create table public.notification_preferences (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default true, due_today boolean not null default true, upcoming boolean not null default true,
 overdue boolean not null default true, reminders boolean not null default true, financial boolean not null default true,
 reconciliation boolean not null default true, lead_days integer not null default 3 check(lead_days between 0 and 30)
);
insert into public.notification_preferences default values;
create table public.notifications (
 id uuid primary key default gen_random_uuid(), dedup_key text not null unique, category text not null,
 title text not null, message text not null, source_id uuid, read_at timestamptz, created_at timestamptz not null default now()
);
create table public.reminders (
 id uuid primary key default gen_random_uuid(), reference text not null unique default loan_pos_private.next_reference('REM'),
 borrower_id uuid not null references public.borrowers(id), loan_id uuid references public.loans(id), installment_id uuid references public.installments(id),
 reminder_date date not null, method text not null, message text not null,
 status text not null default 'pending' check(status in ('pending','sent','completed','cancelled')),
 follow_up_notes jsonb not null default '[]'::jsonb check(jsonb_typeof(follow_up_notes)='array'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.import_batches (
 id uuid primary key default gen_random_uuid(), reference text not null unique default loan_pos_private.next_reference('IMP'),
 file_name text not null, storage_path text not null unique, sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 sheet_name text, mapping jsonb not null default '{}', status text not null default 'staged' check(status in ('staged','reviewed','committed','rejected')),
 created_at timestamptz not null default now()
);
create table public.import_records (
 id uuid primary key default gen_random_uuid(), batch_id uuid not null references public.import_batches(id),
 sheet_name text not null, row_number integer not null check(row_number>0), raw_cells jsonb not null,
 mapped_values jsonb, status text not null check(status in ('ready','review','invalid','committed')),
 unique(batch_id,sheet_name,row_number)
);
create table public.import_issues (
 id uuid primary key default gen_random_uuid(), import_record_id uuid not null references public.import_records(id),
 severity text not null check(severity in ('warning','error')), code text not null, description text not null,
 resolved_at timestamptz, resolution_reason text
);
create table public.legacy_excel_records (
 id uuid primary key default gen_random_uuid(), import_record_id uuid not null unique references public.import_records(id),
 immutable_snapshot jsonb not null, created_at timestamptz not null default now()
);
create table public.backup_records (
 id uuid primary key default gen_random_uuid(), reference text not null unique default loan_pos_private.next_reference('BKP'),
 storage_path text not null unique, sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 schema_version integer not null check(schema_version>0), created_at timestamptz not null default now()
);
create table public.restore_records (
 id uuid primary key default gen_random_uuid(), reference text not null unique default loan_pos_private.next_reference('RST'),
 backup_id uuid not null references public.backup_records(id), safety_backup_id uuid references public.backup_records(id),
 status text not null check(status in ('reviewed','completed','failed')), reason text not null, review_snapshot jsonb not null,
 created_at timestamptz not null default now(), check(status<>'completed' or safety_backup_id is not null)
);
create table public.activity_logs (
 id uuid primary key default gen_random_uuid(), reference text not null unique default loan_pos_private.next_reference('ACT'),
 actor_id uuid not null references auth.users(id), action text not null,
 entity_type text not null, entity_id uuid, detail jsonb not null default '{}', created_at timestamptz not null default now()
);
-- Foreign-key lookup indexes and historical ordering.
create index lp_loans_borrower on public.loans(borrower_id);
create index lp_installments_due on public.installments(loan_id,due_date,sequence_no);
create index lp_payments_loan_date on public.payments(loan_id,payment_date);
create index lp_regular_installment on public.payment_allocations(installment_id);
create index lp_advance_installment on public.advance_allocations(installment_id);
create index lp_recognition_allocation on public.advance_recognitions(advance_allocation_id);
create index lp_ledger_date on public.financial_transactions(effective_date,ledger_order);
create index lp_count_resolution on public.reconciliation_resolutions(reconciliation_id);
-- All 36 tables are protected independently. Authenticated browser clients have read-only access;
-- their write paths are authenticated, validated RPCs, not direct table DML.
do $$
declare t text;
begin
 foreach t in array array['borrowers','borrower_documents','loans','installments','payments','payment_allocations','advance_allocations','advance_recognitions','payment_adjustments','payment_adjustment_items','payment_receipts','early_settlements','settlement_items','settlement_adjustments','financial_transactions','financial_transaction_items','financial_adjustments','expense_categories','financial_documents','reconciliations','reconciliation_count_items','reconciliation_resolutions','reconciliation_adjustments','settings','setting_changes','payment_methods','notification_preferences','notifications','reminders','import_batches','import_records','import_issues','legacy_excel_records','backup_records','restore_records','activity_logs'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on table public.%I from public, anon, authenticated',t);
  execute format('grant select on table public.%I to authenticated',t);
  execute format('create policy lp_owner_select on public.%I for select to authenticated using ((select public.lp_is_owner()))',t);
 end loop;
end $$;
revoke all on function public.lp_is_owner() from public, anon, authenticated;
grant execute on function public.lp_is_owner() to authenticated;
revoke all on all tables in schema loan_pos_private from public, anon, authenticated;
revoke all on all functions in schema loan_pos_private from public, anon, authenticated;
-- The bucket exists for a later reviewed attachment workflow; no browser upload/download grants here.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('loan-pos-private','loan-pos-private',false,15728640,
 array['image/jpeg','image/png','application/pdf','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/json']);
commit;
