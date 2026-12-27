
import Decimal from 'decimal.js'

interface CollectionAmount {
  scheduledAmount: number
  creditedAmount: number
  remainingAmount: number
}

export function calculateScheduleTotals(
  collections: CollectionAmount[],
) {
  const expected = collections.reduce(
    (total, collection) =>
      total.plus(collection.scheduledAmount),
    new Decimal(0),
  )

  const collected = collections.reduce(
    (total, collection) =>
      total.plus(collection.creditedAmount),
    new Decimal(0),
  )

  const remaining = collections.reduce(
    (total, collection) =>
      total.plus(collection.remainingAmount),
    new Decimal(0),
  )

  return {
    expected: expected.toNumber(),
    collected: collected.toNumber(),
    remaining: remaining.toNumber(),
  }
}

export function calculateDaysOverdue(
  dueDate: string,
  asOfDate: string,
): number {
  const due = Date.parse(`${dueDate}T00:00:00Z`)
  const current = Date.parse(`${asOfDate}T00:00:00Z`)

  if (
    !Number.isFinite(due) ||
    !Number.isFinite(current)
  ) {
    return 0
  }

  const millisecondsPerDay = 24 * 60 * 60 * 1000

  return Math.max(
    0,
    Math.floor(
      (current - due) / millisecondsPerDay,
    ),
  )
}
