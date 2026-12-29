import { describe, expect, it } from 'vitest'
import { calculateLoanPlan, nextLoanReference, addLoanDays, isLoanDate } from '../../src/features/loans/utils/loan-calculations.utils'
import {
  createLoanDraft, updateLoanDraft, releaseLoanDraft, cancelLoanDraft,
  addReleasedLoanToSummary, rescheduleLoanInstallment, loanView, toBorrowerLoanHistory, canCompleteLoan,
} from '../../src/features/loans/utils/loan-state.utils'
import { previewDatedPayment } from '../../src/features/payments/utils/dated-payment.utils'
import { applyPaymentAllocations } from '../../src/features/payments/utils/payment-allocation.utils'
import type { LoanTermsInput } from '../../src/features/loans/types/loan.types'
import type { BorrowerFinancialSummary } from '../../src/features/borrowers/types/borrower.types'
import type { PaymentFormValues } from '../../src/features/payments/types/payment.types'

const terms: LoanTermsInput = {
  principal:'10000', termMode:'monthly', months:'3', weeks:'12',
  monthlyRate:'10', customInterest:'', releaseDate:'2026-12-29', firstDueDate:'2027-01-05',
}
const summary: BorrowerFinancialSummary = {
  totalLoanAccounts:0, activeLoanAccounts:0, totalPrincipalReleased:0, totalAgreedPayable:0,
  totalLoanPayments:0, outstandingReceivables:0,
}
const borrower={fullName:'Test Borrower',contactNumber:null}
const draft=()=>createLoanDraft({borrowerCode:'BR-TEST',terms,remarks:''},[])
const released=()=>releaseLoanDraft(draft(),borrower,terms.releaseDate,true,'')
const cents=(amounts:number[])=>amounts.reduce((sum,n)=>sum+Math.round(n*100),0)

describe('Approved loan calculations',()=>{
  it('reproduces approved flat monthly Excel example exactly',()=>{
    const plan=calculateLoanPlan(terms)
    expect(plan.totalInstallments).toBe(12)
    expect(plan.agreedInterest).toBe(3000)
    expect(plan.agreedPayable).toBe(13000)
    expect(plan.installments.slice(0,11).every((r)=>r.scheduledAmount===1084)).toBe(true)
    expect(plan.installments[11].scheduledAmount).toBe(1076)
    expect(plan.installments.every((r)=>r.interestAmount===250)).toBe(true)
  })
  it('reconciles principal interest and payable separately',()=>{
    const plan=calculateLoanPlan(terms)
    expect(cents(plan.installments.map((r)=>r.principalAmount))).toBe(1000000)
    expect(cents(plan.installments.map((r)=>r.interestAmount))).toBe(300000)
    expect(cents(plan.installments.map((r)=>r.scheduledAmount))).toBe(1300000)
  })
  it('uses custom week count and manually agreed interest',()=>{
    const plan=calculateLoanPlan({...terms,termMode:'custom-weekly',weeks:'5',principal:'1234.56',customInterest:'123.45'})
    expect(plan.agreedPayable).toBe(1358.01)
    expect(plan.totalInstallments).toBe(5)
    expect(plan.monthlyInterestRate).toBeNull()
    expect(cents(plan.installments.map((r)=>r.principalAmount))).toBe(123456)
    expect(cents(plan.installments.map((r)=>r.interestAmount))).toBe(12345)
  })
  it('calculates sequential seven-day due dates across months',()=>{
    const plan=calculateLoanPlan(terms)
    expect(plan.installments[1].dueDate).toBe('2027-01-12')
    expect(plan.maturityDate).toBe('2027-03-23')
    expect(addLoanDays('2026-12-28',7)).toBe('2027-01-04')
  })
  it('accepts four decimal interest rate precision',()=>{
    expect(calculateLoanPlan({...terms,months:'1',monthlyRate:'10.1234'}).agreedInterest).toBe(1012.34)
  })
  it('rejects invalid or over-precision money',()=>{
    expect(()=>calculateLoanPlan({...terms,principal:'100.001'})).toThrow()
    expect(()=>calculateLoanPlan({...terms,principal:'0'})).toThrow()
    expect(()=>calculateLoanPlan({...terms,principal:'-10'})).toThrow()
  })
  it('rejects nonwhole terms and excess rounding',()=>{
    expect(()=>calculateLoanPlan({...terms,months:'2.5'})).toThrow()
    expect(()=>calculateLoanPlan({...terms,principal:'1',months:'12'})).toThrow()
  })
  it('rejects invalid first due dates',()=>{
    expect(isLoanDate('2026-02-30')).toBe(false)
    expect(()=>calculateLoanPlan({...terms,firstDueDate:terms.releaseDate})).toThrow()
  })
  it('assigns non-reused sequential loan references',()=>{
    expect(nextLoanReference(['LN-0002','LN-0012','legacy'])).toBe('LN-0013')
    expect(nextLoanReference([])).toBe('LN-0001')
  })
})

describe('Loan lifecycle and installment integration',()=>{
  it('creates a pending loan with no released balance',()=>{
    const loan=draft()
    expect(loan.status).toBe('Pending Release')
    expect(loan.releasedOn).toBeNull()
    expect(loanView(loan,[],0,0,terms.releaseDate).outstandingReceivables).toBe(0)
    expect(toBorrowerLoanHistory(loanView(loan,[],0,0,terms.releaseDate))).toBeNull()
  })
  it('permits editing a pending loan but not a released one',()=>{
    const pending=draft()
    const edited=updateLoanDraft(pending,{borrowerCode:pending.borrowerCode,terms:{...terms,principal:'15000'},remarks:'Revision'})
    expect(edited.plan?.principal).toBe(15000)
    expect(edited.loanCode).toBe(pending.loanCode)
    expect(()=>updateLoanDraft(released().account,{borrowerCode:pending.borrowerCode,terms,remarks:''})).toThrow()
  })
  it('requires explicit release confirmation and rejects future or unexplained historical release',()=>{
    expect(()=>releaseLoanDraft(draft(),borrower,terms.releaseDate,false,'')).toThrow()
    expect(()=>releaseLoanDraft(draft(),borrower,'2026-12-28',true,'')).toThrow()
    expect(()=>releaseLoanDraft(draft(),borrower,'2026-12-30',true,'')).toThrow()
  })
  it('creates exactly twelve uncredited installments on release',()=>{
    const result=released()
    expect(result.account.status).toBe('Active')
    expect(result.schedules).toHaveLength(12)
    expect(result.schedules.every((r)=>r.creditedAmount===0&&r.advanceApplied===0)).toBe(true)
    expect(cents(result.schedules.map((r)=>r.remainingAmount))).toBe(1300000)
    expect(new Set(result.schedules.map((r)=>r.id)).size).toBe(12)
  })
  it('updates borrower account totals only for release',()=>{
    const updated=addReleasedLoanToSummary(summary,calculateLoanPlan(terms))
    expect(updated.totalLoanAccounts).toBe(1)
    expect(updated.activeLoanAccounts).toBe(1)
    expect(updated.totalPrincipalReleased).toBe(10000)
    expect(updated.outstandingReceivables).toBe(13000)
    expect(updated.totalLoanPayments).toBe(0)
    expect(summary.outstandingReceivables).toBe(0)
  })
  it('requires a reason to cancel a pending loan and blocks released cancellation',()=>{
    expect(()=>cancelLoanDraft(draft(),'')).toThrow()
    expect(cancelLoanDraft(draft(),'Borrower declined').status).toBe('Cancelled')
    expect(()=>cancelLoanDraft(released().account,'Test')).toThrow()
  })
  it('preserves original plan and records changed due date and reason',()=>{
    const {account,schedules}=released()
    const result=rescheduleLoanInstallment(account,schedules,schedules[0].installmentCode,'2027-01-06','Approved change',terms.releaseDate,0)
    expect(result.schedules[0].dueDate).toBe('2027-01-06')
    expect(result.account.plan?.installments[0].dueDate).toBe('2027-01-05')
    expect(result.account.activities.at(-1)?.previousDueDate).toBe('2027-01-05')
    expect(result.account.activities.at(-1)?.reason).toBe('Approved change')
    expect(schedules[0].dueDate).toBe('2027-01-05')
  })
  it('rejects due date changes that violate order, lack reason or have payment history',()=>{
    const {account,schedules}=released()
    const code=schedules[0].installmentCode
    expect(()=>rescheduleLoanInstallment(account,schedules,code,'2027-01-12','Reason',terms.releaseDate,0)).toThrow()
    expect(()=>rescheduleLoanInstallment(account,schedules,code,'2027-01-06','',terms.releaseDate,0)).toThrow()
    const paid=schedules.map((r,i)=>i===0?{...r,creditedAmount:100,remainingAmount:r.remainingAmount-100}:r)
    expect(()=>rescheduleLoanInstallment(account,paid,code,'2027-01-06','Reason',terms.releaseDate,0)).toThrow()
    expect(()=>rescheduleLoanInstallment(account,schedules,code,'2027-01-06','Reason',terms.releaseDate,50)).toThrow()
  })
  it('marks loan view overdue and flags inconsistent schedule balance',()=>{
    const {account,schedules}=released()
    const view=loanView(account,schedules,13000,0,'2027-01-06')
    expect(view.displayStatus).toBe('Overdue')
    expect(view.scheduleReconciled).toBe(true)
    expect(loanView(account,schedules,12999,0,'2027-01-06').scheduleReconciled).toBe(false)
    expect(toBorrowerLoanHistory(view)?.loanCode).toBe(account.loanCode)
  })
  it('allows completion only when all obligations and unapplied advances are resolved',()=>{
    const {account,schedules}=released()
    expect(canCompleteLoan(account,schedules,13000,0)).toBe(false)
    const paid=schedules.map((r)=>({...r,remainingAmount:0,creditedAmount:r.scheduledAmount,status:'Paid' as const}))
    expect(canCompleteLoan(account,paid,0,0)).toBe(true)
    expect(canCompleteLoan(account,paid,0,1)).toBe(false)
    expect(canCompleteLoan(account,paid.slice(1),0,0)).toBe(false)
  })
})

describe('New loans and dated payment integration',()=>{
  function historicalFixture() {
    const loan=createLoanDraft({borrowerCode:'BR-TEST',terms:{...terms,releaseDate:'2020-01-01',firstDueDate:'2020-01-08'},remarks:''},[])
    return releaseLoanDraft(loan,borrower,'2020-01-01',true,'')
  }
  function form(loanCode:string,overrides:Partial<PaymentFormValues>={}): PaymentFormValues {
    return {borrowerCode:'BR-TEST',loanCode,paymentDate:'2020-01-08',paymentMethod:'Cash',
      cashReceived:1200,penaltyAmount:0,acceptAdvance:true,remarks:'',...overrides}
  }
  it('classifies the future portion explicitly as advance',()=>{
    const {account,schedules}=historicalFixture()
    const result=previewDatedPayment(schedules,form(account.loanCode),13000,0,'2020-01-08')
    expect(result.regularAmount).toBe(1084)
    expect(result.advanceAmount).toBe(116)
    const updated=applyPaymentAllocations(schedules,result.allocations)
    expect(updated[0].remainingAmount).toBe(0)
    expect(updated[1].creditedAmount).toBe(0)
  })
  it('requires explicit confirmation before assigning advance',()=>{
    const {account,schedules}=historicalFixture()
    expect(()=>previewDatedPayment(schedules,form(account.loanCode,{acceptAdvance:false}),13000,0,'2020-01-08')).toThrow()
  })
  it('allows a pure advance when nothing is due',()=>{
    const {account,schedules}=historicalFixture()
    const result=previewDatedPayment(schedules,form(account.loanCode,{paymentDate:'2020-01-01',cashReceived:100}),13000,0,'2020-01-01')
    expect(result.regularAmount).toBe(0)
    expect(result.advanceAmount).toBe(100)
    expect(result.allocations).toHaveLength(0)
  })
  it('rejects overpayment after existing advance',()=>{
    const {account,schedules}=historicalFixture()
    expect(()=>previewDatedPayment(schedules,form(account.loanCode,{cashReceived:12901}),13000,100,'2020-01-08')).toThrow()
  })
  it('rejects future payments and unexplained historical payments',()=>{
    const {account,schedules}=historicalFixture()
    expect(()=>previewDatedPayment(schedules,form(account.loanCode,{paymentDate:'2020-01-09'}),13000,0,'2020-01-08')).toThrow()
    expect(()=>previewDatedPayment(schedules,form(account.loanCode),13000,0,'2020-01-09')).toThrow()
  })
  it('separates penalty from regular and advance amounts',()=>{
    const {account,schedules}=historicalFixture()
    const result=previewDatedPayment(schedules,form(account.loanCode,{cashReceived:1250,penaltyAmount:50}),13000,0,'2020-01-08')
    expect(result.regularAmount).toBe(1084)
    expect(result.advanceAmount).toBe(116)
    expect(result.penaltyAmount).toBe(50)
  })
})
