import { parseSnapshot, tableNames, type Snapshot } from '../../src/features/database/live/live-api'

export const OWNER='00000000-0000-4000-8000-000000000001'
export const BORROWER='00000000-0000-4000-8000-000000000002'
export const LOAN='00000000-0000-4000-8000-000000000003'
export const BORROWER2='00000000-0000-4000-8000-000000000004'
export const DRAFT='00000000-0000-4000-8000-000000000005'
export const INSTALLMENT='00000000-0000-4000-8000-000000000006'

export function fixture():Snapshot {
  const s=parseSnapshot({
    ...Object.fromEntries(tableNames.map(table=>[table,[]])),
    today:'2026-12-29',revision:'revision-1',
    lp_financial_summary:[{
      expected_cash:'9400.00',initial_capital:'10000.00',additional_capital:'0.00',net_capital:'10000.00',lifetime_invested:'10000.00',
      principal_recovered:'200.00',outstanding_principal:'800.00',actual_profit:'50.00',projected_profit:'150.00',
      undistributed_profit:'50.00',unrecognized_advance:'150.00',consistency_difference:'0.00',penalties:'0.00',
    }],
  })
  const a={id:BORROWER,reference:'BR-TEST-1',full_name:'Fictional Owner Test Borrower',contact_number:'09170000000',address:'Test address',remarks:'Original note',created_at:'2026-12-01',status:'active'}
  const b={id:BORROWER2,reference:'BR-TEST-2',full_name:'Archived Test Borrower',status:'archived'}
  s.borrowers.push(a,b)
  const released={id:LOAN,reference:'LN-TEST-1',borrower_id:BORROWER,status:'active',release_date:'2026-12-01',first_due_date:'2026-12-22',maturity_date:'2027-01-05',principal:'1000.00',agreed_interest:'100.00',agreed_payable:'1100.00'}
  const draft={id:DRAFT,reference:'LN-TEST-2',borrower_id:BORROWER,status:'pending',release_date:null}
  s.loans.push(released,draft)
  s.lp_loan_balances.push({...released,display_status:'overdue',loan_balance:'850.00',interest_remaining:'50.00',principal_remaining:'800.00',unrecognized_advance:'150.00'}, {...draft,display_status:'pending',loan_balance:'0.00'})
  const base={loan_id:LOAN,principal_waived:'0.00',interest_waived:'0.00',penalty_assessed:'0.00',penalty_paid:'0.00'}
  s.installments.push(
    {...base,id:INSTALLMENT,sequence_no:1,due_date:'2026-12-22',scheduled_amount:'550.00',principal_paid:'200.00',interest_paid:'50.00',remaining_amount:'300.00'},
    {...base,id:'due-today',sequence_no:2,due_date:s.today,scheduled_amount:'550.00',principal_paid:'0.00',interest_paid:'0.00',remaining_amount:'550.00'},
    {...base,id:'draft-installment',loan_id:DRAFT,sequence_no:1,due_date:s.today,scheduled_amount:'99.00',principal_paid:'0.00',interest_paid:'0.00',remaining_amount:'99.00'},
  )
  s.financial_transactions.push(
    {id:'capital',kind:'initial_capital',effective_date:'2026-12-01',cash_delta:'10000.00'},
    {id:'release',kind:'loan_disbursement',effective_date:'2026-12-01',cash_delta:'-1000.00'},
    {id:'payment',kind:'payment_received',effective_date:'2026-12-22',cash_delta:'400.00'},
    {id:'recognition',kind:'advance_recognition',effective_date:s.today,cash_delta:'0.00'},
  )
  s.financial_transaction_items.push({transaction_id:'capital',component:'initialCapital',amount:'10000.00'},{transaction_id:'release',component:'principalDisbursed',amount:'1000.00'},{transaction_id:'payment',component:'principalRecovered',amount:'200.00'},{transaction_id:'payment',component:'interestRecognized',amount:'50.00'},{transaction_id:'payment',component:'advanceReceived',amount:'150.00'})
  s.settings.push({key:'date_format',value:'DD/MM/YYYY'},{key:'default_monthly_rate',value:10})
  s.payment_methods.push({id:'cash-method',name:'Cash',active:true})
  return s
}
