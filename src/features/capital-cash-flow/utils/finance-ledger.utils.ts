import { componentKeys } from '../types/finance.types'
import type {
  ComponentKey, FinanceState, FinancialEntry, FinancialKind, FinancialSource, FinancialSummary,
  LedgerComponent, ManualKind, ManualTransactionInput,
} from '../types/finance.types'

export const expenseCategories = ['Transportation', 'Office Supplies', 'Utilities', 'Communication', 'Bank Fees', 'Other']
export const manualKinds: ManualKind[] = ['Initial Capital', 'Additional Capital', 'Capital Withdrawal',
  'Profit Withdrawal', 'Expense', 'Salary', 'Missing Funds', 'Missing Funds Recovery']

export function emptyFinance(): FinanceState {
  return { ledger: [], counts: [], resolutions: [], countAdjustments: [] }
}
export function cents(value: number | string): number {
  if (typeof value === 'string') {
    const text = value.trim()
    if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error('Enter a valid amount with up to two decimal places.')
    value = Number(text)
  }
  const result = Math.round(value * 100)
  if (!Number.isFinite(value) || value < 0 || !Number.isSafeInteger(result) ||
      result > 100_000_000_000_000 || Math.abs(value * 100 - result) > 0.001) {
    throw new Error('Invalid monetary amount or centavo precision.')
  }
  return result
}
export function checked(value: number) {
  if (!Number.isSafeInteger(value)) throw new Error('Invalid centavo amount.')
  return value
}
export function requirePositive(value: number) {
  checked(value)
  if (value <= 0) throw new Error('Amount must be greater than zero.')
}
export function add(a: number, b: number) { return checked(a + b) }
export function isoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
export function validateDate(date: string, today: string, reason: string) {
  if (!isoDate(date) || !isoDate(today) || date > today) throw new Error('Enter a valid date that is not in the future.')
  if (date < today && !reason.trim()) throw new Error('A reason is required for a historical date.')
}
const cashSigns: Record<ComponentKey, number> = {
  initialCapital: 1, additionalCapital: 1, capitalWithdrawn: -1, principalDisbursed: -1,
  principalRecovered: 1, interestRecognized: 1, penaltyReceived: 1, advanceReceived: 1,
  advanceRecognized: -1, unclassifiedCredit: 1, expense: -1, salary: -1, missingLoss: -1,
  missingRecovered: 1, profitWithdrawn: -1, verifiedCashAdjustment: 1,
}
export function componentCash(components: LedgerComponent[]) {
  return components.reduce((sum, row) => add(sum, checked(row.amount) * cashSigns[row.kind]), 0)
}
export function contributionComponents(kind: ComponentKey, amount: number): LedgerComponent[] {
  checked(amount)
  return amount === 0 ? [] : [{ kind, amount }]
}
export function summarizeFinance(ledger: FinancialEntry[], futureInterest = 0, cutoff?: string): FinancialSummary {
  const totals = Object.fromEntries(componentKeys.map((key) => [key, 0])) as Record<ComponentKey, number>
  let expectedCash = 0
  for (const row of ledger) {
    if (cutoff && row.effectiveDate > cutoff) continue
    expectedCash = add(expectedCash, row.cashDelta)
    for (const item of row.components) totals[item.kind] = add(totals[item.kind], item.amount)
  }
  const investedCapital = add(totals.initialCapital, totals.additionalCapital)
  const netCapital = add(investedCapital, -totals.capitalWithdrawn)
  const outstandingPrincipal = add(totals.principalDisbursed, -totals.principalRecovered)
  const unrecognizedAdvance = add(totals.advanceReceived, -totals.advanceRecognized)
  const actualProfit = checked(totals.interestRecognized + totals.penaltyReceived - totals.expense -
    totals.salary - totals.missingLoss + totals.missingRecovered)
  const undistributedProfit = add(actualProfit, -totals.profitWithdrawn)
  const expectedByComponents = checked(netCapital - outstandingPrincipal + undistributedProfit +
    unrecognizedAdvance + totals.unclassifiedCredit + totals.verifiedCashAdjustment)
  return {
    ...totals, expectedCash, investedCapital, netCapital, outstandingPrincipal, unrecognizedAdvance,
    actualProfit, undistributedProfit, projectedProfit: add(actualProfit, checked(futureInterest)),
    cashRecoveryPercent: investedCapital > 0 ? expectedCash / investedCapital * 100 : null,
    principalRecoveryPercent: investedCapital > 0 ? totals.principalRecovered / investedCapital * 100 : null,
    remainingBreakEven: add(investedCapital, -expectedCash),
    consistencyDifference: add(expectedCash, -expectedByComponents),
  }
}
export function isReversed(ledger: FinancialEntry[], id: string) {
  return ledger.some((row) => row.reversesId === id)
}
export function transactionStatus(ledger: FinancialEntry[], row: FinancialEntry) {
  return row.reversesId ? 'Reversal' : isReversed(ledger, row.id) ? 'Reversed' : 'Recorded'
}
export function remainingLoss(ledger: FinancialEntry[], id: string) {
  const loss = ledger.find((r) => r.id === id && r.kind === 'Missing Funds')
  if (!loss || isReversed(ledger, id)) return 0
  const total = loss.components.find((r) => r.kind === 'missingLoss')?.amount ?? 0
  return checked(total - ledger.filter((r) => r.kind === 'Missing Funds Recovery' &&
    r.sourceId === id && !isReversed(ledger, r.id)).reduce((sum, row) =>
      add(sum, row.components.find((r) => r.kind === 'missingRecovered')?.amount ?? 0), 0))
}

export interface EntryDraft {
  kind: FinancialKind
  effectiveDate: string
  source: FinancialSource
  sourceId?: string | null
  sourceReference?: string | null
  components: LedgerComponent[]
  description: string
  reason?: string
  category?: string | null
  recipient?: string | null
  salaryPeriod?: string | null
  attachment?: File | null
  reversesId?: string | null
  replacesId?: string | null
  fundingOverride?: boolean
}
export function makeEntry(ledger: FinancialEntry[], draft: EntryDraft): FinancialEntry {
  if (!isoDate(draft.effectiveDate)) throw new Error('Invalid effective date.')
  if (!draft.components.length) throw new Error('Financial components are required.')
  if (new Set(draft.components.map((r) => r.kind)).size !== draft.components.length) throw new Error('Duplicate component.')
  for (const row of draft.components) {
    checked(row.amount)
    if (!componentKeys.includes(row.kind) || row.amount === 0 || (!draft.reversesId && row.amount < 0)) {
      throw new Error('Invalid financial component.')
    }
  }
  if (draft.source !== 'manual' && draft.sourceId &&
    ledger.some((r) => r.kind === draft.kind && r.source === draft.source && r.sourceId === draft.sourceId && !r.reversesId)) {
    throw new Error('This source already has a financial transaction.')
  }
  return {
    id: crypto.randomUUID(), reference: 'TXN-' + String(ledger.length + 1).padStart(4, '0'),
    kind: draft.kind, effectiveDate: draft.effectiveDate, recordedAt: new Date().toISOString(),
    source: draft.source, sourceId: draft.sourceId ?? null, sourceReference: draft.sourceReference ?? null,
    components: draft.components.map((r) => ({ ...r })), cashDelta: componentCash(draft.components),
    description: draft.description, reason: draft.reason?.trim() ?? '', category: draft.category ?? null,
    recipient: draft.recipient ?? null, salaryPeriod: draft.salaryPeriod ?? null,
    attachment: draft.attachment ?? null, reversesId: draft.reversesId ?? null,
    replacesId: draft.replacesId ?? null, fundingOverride: draft.fundingOverride ?? false,
  }
}
function dateSet(ledger: FinancialEntry[]) {
  return [...new Set(ledger.map((r) => r.effectiveDate))].sort()
}
/** Existing funding deficits are disclosed, but ordinary edits cannot worsen any dated cash position. */
export function validateCashChange(before: FinancialEntry[], after: FinancialEntry[]) {
  for (const date of dateSet(after)) {
    const old = summarizeFinance(before, 0, date)
    const next = summarizeFinance(after, 0, date)
    if (next.expectedCash < Math.min(0, old.expectedCash)) {
      throw new Error('Insufficient available cash on ' + date + '.')
    }
    if (next.netCapital < 0 || next.unrecognizedAdvance < 0 || next.outstandingPrincipal < 0) {
      throw new Error('Transaction would invalidate a financial balance on ' + date + '.')
    }
  }
}
const manualComponent: Record<ManualKind, ComponentKey> = {
  'Initial Capital': 'initialCapital', 'Additional Capital': 'additionalCapital',
  'Capital Withdrawal': 'capitalWithdrawn', 'Profit Withdrawal': 'profitWithdrawn',
  Expense: 'expense', Salary: 'salary', 'Missing Funds': 'missingLoss',
  'Missing Funds Recovery': 'missingRecovered',
}
export function buildManualEntry(state: FinanceState, input: ManualTransactionInput, today: string): FinancialEntry {
  if (!input.confirmed) throw new Error('Review and confirm the transaction.')
  requirePositive(input.amount)
  validateDate(input.effectiveDate, today, input.reason)
  if (!manualKinds.includes(input.kind)) throw new Error('Invalid transaction type.')
  const ledger = state.ledger
  const all = summarizeFinance(ledger)
  const asOf = summarizeFinance(ledger, 0, input.effectiveDate)
  if (input.kind === 'Initial Capital' && all.initialCapital > 0) throw new Error('Initial capital already recorded; use additional capital.')
  if (input.kind === 'Additional Capital' && asOf.initialCapital <= 0) throw new Error('Record the original initial investment first.')
  if (input.kind === 'Capital Withdrawal' && input.amount > Math.min(all.netCapital, asOf.netCapital)) throw new Error('Withdrawal exceeds net contributed capital.')
  if (input.kind === 'Profit Withdrawal' && input.amount > Math.min(all.undistributedProfit, asOf.undistributedProfit)) throw new Error('Withdrawal exceeds undistributed actual profit.')
  if (input.kind === 'Expense' && !input.category.trim()) throw new Error('Expense category is required.')
  if (input.kind === 'Salary' && !input.recipient.trim()) throw new Error('Salary recipient is required.')
  if (input.kind === 'Missing Funds') {
    if (!input.investigated || !input.reason.trim()) throw new Error('Investigate and confirm missing funds with a reason.')
    if (state.counts.some((r) => r.difference < 0 && !r.relatedCountId &&
        !state.countAdjustments.some((a) => a.countId === r.id) &&
        state.resolutions.filter((a) => a.countId === r.id).reduce((s, a) => s + a.amount, 0) < -r.difference)) {
      throw new Error('Resolve open cash shortages through Reconciliation to avoid recording the same loss twice.')
    }
  }
  const relatedLoss = ledger.find((r) => r.id === input.relatedLossId)
  if (input.kind === 'Missing Funds Recovery' && (!relatedLoss || relatedLoss.kind !== 'Missing Funds' ||
      relatedLoss.effectiveDate > input.effectiveDate || input.amount > remainingLoss(ledger, input.relatedLossId) || !input.reason.trim())) {
    throw new Error('Select a confirmed loss, supply a reason, and recover no more than its remaining balance.')
  }
  if (input.attachment && (input.attachment.size > 5 * 1024 * 1024 ||
    !['image/jpeg', 'image/png', 'application/pdf'].includes(input.attachment.type))) {
    throw new Error('Attachment must be a JPG, PNG or PDF, at most 5 MB.')
  }
  const row = makeEntry(ledger, {
    kind: input.kind, source: 'manual', effectiveDate: input.effectiveDate,
    components: [{ kind: manualComponent[input.kind], amount: input.amount }],
    description: input.description.trim() || input.kind, reason: input.reason,
    category: input.kind === 'Expense' ? input.category.trim() : null,
    recipient: input.kind === 'Salary' ? input.recipient.trim() : null,
    salaryPeriod: input.kind === 'Salary' ? input.salaryPeriod.trim() || null : null,
    attachment: input.attachment, sourceId: input.kind === 'Missing Funds Recovery' ? input.relatedLossId : null,
    sourceReference: input.kind === 'Missing Funds Recovery' ? relatedLoss?.reference : null,
  })
  validateCashChange(ledger, [...ledger, row])
  return row
}
export function recordManual(state: FinanceState, input: ManualTransactionInput, today: string): FinanceState {
  return { ...state, ledger: [...state.ledger, buildManualEntry(state, input, today)] }
}
/** Conservative demo correction: no dependent resolutions or later live manual withdrawals/recoveries. */
export function adjustManual(state: FinanceState, id: string, reason: string, confirmed: boolean,
  today: string, replacement?: ManualTransactionInput): FinanceState {
  const original = state.ledger.find((r) => r.id === id)
  if (!original || original.source !== 'manual' || original.reversesId ||
    isReversed(state.ledger, id) || !reason.trim() || !confirmed) {
    throw new Error('Only active manual transactions can be corrected or voided with a reason and confirmation.')
  }
  if (state.ledger.some((r) => r.sourceId === id && !isReversed(state.ledger, r.id)) ||
    state.resolutions.some((r) => r.ledgerEntryId === id) ||
    state.counts.some((r) => r.effectiveDate >= original.effectiveDate &&
      !state.countAdjustments.some((a) => a.countId === r.id) &&
      state.resolutions.some((a) => a.countId === r.id))) {
    throw new Error('A dependent recovery or resolved cash count must be reviewed before this adjustment.')
  }
  const reverse = makeEntry(state.ledger, {
    kind: 'Reversal', effectiveDate: original.effectiveDate, source: 'manual', sourceId: original.id,
    sourceReference: original.reference, components: original.components.map((r) => ({ ...r, amount: -r.amount })),
    description: 'Accounting reversal of ' + original.reference, reason, reversesId: original.id,
  })
  let next = { ...state, ledger: [...state.ledger, reverse] }
  if (replacement) {
    if (replacement.kind !== original.kind) throw new Error('Replacement must use the original transaction type.')
    const row = buildManualEntry(next, { ...replacement, reason: reason + (replacement.reason ? '; ' + replacement.reason : '') }, today)
    next = { ...next, ledger: [...next.ledger, { ...row, replacesId: id }] }
  }
  validateCashChange(state.ledger, next.ledger)
  for (const date of dateSet(next.ledger)) {
    const s = summarizeFinance(next.ledger, 0, date)
    if (s.missingRecovered > s.missingLoss) throw new Error('Correction would invalidate confirmed loss recoveries.')
    if (s.initialCapital < 0 || (s.additionalCapital > 0 && s.initialCapital <= 0)) throw new Error('Initial contribution has dependent capital records.')
    const withdrawals = next.ledger.filter((r) => r.kind === 'Profit Withdrawal' && r.effectiveDate === date && !isReversed(next.ledger, r.id))
    const old = summarizeFinance(state.ledger, 0, date)
    if (withdrawals.length && s.undistributedProfit < Math.min(0, old.undistributedProfit)) {
      throw new Error('Adjustment would invalidate a recorded profit withdrawal.')
    }
  }
  return next
}
export function checkFinance(ledger: FinancialEntry[], futureInterest = 0) {
  const summary = summarizeFinance(ledger, futureInterest)
  const invalidRows = ledger.filter((row) => row.cashDelta !== componentCash(row.components))
  const duplicateReferences = new Set(ledger.map((r) => r.reference)).size !== ledger.length
  return { summary, invalidRows, duplicateReferences,
    balanced: summary.consistencyDifference === 0 && invalidRows.length === 0 && !duplicateReferences }
}
/** Original Excel checker, preserved separately from the new session ledger. */
export function legacyExcelChecker(c55: number, c64: number, c63: number, c57: number, c59: number) {
  return checked(add(c55, c64) - add(add(c63, c57), c59))
}
