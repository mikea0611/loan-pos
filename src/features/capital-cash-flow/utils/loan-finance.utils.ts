import type { LoanAccount, LoanView } from '../../loans/types/loan.types'
import type { CollectionScheduleRecord } from '../../collections/types/collection.types'
import type { FinanceState, LedgerComponent } from '../types/finance.types'
import { add, cents, checked, contributionComponents, makeEntry, summarizeFinance, validateCashChange } from './finance-ledger.utils'

/** Recognize exactly the newly credited portion of an installment, interest before principal. */
export function splitRecognizedCredit(account: LoanAccount, before: CollectionScheduleRecord[],
  after: CollectionScheduleRecord[], amount: number): LedgerComponent[] {
  const expected = cents(amount)
  if (expected === 0) return []
  const own = before.filter((r) => r.loanCode === account.loanCode && r.borrowerCode === account.borrowerCode)
  let principal = 0
  let interest = 0
  let unknown = 0
  let recognized = 0
  for (const old of own) {
    const updated = after.find((r) => r.id === old.id)
    if (!updated) throw new Error('Installment missing during financial allocation.')
    const prior = cents(old.creditedAmount)
    const next = cents(updated.creditedAmount)
    const delta = next - prior
    if (delta < 0) throw new Error('Credit reversal requires the original payment workflow.')
    if (!delta) continue
    recognized = add(recognized, delta)
    if (account.source === 'legacy-demo' || !account.plan) {
      unknown = add(unknown, delta)
      continue
    }
    const planned = account.plan.installments.find((r) => r.installmentNumber === old.installmentNumber)
    if (!planned || next > cents(planned.scheduledAmount)) throw new Error('Installment financial allocation exceeds agreement.')
    const limit = cents(planned.interestAmount)
    const interestDelta = Math.min(next, limit) - Math.min(prior, limit)
    interest = add(interest, interestDelta)
    principal = add(principal, delta - interestDelta)
  }
  if (recognized !== expected) throw new Error('Recognized loan credit does not match installment changes.')
  return [...contributionComponents('principalRecovered', principal),
    ...contributionComponents('interestRecognized', interest),
    ...contributionComponents('unclassifiedCredit', unknown)]
}
export function recordDisbursement(state: FinanceState, account: LoanAccount,
  override: boolean, reason: string): FinanceState {
  if (!account.plan || !account.releasedOn || account.source !== 'new-demo' || account.status !== 'Active') {
    throw new Error('A confirmed new loan release is required.')
  }
  if (override && !reason.trim()) throw new Error('Funding override requires a reason.')
  const row = makeEntry(state.ledger, {
    kind: 'Loan Disbursement', source: 'loan', sourceId: account.id, sourceReference: account.loanCode,
    effectiveDate: account.releasedOn, components: [{ kind: 'principalDisbursed', amount: cents(account.plan.principal) }],
    description: 'Loan principal released: ' + account.loanCode, reason, fundingOverride: override,
  })
  const ledger = [...state.ledger, row]
  try { validateCashChange(state.ledger, ledger) }
  catch (error) {
    if (!override || !reason.trim()) throw error
    // Override only funding shortfalls, not negative capital/principal/advance balances.
    for (const date of new Set(ledger.map((r) => r.effectiveDate))) {
      const s = summarizeFinance(ledger, 0, date)
      if (s.netCapital < 0 || s.outstandingPrincipal < 0 || s.unrecognizedAdvance < 0) throw error
    }
  }
  return { ...state, ledger }
}
export function recordReceiptCash(state: FinanceState, account: LoanAccount,
  before: CollectionScheduleRecord[], after: CollectionScheduleRecord[],
  payment: { id: string; paymentCode: string; paymentDate: string; cashReceived: number;
    regularAmount: number; advanceAmount: number; penaltyAmount: number }): FinanceState {
  const components = [
    ...splitRecognizedCredit(account, before, after, payment.regularAmount),
    ...contributionComponents('advanceReceived', cents(payment.advanceAmount)),
    ...contributionComponents('penaltyReceived', cents(payment.penaltyAmount)),
  ]
  const row = makeEntry(state.ledger, {
    kind: 'Payment Received', effectiveDate: payment.paymentDate, source: 'payment',
    sourceId: payment.id, sourceReference: payment.paymentCode, components,
    description: 'Payment for ' + account.loanCode,
  })
  if (row.cashDelta !== cents(payment.cashReceived)) throw new Error('Cash received must equal payment components.')
  return { ...state, ledger: [...state.ledger, row] }
}
export function recordAdvanceRecognition(state: FinanceState, account: LoanAccount,
  before: CollectionScheduleRecord[], after: CollectionScheduleRecord[], amount: number,
  date: string, sourceId: string): FinanceState {
  const components = [...splitRecognizedCredit(account, before, after, amount),
    ...contributionComponents('advanceRecognized', cents(amount))]
  const row = makeEntry(state.ledger, {
    kind: 'Advance Recognition', source: 'advance', sourceId, sourceReference: account.loanCode,
    effectiveDate: date, components, description: 'Existing advance recognized against due installment(s)',
  })
  const ledger = [...state.ledger, row]
  if (row.cashDelta !== 0 || summarizeFinance(ledger, 0, date).unrecognizedAdvance < 0) {
    throw new Error('Advance recognition cannot create cash or exceed received advance credits.')
  }
  return { ...state, ledger }
}
export function remainingPlannedInterest(loans: LoanView[], schedules: CollectionScheduleRecord[]) {
  let remaining = 0
  for (const account of loans) {
    if (account.source !== 'new-demo' || account.status !== 'Active' || !account.plan) continue
    for (const plan of account.plan.installments) {
      const item = schedules.find((r) => r.loanCode === account.loanCode &&
        r.borrowerCode === account.borrowerCode && r.installmentNumber === plan.installmentNumber)
      if (!item) continue
      const limit = cents(plan.interestAmount)
      remaining = add(remaining, Math.max(0, limit - cents(item.creditedAmount)))
    }
  }
  return checked(remaining)
}

/** Independent source checks: payment receipts, released principal, and credit balance. */
export function checkLinkedSources(state: FinanceState, loans: LoanView[], sessionPayments: {
  id: string; cashReceived: number
}[], advanceCredits: { balance: number }[]) {
  const newReleased = loans.filter((r) => r.source === 'new-demo' && r.releasedOn && r.status !== 'Cancelled')
  const disbursements = state.ledger.filter((r) => r.kind === 'Loan Disbursement')
  const receipts = state.ledger.filter((r) => r.kind === 'Payment Received')
  const releaseMatches = newReleased.every((r) => disbursements.some((e) =>
    e.sourceId === r.id && e.cashDelta === -cents(r.principal))) && newReleased.length === disbursements.length
  const receiptMatches = sessionPayments.every((r) => receipts.some((e) =>
    e.sourceId === r.id && e.cashDelta === cents(r.cashReceived))) && sessionPayments.length === receipts.length
  const advanceTotal = advanceCredits.reduce((sum, r) => add(sum, cents(r.balance)), 0)
  const advanceMatches = advanceTotal === summarizeFinance(state.ledger).unrecognizedAdvance
  return { releaseMatches, receiptMatches, advanceMatches, balanced: releaseMatches && receiptMatches && advanceMatches }
}
