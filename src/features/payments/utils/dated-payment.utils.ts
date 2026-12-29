import type { CollectionScheduleRecord } from '../../collections/types/collection.types'
import type { PaymentFormValues, PaymentAllocation } from '../types/payment.types'
import { allocatePayment } from './payment-allocation.utils'
import { toPaymentCentavos } from './borrower-payment-summary.utils'
import { isLoanDate } from '../../loans/utils/loan-calculations.utils'

import { canonicalPaymentMethod, defaultPreferences } from '../../settings/utils/settings.utils'
import type { MethodPreferences } from '../../settings/utils/settings.utils'

export interface DatedPaymentPreview {
  cashReceived: number
  regularAmount: number
  advanceAmount: number
  penaltyAmount: number
  allocations: PaymentAllocation[]
}

// Adapter for the existing oldest-first prototype engine. Only installments due
// on or before the actual received-payment date can receive regular allocations.
export function previewDatedPayment(
  schedules: CollectionScheduleRecord[],
  values: PaymentFormValues,
  outstanding: number,
  existingAdvance: number,
  today: string,
  methodPreferences: MethodPreferences = {...defaultPreferences(),allowManualMethod:false},
): DatedPaymentPreview {
  if (!isLoanDate(values.paymentDate) || values.paymentDate > today) throw new Error('Invalid or future payment date.')
  if (values.paymentDate < today && !values.remarks.trim()) throw new Error('Enter the reason for the historical payment date.')
  canonicalPaymentMethod(values.paymentMethod,methodPreferences)
  const cash = toPaymentCentavos(values.cashReceived)
  const penalty = toPaymentCentavos(values.penaltyAmount)
  const loanCash = cash - penalty
  if (cash <= 0 || loanCash < 0) throw new Error('Invalid payment or penalty amount.')
  // Penalty-only recording needs a separately validated assessed penalty balance.
  if (loanCash === 0) throw new Error('Penalty-only payments are not yet enabled in this demonstration.')
  if (loanCash + toPaymentCentavos(existingAdvance) > toPaymentCentavos(outstanding)) {
    throw new Error('Payment exceeds the loan obligation after existing advances.')
  }
  const eligible = schedules.filter((r) => r.borrowerCode === values.borrowerCode &&
    r.loanCode === values.loanCode && r.remainingAmount > 0 &&
    r.status !== 'Paid' && r.status !== 'Cancelled' && r.status !== 'Settled Early')
  const due = eligible.filter((r) => r.dueDate <= values.paymentDate)
  const future = eligible.filter((r) => r.dueDate > values.paymentDate)
  const sum = (records: CollectionScheduleRecord[]) => records.reduce((n,r) => n + toPaymentCentavos(r.remainingAmount),0)
  const regular = Math.min(loanCash, sum(due))
  const advance = loanCash - regular
  if (advance > 0 && !values.acceptAdvance) throw new Error('Confirm that the future installment amount is an advance.')
  if (advance > 0 && advance + toPaymentCentavos(existingAdvance) > sum(future)) {
    throw new Error('Excess advance exceeds known future installment obligations. Review loan records.')
  }
  const allocations = regular > 0
    ? allocatePayment(due, values.borrowerCode, values.loanCode, regular / 100, 0, false)
    : null
  if (allocations && (toPaymentCentavos(allocations.regularAmount) !== regular || allocations.advanceAmount !== 0)) {
    throw new Error('Payment allocation could not be reconciled.')
  }
  return {
    cashReceived: cash / 100, regularAmount: regular / 100, advanceAmount: advance / 100,
    penaltyAmount: penalty / 100, allocations: allocations?.allocations ?? [],
  }
}
