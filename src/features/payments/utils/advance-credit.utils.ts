
import type {
  AdvanceCredit,
  AdvanceCreditApplication,
} from '../types/payment.types'

import type {
  CollectionScheduleRecord,
} from '../../collections/types/collection.types'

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

export interface AdvanceApplicationResult {
  updatedCredit: AdvanceCredit
  updatedSchedules: CollectionScheduleRecord[]
  applications: AdvanceCreditApplication[]
  totalApplied: number
}

export function applyAdvanceCredit(
  credit: AdvanceCredit,
  schedules: CollectionScheduleRecord[],
  appliedAt: string,
): AdvanceApplicationResult {
  const available = toCentavos(credit.balance)

  if (available <= 0) {
    throw new Error('No advance credit is available.')
  }

  const eligible = schedules
    .filter(
      (record) =>
        record.borrowerCode === credit.borrowerCode &&
        record.loanCode === credit.loanCode &&
        record.remainingAmount > 0 &&
        record.status !== 'Paid' &&
        record.status !== 'Cancelled' &&
        record.status !== 'Settled Early',
    )
    .sort(
      (a, b) =>
        a.dueDate.localeCompare(b.dueDate) ||
        a.installmentNumber - b.installmentNumber,
    )

  if (eligible.length === 0) {
    throw new Error(
      'No unpaid installments are available.',
    )
  }

  let remaining = available

  const allocations = new Map<string, number>()

  const applications: AdvanceCreditApplication[] = []

  for (const installment of eligible) {
    if (remaining <= 0) {
      break
    }

    const due = toCentavos(installment.remainingAmount)

    const applied = Math.min(remaining, due)

    if (applied <= 0) {
      continue
    }

    allocations.set(
      installment.installmentCode,
      applied,
    )

    applications.push({
      id: crypto.randomUUID(),
      borrowerCode: credit.borrowerCode,
      loanCode: credit.loanCode,
      installmentCode: installment.installmentCode,
      amount: applied / 100,
      appliedAt,
    })

    remaining -= applied
  }

  const updatedSchedules = schedules.map((record) => {
    const applied = allocations.get(
      record.installmentCode,
    )

    if (!applied) {
      return record
    }

    const newCredited =
      toCentavos(record.creditedAmount) + applied

    const newRemaining =
      toCentavos(record.remainingAmount) - applied

    return {
      ...record,
      creditedAmount: newCredited / 100,
      remainingAmount: newRemaining / 100,
      advanceApplied:
        record.advanceApplied + applied / 100,
      status:
        newRemaining === 0
          ? 'Paid' as const
          : 'Partial' as const,
    }
  })

  const totalApplied = available - remaining

  return {
    updatedCredit: {
      ...credit,
      balance: remaining / 100,
      updatedAt: appliedAt,
    },

    updatedSchedules,

    applications,

    totalApplied: totalApplied / 100,
  }
}
