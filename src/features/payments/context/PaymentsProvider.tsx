import { useState } from 'react'
import type { ReactNode } from 'react'
import { PaymentsContext } from './payments.context'
import { useBorrowers } from '../../borrowers/hooks/useBorrowers'
import { borrowerLoanHistoryMockData } from '../../borrowers/data/borrower-loans.mock'
import { collectionsMockData } from '../../collections/data/collections.mock'
import { collectionRemindersMockData } from '../../collections/data/collection-reminders.mock'
import { paymentsMockData } from '../data/payments.mock'
import { applyPaymentAllocations } from '../utils/payment-allocation.utils'
import { applyAdvanceCredit } from '../utils/advance-credit.utils'
import { toPaymentCentavos, applyRecognizedLoanCredit } from '../utils/borrower-payment-summary.utils'
import { previewDatedPayment } from '../utils/dated-payment.utils'
import { getLoanToday } from '../../loans/utils/loan-calculations.utils'
import {
  importDemoLoans, createLoanDraft, updateLoanDraft, releaseLoanDraft, cancelLoanDraft,
  addReleasedLoanToSummary, rescheduleLoanInstallment, loanView, toBorrowerLoanHistory,
  canCompleteLoan, loanActivity,
} from '../../loans/utils/loan-state.utils'
import type { LoanAccount, SaveLoanDraftInput } from '../../loans/types/loan.types'
import type { PaymentFormValues, PaymentTransaction, AdvanceCredit, AdvanceCreditApplication } from '../types/payment.types'
import type { CollectionScheduleRecord } from '../../collections/types/collection.types'
import type { CollectionReminder } from '../../collections/types/collection-reminder.types'

import { emptyFinance, recordManual, adjustManual } from '../../capital-cash-flow/utils/finance-ledger.utils'
import { recordCount, resolveCount, adjustCount } from '../../capital-cash-flow/utils/reconciliation.utils'
import { recordDisbursement, recordReceiptCash, recordAdvanceRecognition } from '../../capital-cash-flow/utils/loan-finance.utils'
import type { ManualTransactionInput, ReconciliationInput } from '../../capital-cash-flow/types/finance.types'

import { getAdminState } from '../../settings/utils/settings.store'
import { canonicalPaymentMethod } from '../../settings/utils/settings.utils'
import { validateDemoSession } from '../../settings/utils/session-validation.utils'
import type { DemoSessionState } from '../../settings/types/settings.types'

interface PaymentsProviderProps { children: ReactNode }

export default function PaymentsProvider({ children }: PaymentsProviderProps) {
  const { borrowers, setBorrowers } = useBorrowers()
  const [transactions, setTransactions] = useState<PaymentTransaction[]>(() => [...paymentsMockData])
  const [schedules, setSchedules] = useState<CollectionScheduleRecord[]>(() => [...collectionsMockData])
  const [advanceCredits, setAdvanceCredits] = useState<AdvanceCredit[]>([])
  const [advanceApplications, setAdvanceApplications] = useState<AdvanceCreditApplication[]>([])
  const [reminders, setReminders] = useState<CollectionReminder[]>(() => [...collectionRemindersMockData])
  const [accounts, setAccounts] = useState<LoanAccount[]>(() => importDemoLoans(borrowerLoanHistoryMockData))
  const [loanBalances, setLoanBalances] = useState<Record<string, number>>(() =>
    Object.fromEntries(borrowerLoanHistoryMockData.map((loan) => [
      `${loan.borrowerCode}:${loan.loanCode}`, loan.outstandingReceivables,
    ])),
  )
  const [finance, setFinance] = useState(emptyFinance)
  const today = getLoanToday()

  function captureSession(): DemoSessionState {
    return {borrowers,accounts,loanBalances,transactions,schedules,advanceCredits,advanceApplications,reminders,finance}
  }
  function restoreSession(snapshot: DemoSessionState) {
    validateDemoSession(snapshot)
    setBorrowers(snapshot.borrowers)
    setAccounts(snapshot.accounts)
    setLoanBalances(snapshot.loanBalances)
    setTransactions(snapshot.transactions)
    setSchedules(snapshot.schedules)
    setAdvanceCredits(snapshot.advanceCredits)
    setAdvanceApplications(snapshot.advanceApplications)
    setReminders(snapshot.reminders)
    setFinance(snapshot.finance)
  }

  function recordFinancialTransaction(input: ManualTransactionInput) {
    setFinance(recordManual(finance, input, today))
  }
  function adjustFinancialTransaction(id: string, reason: string, confirmed: boolean, replacement?: ManualTransactionInput) {
    setFinance(adjustManual(finance, id, reason, confirmed, today, replacement))
  }
  function recordCashCount(input: ReconciliationInput) {
    setFinance(recordCount(finance, input, today))
  }
  function resolveCashCount(id: string, amount: number, reason: string, confirmed: boolean) {
    setFinance(resolveCount(finance, id, amount, reason, confirmed, today))
  }
  function adjustCashCount(id: string, reason: string, confirmed: boolean, replacement?: ReconciliationInput) {
    setFinance(adjustCount(finance, id, reason, confirmed, today, replacement))
  }

  function key(borrowerCode: string, loanCode: string) { return `${borrowerCode}:${loanCode}` }
  function getAdvance(borrowerCode: string, loanCode: string) {
    return advanceCredits.find((r) => r.borrowerCode === borrowerCode && r.loanCode === loanCode)?.balance ?? 0
  }
  const loans = accounts.map((account) => loanView(account, schedules,
    loanBalances[key(account.borrowerCode, account.loanCode)] ?? 0,
    getAdvance(account.borrowerCode, account.loanCode), today))
  const loanHistory = loans.flatMap((loan) => {
    const history = toBorrowerLoanHistory(loan)
    return history ? [history] : []
  })

  function activeBorrower(borrowerCode: string) {
    const borrower = borrowers.find((r) => r.borrowerCode === borrowerCode && r.status === 'Active')
    if (!borrower) throw new Error('Active borrower not found.')
    return borrower
  }
  function findAccount(loanCode: string) {
    const account = accounts.find((r) => r.loanCode === loanCode)
    if (!account) throw new Error('Loan not found.')
    return account
  }
  function replaceAccount(account: LoanAccount) {
    setAccounts((current) => current.map((r) => r.id === account.id ? account : r))
  }

  function createLoan(values: SaveLoanDraftInput) {
    activeBorrower(values.borrowerCode)
    const draft = createLoanDraft(values, accounts)
    setAccounts((current) => [...current, draft])
    return draft.loanCode
  }
  function editLoan(loanCode: string, values: SaveLoanDraftInput) {
    activeBorrower(values.borrowerCode)
    replaceAccount(updateLoanDraft(findAccount(loanCode), values))
  }
  function releaseLoan(loanCode: string, confirmed: boolean, reason: string, fundingOverride = false) {
    const account = findAccount(loanCode)
    const borrower = activeBorrower(account.borrowerCode)
    const result = releaseLoanDraft(account, borrower, today, confirmed, reason)
    const plan = result.account.plan
    if (!plan) throw new Error('Approved loan plan missing.')
    if (schedules.some((r) => r.loanCode === loanCode)) throw new Error('Installments already exist for this loan.')
    const summary = addReleasedLoanToSummary(borrower.financialSummary, plan)
    const now = new Date().toISOString()
    const nextFinance = recordDisbursement(finance, result.account, fundingOverride, reason)
    setFinance(nextFinance)
    replaceAccount(result.account)
    setSchedules((current) => [...current, ...result.schedules])
    setLoanBalances((current) => ({ ...current, [key(account.borrowerCode, loanCode)]: plan.agreedPayable }))
    setBorrowers((current) => current.map((r) => r.borrowerCode === borrower.borrowerCode
      ? { ...r, financialSummary: summary, updatedAt: now } : r))
  }
  function cancelPendingLoan(loanCode: string, reason: string) {
    replaceAccount(cancelLoanDraft(findAccount(loanCode), reason))
  }
  function rescheduleInstallment(loanCode: string, installmentCode: string, newDate: string, reason: string) {
    const account = findAccount(loanCode)
    const result = rescheduleLoanInstallment(account, schedules, installmentCode, newDate, reason, today,
      getAdvance(account.borrowerCode, loanCode))
    replaceAccount(result.account)
    setSchedules(result.schedules)
  }
  function applyBorrowerCredit(borrowerCode: string, amount: number, completed: boolean) {
    const borrower = activeBorrower(borrowerCode)
    const summary = applyRecognizedLoanCredit(borrower.financialSummary, amount)
    if (completed && summary.activeLoanAccounts < 1) throw new Error('Borrower active-loan count needs reconciliation.')
    return { ...summary, activeLoanAccounts: summary.activeLoanAccounts - (completed ? 1 : 0) }
  }
  function getPaymentAccount(values: PaymentFormValues) {
    const account = findAccount(values.loanCode)
    if (account.borrowerCode !== values.borrowerCode || account.status !== 'Active' || !account.releasedOn) {
      throw new Error('Eligible active loan account not found.')
    }
    if (values.paymentDate < account.releasedOn) throw new Error('Payment cannot predate loan release.')
    activeBorrower(values.borrowerCode)
    return account
  }
  function previewPayment(values: PaymentFormValues) {
    const account = getPaymentAccount(values)
    return previewDatedPayment(schedules, values,
      loanBalances[key(account.borrowerCode, account.loanCode)] ?? 0,
      getAdvance(account.borrowerCode, account.loanCode), today, getAdminState().preferences)
  }
  function recordPayment(values: PaymentFormValues): PaymentTransaction {
    const account = getPaymentAccount(values)
    const borrower = activeBorrower(values.borrowerCode)
    const allocation = previewPayment(values)
    const loanKey = key(values.borrowerCode, values.loanCode)
    const oldBalance = toPaymentCentavos(loanBalances[loanKey] ?? 0)
    const nextBalance = (oldBalance - toPaymentCentavos(allocation.regularAmount)) / 100
    const nextAdvance = (toPaymentCentavos(getAdvance(values.borrowerCode, values.loanCode)) +
      toPaymentCentavos(allocation.advanceAmount)) / 100
    const updatedSchedules = allocation.allocations.length > 0
      ? applyPaymentAllocations(schedules, allocation.allocations) : schedules
    const complete = canCompleteLoan(account, updatedSchedules, nextBalance, nextAdvance)
    const summary = applyBorrowerCredit(borrower.borrowerCode, allocation.regularAmount, complete)
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    const transaction: PaymentTransaction = {
      id, paymentCode: `PAY-${Date.now()}-${id.slice(0,6).toUpperCase()}`,
      borrowerCode: borrower.borrowerCode, borrowerName: borrower.fullName, loanCode: account.loanCode,
      paymentDate: values.paymentDate, paymentMethod: canonicalPaymentMethod(values.paymentMethod,getAdminState().preferences),
      paymentType: allocation.advanceAmount > 0 ? 'Partial' : 'Regular', status: 'Recorded',
      cashReceived: allocation.cashReceived, regularAmount: allocation.regularAmount,
      advanceAmount: allocation.advanceAmount, settlementAmount: 0, penaltyAmount: allocation.penaltyAmount,
      allocations: allocation.allocations, remarks: values.remarks.trim() || null, recordedAt: now,
    }
    const nextFinance = recordReceiptCash(finance, account, schedules, updatedSchedules, transaction)
    setFinance(nextFinance)
    setSchedules(updatedSchedules)
    setTransactions((current) => [transaction, ...current])
    setLoanBalances((current) => ({ ...current, [loanKey]: nextBalance }))
    setAdvanceCredits((current) => {
      const found = current.some((r) => r.borrowerCode === values.borrowerCode && r.loanCode === values.loanCode)
      if (found) return current.map((r) => r.borrowerCode === values.borrowerCode && r.loanCode === values.loanCode
        ? { ...r, balance: nextAdvance, updatedAt: now } : r)
      return nextAdvance > 0 ? [...current, {
        borrowerCode: values.borrowerCode, loanCode: values.loanCode, balance: nextAdvance, updatedAt: now,
      }] : current
    })
    if (complete) replaceAccount({
      ...account, status: 'Completed', closedAt: now,
      activities: [...account.activities, loanActivity('Completed', 'All installments fully credited; no unused advance.')],
    })
    setBorrowers((current) => current.map((r) => r.borrowerCode === borrower.borrowerCode
      ? { ...r, financialSummary: summary, updatedAt: now } : r))
    return transaction
  }

  function applyExistingAdvance(borrowerCode: string, loanCode: string): AdvanceCreditApplication[] {
    const account = findAccount(loanCode)
    activeBorrower(borrowerCode)
    if (account.borrowerCode !== borrowerCode || account.status !== 'Active') throw new Error('Eligible active loan not found.')
    const credit = advanceCredits.find((r) => r.borrowerCode === borrowerCode && r.loanCode === loanCode)
    if (!credit || credit.balance <= 0) throw new Error('No advance credit is available.')
    const now = new Date().toISOString()
    const due = schedules.filter((r) => r.borrowerCode === borrowerCode && r.loanCode === loanCode && r.dueDate <= today)
    const result = applyAdvanceCredit(credit, due, now)
    if (result.totalApplied <= 0) throw new Error('No eligible due installments for advance recognition.')
    const oldBalance = toPaymentCentavos(loanBalances[key(borrowerCode, loanCode)] ?? 0)
    const applied = toPaymentCentavos(result.totalApplied)
    if (applied > oldBalance) throw new Error('Advance application exceeds loan balance.')
    const nextBalance = (oldBalance - applied) / 100
    const byId = new Map(result.updatedSchedules.map((r) => [r.id, r]))
    const updatedSchedules = schedules.map((r) => byId.get(r.id) ?? r)
    const complete = canCompleteLoan(account, updatedSchedules, nextBalance, result.updatedCredit.balance)
    const summary = applyBorrowerCredit(borrowerCode, result.totalApplied, complete)
    const nextFinance = recordAdvanceRecognition(finance, account, schedules, updatedSchedules,
      result.totalApplied, today, crypto.randomUUID())
    setFinance(nextFinance)
    setSchedules(updatedSchedules)
    setAdvanceCredits((current) => current.map((r) => r.borrowerCode === borrowerCode && r.loanCode === loanCode
      ? result.updatedCredit : r))
    setAdvanceApplications((current) => [...current, ...result.applications])
    setLoanBalances((current) => ({ ...current, [key(borrowerCode, loanCode)]: nextBalance }))
    if (complete) replaceAccount({
      ...account, status: 'Completed', closedAt: now,
      activities: [...account.activities, loanActivity('Completed', 'All installments fully credited; no unused advance.')],
    })
    setBorrowers((current) => current.map((r) => r.borrowerCode === borrowerCode
      ? { ...r, financialSummary: summary, updatedAt: now } : r))
    return result.applications
  }

  return (
    <PaymentsContext.Provider value={{
      captureSession, restoreSession,
      finance, recordFinancialTransaction, adjustFinancialTransaction, recordCashCount, resolveCashCount, adjustCashCount,
      transactions, schedules, advanceCredits, advanceApplications, reminders, setReminders, setSchedules,
      loans, loanHistory, createLoan, editLoan, releaseLoan, cancelPendingLoan, rescheduleInstallment,
      previewPayment, recordPayment, applyExistingAdvance,
    }}>
      {children}
    </PaymentsContext.Provider>
  )
}
