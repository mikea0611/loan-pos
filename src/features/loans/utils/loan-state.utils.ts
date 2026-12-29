import type { BorrowerLoanHistoryRecord, BorrowerFinancialSummary } from '../../borrowers/types/borrower.types'
import type { CollectionScheduleRecord } from '../../collections/types/collection.types'
import type { LoanAccount, LoanActivity, LoanView, SaveLoanDraftInput } from '../types/loan.types'
import { calculateLoanPlan, isLoanDate, nextLoanReference } from './loan-calculations.utils'
import { toPaymentCentavos } from '../../payments/utils/borrower-payment-summary.utils'

export function loanActivity(
  kind: LoanActivity['kind'], reason: string,
  extra: Partial<Pick<LoanActivity, 'installmentCode' | 'previousDueDate' | 'newDueDate'>> = {},
): LoanActivity {
  return { id: crypto.randomUUID(), kind, reason, recordedAt: new Date().toISOString(), ...extra }
}

export function importDemoLoans(history: BorrowerLoanHistoryRecord[]): LoanAccount[] {
  return history.map((loan): LoanAccount => ({
    id: crypto.randomUUID(), loanCode: loan.loanCode, borrowerCode: loan.borrowerCode,
    status: loan.status === 'Overdue' ? 'Active' : loan.status,
    source: 'legacy-demo', terms: null, plan: null, legacy: { ...loan },
    remarks: '', createdAt: null, releasedOn: loan.releaseDate, closedAt: loan.closedAt,
    activities: [],
  }))
}

export function createLoanDraft(input: SaveLoanDraftInput, accounts: LoanAccount[]): LoanAccount {
  const plan = calculateLoanPlan(input.terms)
  return {
    id: crypto.randomUUID(), loanCode: nextLoanReference(accounts.map((loan) => loan.loanCode)),
    borrowerCode: input.borrowerCode, status: 'Pending Release', source: 'new-demo',
    terms: { ...input.terms }, plan, legacy: null, remarks: input.remarks.trim(),
    createdAt: new Date().toISOString(), releasedOn: null, closedAt: null,
    activities: [loanActivity('Created', 'Prepared pending release.')],
  }
}

export function updateLoanDraft(account: LoanAccount, input: SaveLoanDraftInput): LoanAccount {
  if (account.status !== 'Pending Release') throw new Error('Released or closed loan terms are locked.')
  return {
    ...account, borrowerCode: input.borrowerCode, terms: { ...input.terms },
    plan: calculateLoanPlan(input.terms), remarks: input.remarks.trim(),
    activities: [...account.activities, loanActivity('Draft Updated', 'Updated unreleased loan terms.')],
  }
}

export function releaseLoanDraft(
  account: LoanAccount, borrower: { fullName: string; contactNumber: string | null },
  today: string, confirmed: boolean, reason: string,
): { account: LoanAccount; schedules: CollectionScheduleRecord[] } {
  if (account.status !== 'Pending Release' || !account.plan) throw new Error('Loan is not pending release.')
  if (!confirmed) throw new Error('Confirm the demo release first.')
  const plan = account.plan
  if (!isLoanDate(today) || plan.releaseDate > today) throw new Error('Actual release cannot be future dated.')
  if (plan.releaseDate < today && !reason.trim()) throw new Error('Enter a reason for historical release.')
  const schedules: CollectionScheduleRecord[] = plan.installments.map((item) => ({
    id: crypto.randomUUID(),
    // Prototype composite display reference; underlying key is loan + installment number.
    installmentCode: `${account.loanCode}-${String(item.installmentNumber).padStart(2, '0')}`,
    borrowerCode: account.borrowerCode, borrowerName: borrower.fullName,
    contactNumber: borrower.contactNumber, loanCode: account.loanCode,
    installmentNumber: item.installmentNumber, totalInstallments: plan.totalInstallments,
    dueDate: item.dueDate, scheduledAmount: item.scheduledAmount,
    creditedAmount: 0, advanceApplied: 0, remainingAmount: item.scheduledAmount,
    status: item.dueDate < today ? 'Delayed' : item.dueDate === today ? 'Due Today' : 'Upcoming',
    paymentMethod: null,
  }))
  return {
    account: {
      ...account, status: 'Active', releasedOn: plan.releaseDate,
      activities: [...account.activities, loanActivity('Released', reason.trim() || 'Confirmed demonstration release.')],
    },
    schedules,
  }
}

export function cancelLoanDraft(account: LoanAccount, reason: string): LoanAccount {
  if (account.status !== 'Pending Release') throw new Error('Released loan cancellation requires a financial reversal workflow.')
  if (!reason.trim()) throw new Error('Cancellation reason is required.')
  return {
    ...account, status: 'Cancelled', closedAt: new Date().toISOString(),
    activities: [...account.activities, loanActivity('Cancelled', reason.trim())],
  }
}

export function addReleasedLoanToSummary(summary: BorrowerFinancialSummary, plan: NonNullable<LoanAccount['plan']>): BorrowerFinancialSummary {
  const sum = (a: number, b: number) => {
    const cents = toPaymentCentavos(a) + toPaymentCentavos(b)
    if (!Number.isSafeInteger(cents)) throw new Error('Financial total exceeds supported precision.')
    return cents / 100
  }
  return {
    ...summary, totalLoanAccounts: summary.totalLoanAccounts + 1,
    activeLoanAccounts: summary.activeLoanAccounts + 1,
    totalPrincipalReleased: sum(summary.totalPrincipalReleased, plan.principal),
    totalAgreedPayable: sum(summary.totalAgreedPayable, plan.agreedPayable),
    outstandingReceivables: sum(summary.outstandingReceivables, plan.agreedPayable),
  }
}

export function rescheduleLoanInstallment(
  account: LoanAccount, schedules: CollectionScheduleRecord[], installmentCode: string,
  newDate: string, reason: string, today: string, advanceBalance: number,
): { account: LoanAccount; schedules: CollectionScheduleRecord[] } {
  if (account.status !== 'Active') throw new Error('Only active loan installments may be rescheduled.')
  if (!reason.trim()) throw new Error('A schedule-change reason is required.')
  if (advanceBalance > 0) throw new Error('Resolve unapplied advance credit before rescheduling.')
  if (!isLoanDate(newDate) || !account.releasedOn || newDate <= account.releasedOn) {
    throw new Error('Due date must be after the release date.')
  }
  const own = schedules.filter((r) => r.loanCode === account.loanCode && r.borrowerCode === account.borrowerCode)
    .sort((a, b) => a.installmentNumber - b.installmentNumber)
  const total = account.plan?.totalInstallments ?? account.legacy?.totalInstallments
  if (own.length !== total) throw new Error('Complete installment history is required before editing dates.')
  const index = own.findIndex((r) => r.installmentCode === installmentCode)
  const target = own[index]
  if (!target) throw new Error('Installment not found.')
  if (target.creditedAmount !== 0 || target.advanceApplied !== 0 || target.remainingAmount <= 0 ||
      target.status === 'Paid' || target.status === 'Cancelled' || target.status === 'Settled Early') {
    throw new Error('An installment with payment history cannot be rescheduled in the demo.')
  }
  if (newDate === target.dueDate) throw new Error('Choose a different due date.')
  if ((index > 0 && newDate <= own[index - 1].dueDate) ||
      (index < own.length - 1 && newDate >= own[index + 1].dueDate)) {
    throw new Error('New date must preserve installment order.')
  }
  return {
    account: {
      ...account, activities: [...account.activities, loanActivity('Due Date Changed', reason.trim(), {
        installmentCode, previousDueDate: target.dueDate, newDueDate: newDate,
      })],
    },
    schedules: schedules.map((r) => r.id !== target.id ? r : {
      ...r, dueDate: newDate,
      status: newDate < today ? 'Delayed' : newDate === today ? 'Due Today' : 'Upcoming',
    }),
  }
}

export function loanView(account: LoanAccount, schedules: CollectionScheduleRecord[],
  balance: number, advanceBalance: number, today: string): LoanView {
  const terms = account.plan ?? account.legacy
  if (!terms) throw new Error('Loan terms missing.')
  const own = schedules.filter((r) => r.loanCode === account.loanCode && r.borrowerCode === account.borrowerCode)
    .sort((a,b) => a.installmentNumber - b.installmentNumber)
  const unpaid = own.filter((r) => r.remainingAmount > 0 && r.status !== 'Cancelled' && r.status !== 'Settled Early')
  const completeSchedule = own.length === terms.totalInstallments
  const paid = own.filter((r) => r.remainingAmount === 0 && r.status === 'Paid').length
  const scheduleBalance = own.reduce((sum,r) => sum + Math.round(r.remainingAmount * 100), 0)
  const isReleased = account.releasedOn !== null
  const reconciled = !isReleased || (completeSchedule && scheduleBalance === Math.round(balance * 100))
  const nextDue = account.status === 'Active'
    ? unpaid[0]?.dueDate ?? (completeSchedule ? null : account.legacy?.nextUnpaidDueDate ?? null)
    : null
  const displayStatus = account.status === 'Active' && nextDue && nextDue < today ? 'Overdue' : account.status
  return {
    ...account, displayStatus,
    principal: terms.principal, agreedInterest: terms.agreedInterest, agreedPayable: terms.agreedPayable,
    monthlyInterestRate: terms.monthlyInterestRate, termLabel: terms.termLabel,
    releaseDate: terms.releaseDate, firstDueDate: own[0]?.dueDate ?? terms.firstDueDate,
    maturityDate: completeSchedule ? own[own.length-1]?.dueDate ?? terms.maturityDate : terms.maturityDate,
    totalInstallments: terms.totalInstallments, paidInstallments: completeSchedule ? paid : Math.max(paid, account.legacy?.paidInstallments ?? 0),
    nextUnpaidDueDate: nextDue,
    outstandingReceivables: isReleased ? balance : 0,
    totalLoanPayments: !isReleased ? 0 : account.legacy
      ? (Math.round(account.legacy.totalLoanPayments * 100) + Math.round(account.legacy.outstandingReceivables * 100) - Math.round(balance * 100)) / 100
      : (Math.round(terms.agreedPayable * 100) - Math.round(balance * 100)) / 100,
    advanceBalance, scheduleCount: own.length, scheduleReconciled: reconciled,
  }
}

export function toBorrowerLoanHistory(view: LoanView): BorrowerLoanHistoryRecord | null {
  if (view.displayStatus === 'Pending Release' || !view.releasedOn) return null
  return {
    borrowerCode: view.borrowerCode, loanCode: view.loanCode, status: view.displayStatus,
    principal: view.principal, agreedInterest: view.agreedInterest, agreedPayable: view.agreedPayable,
    totalLoanPayments: view.totalLoanPayments, outstandingReceivables: view.outstandingReceivables,
    termLabel: view.termLabel, monthlyInterestRate: view.monthlyInterestRate,
    totalInstallments: view.totalInstallments, paidInstallments: view.paidInstallments,
    releaseDate: view.releaseDate, firstDueDate: view.firstDueDate, maturityDate: view.maturityDate,
    nextUnpaidDueDate: view.nextUnpaidDueDate, closedAt: view.closedAt,
  }
}

export function canCompleteLoan(account: LoanAccount, schedules: CollectionScheduleRecord[],
  balance: number, advanceBalance: number): boolean {
  const own = schedules.filter((r) => r.loanCode === account.loanCode && r.borrowerCode === account.borrowerCode)
  const count = account.plan?.totalInstallments ?? account.legacy?.totalInstallments
  return account.status === 'Active' && balance === 0 && advanceBalance === 0 &&
    own.length > 0 && own.length === count &&
    own.every((r) => r.remainingAmount === 0 && r.status === 'Paid')
}
