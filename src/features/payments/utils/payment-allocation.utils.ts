
import type {
  CollectionScheduleRecord,
} from '../../collections/types/collection.types'

import type {
  PaymentAllocation,
  PaymentAllocationResult,
} from '../types/payment.types'

// ========================================
// Money Validation
// ========================================

function toCentavos(value: number): number {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    Math.round(value * 100) !== value * 100
  ) {
    throw new Error('Invalid monetary amount.')
  }

  const result = Math.round(value * 100)

  if (!Number.isSafeInteger(result)) {
    throw new Error('Amount exceeds supported limit.')
  }

  return result
}

// ========================================
// Oldest-First Payment Allocation
// ========================================

export function allocatePayment(
  records: CollectionScheduleRecord[],
  borrowerCode: string,
  loanCode: string,
  cashReceived: number,
  penaltyAmount: number,
  acceptAdvance: boolean,
): PaymentAllocationResult {
  const received = toCentavos(cashReceived)
  const penalty = toCentavos(penaltyAmount)

  if (penalty > received) {
    throw new Error(
      'Penalty cannot exceed the cash received.',
    )
  }

  const loanPayment = received - penalty

  if (loanPayment <= 0) {
    throw new Error(
      'Payment must include an amount for the loan.',
    )
  }

  const eligible = records
    .filter(
      (record) =>
        record.borrowerCode === borrowerCode &&
        record.loanCode === loanCode &&
        record.status !== 'Paid' &&
        record.status !== 'Cancelled' &&
        record.status !== 'Settled Early' &&
        record.remainingAmount > 0,
    )
    .sort(
      (a, b) =>
        a.dueDate.localeCompare(b.dueDate) ||
        a.installmentNumber - b.installmentNumber,
    )

  if (eligible.length === 0) {
    throw new Error(
      'No unpaid installments are available for this loan.',
    )
  }

  const allocations: PaymentAllocation[] = []

  let remainingPayment = loanPayment

  for (const installment of eligible) {
    if (remainingPayment === 0) {
      break
    }

    const remaining = toCentavos(
      installment.remainingAmount,
    )

    const allocated = Math.min(
      remainingPayment,
      remaining,
    )

    if (allocated <= 0) {
      continue
    }

    allocations.push({
      id: crypto.randomUUID(),
      installmentCode: installment.installmentCode,
      loanCode: installment.loanCode,
      installmentNumber: installment.installmentNumber,
      amount: allocated / 100,
    })

    remainingPayment -= allocated
  }

  if (remainingPayment > 0 && !acceptAdvance) {
    throw new Error(
      'Payment exceeds the outstanding installments. Confirm advance credit before proceeding.',
    )
  }

  const allocatedTotal =
    loanPayment - remainingPayment

  return {
    allocations,

    regularAmount: allocatedTotal / 100,

    advanceAmount: remainingPayment / 100,

    penaltyAmount: penalty / 100,

    cashReceived: received / 100,

    remainingAdvance: remainingPayment / 100,

    totalAllocated: allocatedTotal / 100,
  }
}

// ========================================
// Update Installment Balances
// ========================================

export function applyPaymentAllocations(
  records: CollectionScheduleRecord[],
  allocations: PaymentAllocation[],
): CollectionScheduleRecord[] {
  const allocationMap = new Map<string, number>()

  for (const allocation of allocations) {
    const current =
      allocationMap.get(allocation.installmentCode) ?? 0

    allocationMap.set(
      allocation.installmentCode,
      current + toCentavos(allocation.amount),
    )
  }

  return records.map((record) => {
    const allocated = allocationMap.get(
      record.installmentCode,
    )

    if (!allocated) {
      return record
    }

    const remaining = toCentavos(
      record.remainingAmount,
    )

    if (allocated > remaining) {
      throw new Error(
        `Allocation exceeds installment balance: ${record.installmentCode}`,
      )
    }

    const newCredited =
      toCentavos(record.creditedAmount) + allocated

    const newRemaining = remaining - allocated

    return {
      ...record,

      creditedAmount: newCredited / 100,

      remainingAmount: newRemaining / 100,

      status:
        newRemaining === 0
          ? 'Paid'
          : 'Partial',
    }
  })
}
