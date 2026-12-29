import { describe, it } from 'vitest'
import assert from 'node:assert/strict'
import type { FinanceState, ManualTransactionInput, ReconciliationInput } from '../../src/features/capital-cash-flow/types/finance.types'
import type { LoanAccount, LoanView } from '../../src/features/loans/types/loan.types'
import type { CollectionScheduleRecord } from '../../src/features/collections/types/collection.types'
import {
  adjustManual, cents, checkFinance, emptyFinance, legacyExcelChecker, recordManual, remainingLoss, summarizeFinance,
} from '../../src/features/capital-cash-flow/utils/finance-ledger.utils'
import {
  adjustCount, countStatus, currentCountBalance, recordCount, resolveCount, unresolvedAmount,
} from '../../src/features/capital-cash-flow/utils/reconciliation.utils'
import {
  recordDisbursement, recordReceiptCash, recordAdvanceRecognition, remainingPlannedInterest, splitRecognizedCredit, checkLinkedSources,
} from '../../src/features/capital-cash-flow/utils/loan-finance.utils'

const today = '2026-12-29'
const previous = '2026-12-28'
function input(patch: Partial<ManualTransactionInput> = {}): ManualTransactionInput {
  return {
    kind: 'Initial Capital', amount: 2000000, effectiveDate: today, description: '', reason: '',
    category: 'Transportation', recipient: '', salaryPeriod: '', attachment: null,
    relatedLossId: '', confirmed: true, investigated: false, ...patch,
  }
}
const funded = () => recordManual(emptyFinance(), input(), today)
function countInput(actualCash: number, patch: Partial<ReconciliationInput> = {}): ReconciliationInput {
  return { actualCash, effectiveDate: today, breakdown: [], reason: '', relatedCountId: '', confirmed: true, ...patch }
}
const account: LoanAccount = {
  id: 'loan-one', loanCode: 'LN-TEST', borrowerCode: 'BR-TEST', status: 'Active',
  source: 'new-demo', terms: null, legacy: null, remarks: '', createdAt: null,
  releasedOn: previous, closedAt: null, activities: [],
  plan: {
    principal: 1000, agreedInterest: 200, agreedPayable: 1200, termLabel: '2 weeks',
    monthlyInterestRate: null, totalInstallments: 2, releaseDate: previous, firstDueDate: today,
    maturityDate: '2027-01-05', installments: [
      { installmentNumber: 1, dueDate: today, scheduledAmount: 600, principalAmount: 500, interestAmount: 100 },
      { installmentNumber: 2, dueDate: '2027-01-05', scheduledAmount: 600, principalAmount: 500, interestAmount: 100 },
    ],
  },
}
const schedules: CollectionScheduleRecord[] = account.plan!.installments.map((r) => ({
  id: 'inst-' + r.installmentNumber, installmentCode: 'LN-TEST-' + r.installmentNumber,
  borrowerCode: account.borrowerCode, borrowerName: 'Test Borrower', contactNumber: null,
  loanCode: account.loanCode, installmentNumber: r.installmentNumber, totalInstallments: 2,
  dueDate: r.dueDate, scheduledAmount: r.scheduledAmount, creditedAmount: 0,
  advanceApplied: 0, remainingAmount: r.scheduledAmount,
  status: r.installmentNumber === 1 ? 'Due Today' : 'Upcoming', paymentMethod: null,
}))
function credit(records: CollectionScheduleRecord[], amount: number, advance = 0) {
  return records.map((r) => r.installmentNumber === 1
    ? { ...r, creditedAmount: r.creditedAmount + amount, remainingAmount: r.remainingAmount - amount, advanceApplied: r.advanceApplied + advance }
    : r)
}
function released() {
  const initial = recordManual(emptyFinance(), input({ effectiveDate: previous, reason: 'Historical capital' }), today)
  return recordDisbursement(initial, account, false, '')
}
const receipt = (id: string, regularAmount: number, advanceAmount: number, penaltyAmount: number) => ({
  id, paymentCode: 'PAY-' + id, paymentDate: today, regularAmount, advanceAmount, penaltyAmount,
  cashReceived: regularAmount + advanceAmount + penaltyAmount,
})
const summary = (state: FinanceState) => summarizeFinance(state.ledger)

describe('Capital and cash ledger', () => {
  it('starts with zero balances and N/A recovery', () => {
    const s = summary(emptyFinance()); assert.equal(s.expectedCash, 0); assert.equal(s.cashRecoveryPercent, null)
  })
  it('accepts exact centavos and rejects invalid amounts', () => {
    assert.equal(cents('123.45'), 12345)
    for (const a of ['1.001','-1','NaN','',Infinity,0.001]) assert.throws(() => cents(a))
  })
  it('requires confirmation and historical reason, rejects future and invalid dates', () => {
    for (const patch of [{confirmed:false},{effectiveDate:previous},{effectiveDate:'2027-01-01'},{effectiveDate:'2026-02-30'}]) assert.throws(() => recordManual(emptyFinance(), input(patch), today))
  })
  it('records original and additional capital separately with sequential references', () => {
    const state = recordManual(funded(), input({kind:'Additional Capital',amount:500000}), today)
    assert.equal(summary(state).initialCapital,2000000); assert.equal(summary(state).investedCapital,2500000)
    assert.deepEqual(state.ledger.map((r)=>r.reference),['TXN-0001','TXN-0002'])
  })
  it('rejects repeated initial or additional before original contribution', () => {
    assert.throws(() => recordManual(funded(),input(),today))
    assert.throws(() => recordManual(emptyFinance(),input({kind:'Additional Capital'}),today))
  })
  it('capital withdrawal lowers cash and net capital but not lifetime recovery target', () => {
    const state=recordManual(funded(),input({kind:'Capital Withdrawal',amount:300000}),today)
    const s=summary(state); assert.equal(s.netCapital,1700000); assert.equal(s.investedCapital,2000000); assert.equal(s.cashRecoveryPercent,85)
  })
  it('rejects withdrawal beyond capital and cash', () => {
    assert.throws(()=>recordManual(funded(),input({kind:'Capital Withdrawal',amount:2000001}),today))
    assert.throws(()=>recordManual(released(),input({kind:'Capital Withdrawal',amount:2000000}),today))
  })
  it('prevents profit withdrawals from contributed capital', () => {
    assert.throws(()=>recordManual(funded(),input({kind:'Profit Withdrawal',amount:100}),today))
  })
  it('requires expense category and salary recipient', () => {
    assert.throws(()=>recordManual(funded(),input({kind:'Expense',category:''}),today))
    assert.throws(()=>recordManual(funded(),input({kind:'Salary',recipient:''}),today))
  })
  it('recognizes expenses and salaries as profit deductions, not capital withdrawals', () => {
    let state=recordManual(funded(),input({kind:'Expense',amount:15000}),today)
    state=recordManual(state,input({kind:'Salary',amount:25000,recipient:'Demo Employee'}),today)
    assert.equal(summary(state).actualProfit,-40000); assert.equal(summary(state).netCapital,2000000)
  })
  it('requires investigated missing funds and limits linked recovery', () => {
    assert.throws(()=>recordManual(funded(),input({kind:'Missing Funds',amount:1000}),today))
    let state=recordManual(funded(),input({kind:'Missing Funds',amount:1000,investigated:true,reason:'Confirmed cash loss'}),today)
    const loss=state.ledger[1].id
    state=recordManual(state,input({kind:'Missing Funds Recovery',amount:300,relatedLossId:loss,reason:'Recovered cash'}),today)
    assert.equal(remainingLoss(state.ledger,loss),700); assert.equal(summary(state).actualProfit,-700)
    assert.throws(()=>recordManual(state,input({kind:'Missing Funds Recovery',amount:701,relatedLossId:loss,reason:'Recovery'}),today))
  })
  it('preserves original entry with linked reversal and replacement', () => {
    const state=recordManual(funded(),input({kind:'Expense',amount:10000}),today)
    const original=state.ledger[1]
    const next=adjustManual(state,original.id,'Wrong amount',true,today,input({kind:'Expense',amount:20000}))
    assert.equal(next.ledger.length,4); assert.equal(next.ledger[1],original)
    assert.equal(next.ledger[2].reversesId,original.id); assert.equal(next.ledger[3].replacesId,original.id)
    assert.equal(summary(next).expense,20000); assert.equal(summary(state).expense,10000)
  })
  it('voiding reverses cash without deleting history and cannot be repeated', () => {
    const state=recordManual(funded(),input({kind:'Expense',amount:10000}),today)
    const next=adjustManual(state,state.ledger[1].id,'Duplicate entry',true,today)
    assert.equal(summary(next).expectedCash,2000000); assert.equal(next.ledger.length,3)
    assert.throws(()=>adjustManual(next,state.ledger[1].id,'Again',true,today))
  })
  it('blocks reversal of a confirmed loss with a linked recovery', () => {
    const state=recordManual(funded(),input({kind:'Missing Funds',amount:1000,investigated:true,reason:'Lost'}),today)
    const loss=state.ledger[1].id
    const next=recordManual(state,input({kind:'Missing Funds Recovery',amount:500,relatedLossId:loss,reason:'Recovered'}),today)
    assert.throws(()=>adjustManual(next,loss,'Incorrect loss',true,today))
  })
  it('preserves the exact original Excel checker formula in centavos', () => {
    assert.equal(legacyExcelChecker(1000,500,700,300,500),0)
    assert.equal(legacyExcelChecker(1000,501,700,300,500),1)
  })
  it('flags altered cash movements even when the underlying components are unchanged', () => {
    const state=funded(); assert.equal(checkFinance(state.ledger).balanced,true)
    assert.equal(checkFinance([{...state.ledger[0],cashDelta:1999999}]).balanced,false)
  })
})

describe('Automatic loan and payment cash integration',()=>{
  it('posts a single disbursement and leaves contribution target unchanged',()=>{
    const state=released(); assert.equal(summary(state).expectedCash,1900000); assert.equal(summary(state).outstandingPrincipal,100000)
    assert.equal(state.ledger[1].sourceReference,account.loanCode)
    assert.throws(()=>recordDisbursement(state,account,false,''))
  })
  it('requires explicit funding override and reports negative recovery',()=>{
    assert.throws(()=>recordDisbursement(emptyFinance(),account,false,''))
    assert.throws(()=>recordDisbursement(emptyFinance(),account,true,''))
    const start=recordManual(emptyFinance(),input({effectiveDate:previous,reason:'Test',amount:50000}),today)
    const state=recordDisbursement(start,account,true,'Approved funding override')
    assert.equal(summary(state).cashRecoveryPercent,-100); assert.equal(state.ledger[1].fundingOverride,true)
  })
  it('splits interest before principal across successive partial payments',()=>{
    const first=credit(schedules,50)
    assert.deepEqual(splitRecognizedCredit(account,schedules,first,50),[{kind:'interestRecognized',amount:5000}])
    assert.deepEqual(splitRecognizedCredit(account,first,credit(first,100),100),[{kind:'principalRecovered',amount:5000},{kind:'interestRecognized',amount:5000}])
  })
  it('posts one receipt and separates principal, interest, penalty and advance',()=>{
    const paid=credit(schedules,150)
    const state=recordReceiptCash(released(),account,schedules,paid,receipt('one',150,20,5))
    const s=summary(state)
    assert.equal(state.ledger.at(-1)?.cashDelta,17500); assert.equal(s.principalRecovered,5000)
    assert.equal(s.interestRecognized,10000); assert.equal(s.actualProfit,10500); assert.equal(s.unrecognizedAdvance,2000)
    assert.equal(checkFinance(state.ledger).balanced,true)
  })
  it('recognizes an advance without another cash inflow',()=>{
    const state=recordReceiptCash(released(),account,schedules,schedules,receipt('advance',0,200,0))
    const next=recordAdvanceRecognition(state,account,schedules,credit(schedules,200,200),200,today,'recognition-one')
    assert.equal(summary(next).expectedCash,summary(state).expectedCash); assert.equal(next.ledger.at(-1)?.cashDelta,0)
    assert.equal(summary(next).unrecognizedAdvance,0); assert.equal(summary(next).principalRecovered,10000)
    assert.equal(summary(next).actualProfit,10000)
  })
  it('rejects unbalanced amounts and duplicate receipt sources',()=>{
    const state=released()
    assert.throws(()=>recordReceiptCash(state,account,schedules,credit(schedules,150),receipt('bad',149,0,0)))
    const paid=recordReceiptCash(state,account,schedules,credit(schedules,50),receipt('one',50,0,0))
    assert.throws(()=>recordReceiptCash(paid,account,schedules,credit(schedules,50),receipt('one',50,0,0)))
  })
  it('does not invent a legacy principal or interest split',()=>{
    const legacy={...account,source:'legacy-demo' as const,plan:null}
    const state=recordReceiptCash(funded(),legacy,schedules,credit(schedules,50),receipt('legacy',50,0,0))
    assert.equal(summary(state).unclassifiedCredit,5000); assert.equal(summary(state).principalRecovered,0)
    assert.equal(summary(state).actualProfit,0)
  })
  it('allows withdrawals of actual profit only and calculates projected profit separately',()=>{
    const paid=credit(schedules,200)
    const state=recordReceiptCash(released(),account,schedules,paid,receipt('one',200,0,0))
    const view={...account} as LoanView
    const future=remainingPlannedInterest([view],paid)
    assert.equal(future,10000); assert.equal(summarizeFinance(state.ledger,future).projectedProfit,20000)
    assert.throws(()=>recordManual(state,input({kind:'Profit Withdrawal',amount:10001}),today))
    const next=recordManual(state,input({kind:'Profit Withdrawal',amount:10000}),today)
    assert.equal(summary(next).undistributedProfit,0)
  })
  it('cross-checks the loan release, received payment and unapplied advance against their source records',()=>{
    const transaction = receipt('one', 0, 100, 0)
    const state = recordReceiptCash(released(),account,schedules,schedules,transaction)
    const view = {...account,principal:1000} as LoanView
    assert.equal(checkLinkedSources(state,[view],[transaction],[{balance:100}]).balanced,true)
    assert.equal(checkLinkedSources(state,[view],[transaction],[{balance:99.99}]).balanced,false)
    assert.equal(checkLinkedSources(state,[view],[],[{balance:100}]).receiptMatches,false)
  })
  it('blocks manual void of automatic ledger records',()=>{
    const state=released(); assert.throws(()=>adjustManual(state,state.ledger[1].id,'Void loan',true,today))
  })
})

describe('Cash reconciliation and safeguards',()=>{
  it('records an exact match without changing cash',()=>{
    const state=recordCount(funded(),countInput(2000000),today)
    assert.equal(countStatus(state,state.counts[0]),'Matched'); assert.equal(state.ledger.length,1)
  })
  it('accepts multiple counts on a day and unique references',()=>{
    const a=recordCount(funded(),countInput(2000000),today)
    const b=recordCount(a,countInput(2000000),today)
    assert.deepEqual(b.counts.map((r)=>r.reference),['REC-0001','REC-0002'])
  })
  it('requires exact breakdown and reports centavo shortage',()=>{
    assert.throws(()=>recordCount(funded(),countInput(100,{breakdown:[{label:'Bills',amount:99}]}),today))
    const state=recordCount(funded(),countInput(1999999),today)
    assert.equal(state.counts[0].difference,-1); assert.equal(state.ledger.length,1)
  })
  it('links repeated shortage counts and prevents separate resolution',()=>{
    const a=recordCount(funded(),countInput(1990000),today)
    assert.throws(()=>recordCount(a,countInput(1990000),today))
    const b=recordCount(a,countInput(1990000,{relatedCountId:a.counts[0].id,reason:'Same count investigation'}),today)
    assert.equal(countStatus(b,b.counts[1]),'Related')
    assert.throws(()=>resolveCount(b,b.counts[1].id,10000,'Duplicate loss',true,today))
  })
  it('records partial confirmed missing funds and prevents excess resolution',()=>{
    const a=recordCount(funded(),countInput(1990000),today); const id=a.counts[0].id
    const b=resolveCount(a,id,3000,'Investigated first part',true,today)
    assert.equal(unresolvedAmount(b,b.counts[0]),7000); assert.equal(countStatus(b,b.counts[0]),'Partially Resolved')
    assert.throws(()=>resolveCount(b,id,7001,'Excess',true,today))
    const c=resolveCount(b,id,7000,'Investigated remainder',true,today)
    assert.equal(countStatus(c,c.counts[0]),'Resolved'); assert.equal(summary(c).expectedCash,1990000)
    assert.equal(summary(c).actualProfit,-10000)
  })
  it('leaves excess unresolved until verified and never recognizes it as automatic profit',()=>{
    const a=recordCount(funded(),countInput(2001000),today)
    assert.equal(summary(a).expectedCash,2000000)
    assert.throws(()=>resolveCount(a,a.counts[0].id,1000,'',true,today))
    const b=resolveCount(a,a.counts[0].id,1000,'Verified unclassified cash source',true,today)
    assert.equal(summary(b).expectedCash,2001000); assert.equal(summary(b).actualProfit,0)
    assert.equal(summary(b).cashRecoveryPercent,100.05)
  })
  it('blocks manual loss recognition while a shortage investigation is open',()=>{
    const a=recordCount(funded(),countInput(1999000),today)
    assert.throws(()=>recordManual(a,input({kind:'Missing Funds',amount:1000,reason:'Loss',investigated:true}),today))
  })
  it('preserves original snapshots after a backdated entry',()=>{
    const a=recordCount(emptyFinance(),countInput(0,{effectiveDate:previous,reason:'Historical count'}),today)
    const b=recordManual(a,input({effectiveDate:previous,amount:50000,reason:'Historical contribution'}),today)
    assert.equal(b.counts[0].expectedCash,0); assert.equal(currentCountBalance(b,b.counts[0]),50000)
  })
  it('rejects stale counts for resolution after a backdated ledger change',()=>{
    const a=recordCount(funded(),countInput(1999000),today)
    const b=recordManual(a,input({kind:'Additional Capital',amount:100}),today)
    assert.throws(()=>resolveCount(b,b.counts[0].id,1000,'Old shortage',true,today))
  })
  it('corrects and voids counts with original snapshots preserved',()=>{
    const a=recordCount(funded(),countInput(1999000),today)
    const b=adjustCount(a,a.counts[0].id,'Count error',true,today,countInput(2000000))
    assert.equal(countStatus(b,b.counts[0]),'Superseded'); assert.equal(b.counts[1].replacesId,a.counts[0].id)
    const c=adjustCount(b,b.counts[1].id,'Duplicate count',true,today)
    assert.equal(countStatus(c,c.counts[1]),'Voided'); assert.equal(c.ledger.length,1)
  })
  it('rejects void of count with dependent resolution',()=>{
    const a=recordCount(funded(),countInput(1999000),today)
    const b=resolveCount(a,a.counts[0].id,1000,'Investigated',true,today)
    assert.throws(()=>adjustCount(b,b.counts[0].id,'Void',true,today))
  })
})
