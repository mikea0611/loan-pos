import type {
  CashReconciliation, CountStatus, FinanceState, ReconciliationInput,
} from '../types/finance.types'
import { add, checked, makeEntry, requirePositive, summarizeFinance, validateDate } from './finance-ledger.utils'

export function countStatus(state: FinanceState, count: CashReconciliation): CountStatus {
  const adjustment = state.countAdjustments.find((r) => r.countId === count.id)
  if (adjustment) return adjustment.kind
  if (count.relatedCountId) return 'Related'
  if (count.difference === 0) return 'Matched'
  const resolved = resolvedAmount(state, count.id)
  if (resolved === 0) return 'Unresolved'
  return resolved === Math.abs(count.difference) ? 'Resolved' : 'Partially Resolved'
}
export function resolvedAmount(state: FinanceState, countId: string) {
  return state.resolutions.filter((r) => r.countId === countId).reduce((sum, row) => add(sum, row.amount), 0)
}
export function unresolvedAmount(state: FinanceState, count: CashReconciliation) {
  const status = countStatus(state, count)
  return status === 'Unresolved' || status === 'Partially Resolved'
    ? checked(Math.abs(count.difference) - resolvedAmount(state, count.id)) : 0
}
export function currentCountBalance(state: FinanceState, count: CashReconciliation) {
  return summarizeFinance(state.ledger, 0, count.effectiveDate).expectedCash
}
export function previewCount(state: FinanceState, input: ReconciliationInput, today: string) {
  validateDate(input.effectiveDate, today, input.reason)
  checked(input.actualCash)
  if (input.actualCash < 0) throw new Error('Actual cash cannot be negative.')
  if (input.breakdown.length) {
    const total = input.breakdown.reduce((sum, r) => {
      if (!r.label.trim() || r.amount < 0) throw new Error('Enter a label and nonnegative amount for every count item.')
      return add(sum, r.amount)
    }, 0)
    if (total !== input.actualCash) throw new Error('Detailed count must equal the actual cash total exactly.')
  }
  const expected = summarizeFinance(state.ledger, 0, input.effectiveDate).expectedCash
  return { expected, difference: add(input.actualCash, -expected) }
}
export function recordCount(state: FinanceState, input: ReconciliationInput, today: string,
  replacesId: string | null = null): FinanceState {
  if (!input.confirmed) throw new Error('Review and confirm the cash count.')
  const { expected, difference } = previewCount(state, input, today)
  const related = state.counts.find((r) => r.id === input.relatedCountId)
  const openSameDirection = state.counts.filter((r) =>
    unresolvedAmount(state, r) > 0 && Math.sign(r.difference) === Math.sign(difference))
  if (related && (unresolvedAmount(state, related) === 0 || Math.sign(related.difference) !== Math.sign(difference) ||
      related.effectiveDate > input.effectiveDate)) {
    throw new Error('Choose an earlier unresolved discrepancy of the same type.')
  }
  if (input.relatedCountId && !related) throw new Error('Related cash count not found.')
  if (!related && openSameDirection.length) {
    throw new Error('A similar discrepancy is unresolved. Link this repeat count to its original investigation before saving.')
  }
  // Historical repeat counts must not create a second loss before a prior resolution was posted.
  if (!related && difference !== 0 && state.counts.some((r) =>
    !r.relatedCountId && Math.sign(r.difference) === Math.sign(difference) &&
    state.resolutions.some((a) => a.countId === r.id &&
      state.ledger.some((e) => e.id === a.ledgerEntryId && e.effectiveDate > input.effectiveDate)))) {
    throw new Error('A later resolution already exists for this discrepancy direction. Review historical records before recording another independent loss or excess.')
  }
  if (related && !input.reason.trim()) throw new Error('Explain why this cash count is related.')
  const row: CashReconciliation = {
    id: crypto.randomUUID(), reference: 'REC-' + String(state.counts.length + 1).padStart(4, '0'),
    effectiveDate: input.effectiveDate, recordedAt: new Date().toISOString(), ledgerCutoff: state.ledger.length,
    expectedCash: expected, actualCash: input.actualCash, difference, breakdown: input.breakdown.map((r) => ({ ...r })),
    reason: input.reason.trim(), relatedCountId: related?.id ?? null, replacesId,
  }
  return { ...state, counts: [...state.counts, row] }
}
export function resolveCount(state: FinanceState, countId: string, amount: number,
  reason: string, confirmed: boolean, today: string): FinanceState {
  requirePositive(amount)
  const count = state.counts.find((r) => r.id === countId)
  if (!count || amount > unresolvedAmount(state, count)) throw new Error('Resolution exceeds the open original discrepancy.')
  if (!confirmed || !reason.trim()) throw new Error('Verify the discrepancy, enter the investigation result, and confirm.')
  if (today < count.effectiveDate) throw new Error('Resolution cannot predate the count.')
  const ownResolutions = new Set(state.resolutions.filter((r) => r.countId === countId).map((r) => r.ledgerEntryId))
  if (state.ledger.slice(count.ledgerCutoff).some((r) =>
      r.effectiveDate <= count.effectiveDate && !ownResolutions.has(r.id))) {
    throw new Error('The dated ledger changed after this count. Review the original and recalculated amounts before recording a resolution. An unresolved count without dependencies may be corrected.')
  }
  const shortage = count.difference < 0
  // Acknowledgment is dated when investigation concludes, not when the count was made.
  const row = makeEntry(state.ledger, {
    kind: shortage ? 'Missing Funds' : 'Verified Excess Cash',
    source: 'reconciliation', sourceId: crypto.randomUUID(), sourceReference: count.reference,
    effectiveDate: today, components: [{ kind: shortage ? 'missingLoss' : 'verifiedCashAdjustment', amount }],
    description: shortage ? 'Confirmed shortage: ' + count.reference : 'Verified excess: ' + count.reference,
    reason,
  })
  // Confirmed missing money may reveal a real funding deficit; never invent funds to hide it.
  return {
    ...state, ledger: [...state.ledger, row],
    resolutions: [...state.resolutions, {
      id: row.sourceId!, countId, ledgerEntryId: row.id, amount,
      kind: shortage ? 'Confirmed Missing Funds' : 'Verified Excess Cash',
      recordedAt: row.recordedAt, reason: reason.trim(),
    }],
  }
}
export function adjustCount(state: FinanceState, countId: string, reason: string, confirmed: boolean,
  today: string, replacement?: ReconciliationInput): FinanceState {
  const original = state.counts.find((r) => r.id === countId)
  if (!original || state.countAdjustments.some((r) => r.countId === countId) || !confirmed || !reason.trim()) {
    throw new Error('An active count, adjustment reason and confirmation are required.')
  }
  if (state.resolutions.some((r) => r.countId === countId) ||
    state.counts.some((r) => r.relatedCountId === countId && !state.countAdjustments.some((a) => a.countId === r.id))) {
    throw new Error('Dependent resolutions or related counts must be reviewed before changing this count.')
  }
  let next: FinanceState = { ...state, countAdjustments: [...state.countAdjustments, {
    id: crypto.randomUUID(), countId, kind: replacement ? 'Superseded' : 'Voided',
    reason: reason.trim(), replacementId: null, recordedAt: new Date().toISOString(),
  }] }
  if (replacement) {
    next = recordCount(next, { ...replacement, reason: reason + (replacement.reason ? '; ' + replacement.reason : '') }, today, countId)
    const latest = next.counts[next.counts.length - 1]
    next = { ...next, countAdjustments: next.countAdjustments.map((r) =>
      r.countId === countId ? { ...r, replacementId: latest.id } : r) }
  }
  return next
}
