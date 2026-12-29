import { describe, expect, it } from 'vitest'
import { fixture, BORROWER, BORROWER2, LOAN, DRAFT, INSTALLMENT } from '../fixtures/phase10-snapshot'
import { amount, borrowerDirectory, borrowerSummary, calendar, cents, commandDefaults, dashboardData, dateShift, decimal, inPeriod, ledgerCharts, ledgerPeriod, operationFor, periodBounds, resolveId, schedules, snapshotDateFormat, sourceFaults } from '../../src/features/database/integration/live-model'
import { buildArgs, commands, initialValues } from '../../src/features/database/live/live-commands'

describe('Phase 10 database read projections',()=>{
  it('maintains exact centavo precision',()=>expect(decimal(cents('0.10')+cents('0.20'))).toBe('0.30'))
  it('supports signed ledger amounts',()=>expect(decimal(cents('-1.01'))).toBe('-1.01'))
  it('rejects non-centavo amounts',()=>expect(()=>cents('1.001')).toThrow())
  it('rejects missing or malformed financial values',()=>expect(()=>cents(undefined)).toThrow())
  it('rejects amounts beyond safe display precision',()=>expect(()=>amount(BigInt(Number.MAX_SAFE_INTEGER)+1n)).toThrow())
  it('uses database balances rather than pending drafts',()=>{
    const data=dashboardData(fixture())
    expect(data.summary.outstandingReceivables).toBe(850)
    expect(data.summary.activeLoans).toBe(1)
    expect(data.summary.availableFunds).toBe(9400)
  })
  it('filters pending loan schedules out of collections',()=>expect(schedules(fixture()).map(r=>r.id)).toEqual([INSTALLMENT,'due-today']))
  it('distinguishes overdue partial from due today',()=>expect(schedules(fixture()).map(r=>r.status)).toEqual(['Overdue–Partial','Due Today']))
  it('does not treat waived principal as credited cash',()=>{
    const s=fixture();s.loans[0].status='settled_early';s.installments[0].principal_waived='300.00';s.installments[0].remaining_amount='0.00'
    expect(schedules(s)[0]).toMatchObject({credited:'250.00',waived:'300.00',status:'Closed by Settlement'})
  })
  it('uses unwaived installment expected values and recognized credits for chart cohorts',()=>{
    const data=dashboardData(fixture());expect(data.collectionChart['This Month']).toEqual([{label:'2026-12-22',expected:550,actual:250},{label:'2026-12-29',expected:550,actual:0}])
  })
  it('includes current unpaid due date in the calendar without draft schedules',()=>expect(calendar(fixture()).find(d=>d.isToday)?.expectedAmount).toBe(550))
  it('counts archived borrowers independently',()=>expect(borrowerSummary(fixture())).toEqual({totalBorrowers:1,withActiveLoans:1,noActiveLoans:0,archivedBorrowers:1}))
  it('separates outstanding balances and active accounts in the directory',()=>expect(borrowerDirectory(fixture())[0]).toMatchObject({outstanding:'850.00',active_count:1,loan_count:1}))
  it('flags unresolved source discrepancies',()=>{
    const s=fixture();s.lp_source_checks.push({expected_cash:'10',ledger_cash:'9',regular_difference:'0',advance_difference:'0',penalty_difference:'0'})
    expect(sourceFaults(s)).toHaveLength(1)
    expect(dashboardData(s).warnings.some(w=>w.id==='ledger')).toBe(true)
  })
  it('does not mutate the source snapshot',()=>{
    const s=fixture();const before=JSON.stringify(s);dashboardData(s);borrowerDirectory(s);calendar(s);expect(JSON.stringify(s)).toBe(before)
  })
  it('uses the database date format instead of demo settings',()=>expect(snapshotDateFormat(fixture())).toBe('DD/MM/YYYY'))
})

describe('Phase 10 date filters and signed ledger reports',()=>{
  it('uses Philippine date supplied by the server',()=>expect(periodBounds('2026-12-29','Today')).toEqual(['2026-12-29','2026-12-29']))
  it('handles a week spanning a year boundary',()=>expect(periodBounds('2026-12-29','This Week')).toEqual(['2026-12-28','2027-01-03']))
  it('handles the previous month across a year boundary',()=>expect(periodBounds('2027-01-02','Last Month')).toEqual(['2026-12-01','2026-12-31']))
  it('clips chart values to the actual report range',()=>{
    const charts=ledgerCharts(fixture(),['2026-12-22','2026-12-22'])
    expect(charts[0].series[0].values).toEqual([{month:'2026-12',amount:40000}])
    expect(charts[0].series[1].values).toEqual([{month:'2026-12',amount:0}])
    expect(charts[1].series[0].values).toEqual([{month:'2026-12',amount:5000}])
  })
  it('handles a leap-year month',()=>expect(periodBounds('2028-02-20','This Month')).toEqual(['2028-02-01','2028-02-29']))
  it('handles date shifts without browser timezone',()=>expect(dateShift('2026-12-31',1)).toBe('2027-01-01'))
  it('includes both date boundaries',()=>expect(inPeriod('2026-12-29',['2026-12-29','2026-12-29'])).toBe(true))
  it('excludes future transactions even in all time',()=>{
    const s=fixture();s.financial_transactions.push({id:'future',kind:'payment_received',effective_date:'2027-01-01',cash_delta:'100.00'})
    expect(ledgerPeriod(s,['','']).collections).toBe(40000n)
  })
  it('does not count advance recognition as additional cash',()=>expect(ledgerPeriod(fixture(),['2026-12-29','2026-12-29']).collections).toBe(0n))
  it('recognizes actual profit only from signed ledger components',()=>expect(ledgerPeriod(fixture(),['','']).actualProfit).toBe(5000n))
  it('subtracts full refunds from cash collections',()=>{
    const s=fixture();s.financial_transactions.push({id:'refund',kind:'payment_refund',effective_date:s.today,cash_delta:'-400.00',reverses_id:'payment'})
    expect(ledgerPeriod(s,['','']).collections).toBe(0n)
  })
  it('subtracts a bookkeeping reversal without inventing cash',()=>{
    const s=fixture();s.financial_transactions.push({id:'reverse',kind:'reversal',effective_date:'2026-12-22',cash_delta:'-400.00',reverses_id:'payment'})
    expect(ledgerPeriod(s,['','']).collections).toBe(0n)
  })
  it('keeps cash inflows, outflows and net distinct',()=>{
    const l=ledgerPeriod(fixture(),['','']);expect([l.cashIn,l.cashOut,l.netCash]).toEqual([1040000n,100000n,940000n])
  })
})

describe('Phase 10 existing links and safe form prefills',()=>{
  it('maps dashboard quick action query parameters',()=>expect([operationFor('Borrowers','add'),operationFor('Loans','create'),operationFor('Payments','record'),operationFor('Capital & Cash Flow','record')]).toEqual(['register_borrower','create_loan','record_payment','record_finance']))
  it('resolves a displayed loan reference to a UUID',()=>expect(resolveId(fixture().loans,'LN-TEST-1')).toBe(LOAN))
  it('rejects references not present in the snapshot',()=>expect(resolveId(fixture().loans,'LN-NOT-FOUND')).toBeUndefined())
  it('prefills a payment only with released eligible loans',()=>{
    const s=fixture();const command=commands('Payments',s)[0]
    expect(commandDefaults(command,s,new URLSearchParams('loan=LN-TEST-1'))).toMatchObject({loan:LOAN})
    expect(commandDefaults(command,s,new URLSearchParams({loan:DRAFT}))).not.toHaveProperty('loan')
  })
  it('populates all existing details before editing a borrower',()=>{
    const s=fixture();const command=commands('Borrowers',s)[1]
    expect(commandDefaults(command,s,new URLSearchParams({borrower:BORROWER}))).toMatchObject({borrower:BORROWER,name:'Fictional Owner Test Borrower',contact:'09170000000',address:'Test address',remarks:'Original note'})
  })
  it('prefills restore rather than archive for archived borrowers',()=>{
    const s=fixture();expect(commandDefaults(commands('Borrowers',s)[2],s,new URLSearchParams({borrower:BORROWER2}))).toEqual({borrower:BORROWER2,archive:'false'})
  })
  it('prefills an existing payment method without renaming it',()=>{
    const s=fixture(),cmd=commands('Settings',s).find(x=>x.name==='payment_method')!
    expect(commandDefaults(cmd,s,new URLSearchParams({method:'cash-method'}))).toEqual({method:'cash-method',name:'Cash',active:'true'})
  })
  it('builds the same Phase 9 RPC arguments after prefilling',()=>{
    const s=fixture(),cmd=commands('Payments',s)[0]
    const args=buildArgs(cmd,{...initialValues(cmd),...commandDefaults(cmd,s,new URLSearchParams({loan:LOAN})),regular:'100.25',method:'cash-method'})
    expect(args).toMatchObject({loan:LOAN,regular:'100.25',advance:'0.00',penalty:'0.00',date:s.today})
    expect(args).not.toHaveProperty('installment')
  })
})
