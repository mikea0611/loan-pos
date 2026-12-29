
import Decimal from 'decimal.js'

import type {
  CollectionScheduleRecord,
  CollectionSummary,
  CollectionTab,
  CollectionSort,
  CollectionWeekDay,
} from '../types/collection.types'

// ========================================
// Philippine Date
// ========================================

export function getCollectionToday(
  referenceDate: Date = new Date(),
): string {
  if (Number.isNaN(referenceDate.getTime())) {
    throw new Error('Invalid reference date.')
  }

  const parts = new Intl.DateTimeFormat(
    'en-CA',
    {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    },
  ).formatToParts(referenceDate)

  const year = parts.find(
    (part) => part.type === 'year',
  )?.value

  const month = parts.find(
    (part) => part.type === 'month',
  )?.value

  const day = parts.find(
    (part) => part.type === 'day',
  )?.value

  if (!year || !month || !day) {
    throw new Error(
      'Unable to determine Philippine date.',
    )
  }

  return `${year}-${month}-${day}`
}

// ========================================
// Validate Monetary Values
// ========================================

function toMoney(value: number): Decimal {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    Math.round(value * 100) !== value * 100
  ) {
    throw new Error('Invalid collection amount.')
  }

  return new Decimal(value)
}

// ========================================
// Validate Collection Records
// ========================================

export function validateCollectionRecord(
  record: CollectionScheduleRecord,
): void {
  const scheduled = toMoney(record.scheduledAmount)
  const credited = toMoney(record.creditedAmount)
  const remaining = toMoney(record.remainingAmount)
  const advance = toMoney(record.advanceApplied)

  if (
    !record.installmentCode ||
    !record.borrowerCode ||
    !record.loanCode
  ) {
    throw new Error(
      'Collection record is missing a reference.',
    )
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.dueDate)) {
    throw new Error('Invalid installment due date.')
  }

  const date = new Date(
    `${record.dueDate}T00:00:00Z`,
  )

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== record.dueDate
  ) {
    throw new Error('Invalid installment due date.')
  }

  if (
    !Number.isInteger(record.installmentNumber) ||
    !Number.isInteger(record.totalInstallments) ||
    record.installmentNumber < 1 ||
    record.totalInstallments < record.installmentNumber
  ) {
    throw new Error('Invalid installment sequence.')
  }

  if (
    !scheduled.equals(
      credited.plus(remaining),
    )
  ) {
    throw new Error(
      `Installment ${record.installmentCode} has an inconsistent balance.`,
    )
  }

  if (advance.greaterThan(credited)) {
    throw new Error(
      'Applied advance cannot exceed credited amount.',
    )
  }

  if (
    record.status === 'Paid' &&
    !remaining.isZero()
  ) {
    throw new Error(
      'A paid installment cannot have a remaining balance.',
    )
  }

  if (
    record.status === 'Cancelled' &&
    !remaining.isZero()
  ) {
    throw new Error(
      'A cancelled installment cannot remain collectible.',
    )
  }
}

// ========================================
// Classify Installment
// ========================================

export function getCollectionStatus(
  record: CollectionScheduleRecord,
  today: string,
): CollectionScheduleRecord['status'] {
  validateCollectionRecord(record)

  if (
    record.status === 'Cancelled' ||
    record.status === 'Settled Early' ||
    record.status === 'Paid'
  ) {
    return record.status
  }

  if (record.remainingAmount === 0) {
    return 'Paid'
  }

  if (record.dueDate < today) {
    return 'Delayed'
  }

  if (record.dueDate === today) {
    return 'Due Today'
  }

  return 'Upcoming'
}

// ========================================
// Filter Collections
// ========================================

export function filterCollections(
  records: CollectionScheduleRecord[],
  tab: CollectionTab,
  today: string,
): CollectionScheduleRecord[] {
  return records.filter((record) => {
    const status = getCollectionStatus(
      record,
      today,
    )

    switch (tab) {
      case 'today':
        return status === 'Due Today'

      case 'upcoming':
        return (
          status === 'Upcoming' ||
          status === 'Partial'
        )

      case 'delayed':
        return status === 'Delayed'

      case 'all':
        return (
          status !== 'Cancelled' &&
          status !== 'Settled Early'
        )
    }
  })
}

// ========================================
// Search Collections
// ========================================

export function searchCollections(
  records: CollectionScheduleRecord[],
  searchTerm: string,
): CollectionScheduleRecord[] {
  const query = searchTerm
    .trim()
    .toLocaleLowerCase('en-PH')

  if (!query) {
    return records
  }

  return records.filter((record) =>
    [
      record.borrowerName,
      record.borrowerCode,
      record.loanCode,
      record.installmentCode,
      record.contactNumber ?? '',
    ].some((value) =>
      value
        .toLocaleLowerCase('en-PH')
        .includes(query),
    ),
  )
}

// ========================================
// Sort Collections
// ========================================

export function sortCollections(
  records: CollectionScheduleRecord[],
  sort: CollectionSort,
): CollectionScheduleRecord[] {
  return [...records].sort((a, b) => {
    switch (sort) {
      case 'oldest-due':
        return (
          a.dueDate.localeCompare(b.dueDate) ||
          a.installmentCode.localeCompare(
            b.installmentCode,
          )
        )

      case 'newest-due':
        return (
          b.dueDate.localeCompare(a.dueDate) ||
          a.installmentCode.localeCompare(
            b.installmentCode,
          )
        )

      case 'highest-balance':
        return (
          b.remainingAmount - a.remainingAmount ||
          a.dueDate.localeCompare(b.dueDate)
        )

      case 'borrower-asc':
        return a.borrowerName.localeCompare(
          b.borrowerName,
          'en-PH',
          { sensitivity: 'base' },
        )
    }
  })
}

// ========================================
// Calculate Collection Summary
// ========================================

export function calculateCollectionSummary(
  records: CollectionScheduleRecord[],
  today: string,
): CollectionSummary {
  let dueToday = new Decimal(0)
  let upcoming = new Decimal(0)
  let overdue = new Decimal(0)

  const collectedToday = new Decimal(0)

  let dueTodayCount = 0
  let upcomingCount = 0
  let overdueCount = 0

  const collectedTodayCount = 0

  for (const record of records) {
    const status = getCollectionStatus(
      record,
      today,
    )

    if (
      status === 'Cancelled' ||
      status === 'Settled Early'
    ) {
      continue
    }

    const remaining = toMoney(
      record.remainingAmount,
    )

    if (status === 'Due Today') {
      dueToday = dueToday.plus(remaining)
      dueTodayCount++
    }

    if (
      status === 'Upcoming' ||
      status === 'Partial'
    ) {
      upcoming = upcoming.plus(remaining)
      upcomingCount++
    }

    if (status === 'Delayed') {
      overdue = overdue.plus(remaining)
      overdueCount++
    }
  }

  const totalExpected = dueToday
    .plus(upcoming)
    .plus(overdue)

  return {
    dueToday: dueToday.toNumber(),
    dueTodayCount,

    upcoming: upcoming.toNumber(),
    upcomingCount,

    overdue: overdue.toNumber(),
    overdueCount,

    collectedToday: collectedToday.toNumber(),
    collectedTodayCount,

    totalExpected: totalExpected.toNumber(),
    totalCollected: collectedToday.toNumber(),
    totalRemaining: totalExpected.toNumber(),
  }
}

// ========================================
// Weekly Calendar
// ========================================

export function getCollectionWeek(
  referenceDate: Date = new Date(),
  records: CollectionScheduleRecord[] = [],
): CollectionWeekDay[] {
  const today = getCollectionToday(referenceDate)

  const current = new Date(
    `${today}T00:00:00Z`,
  )

  const dayOfWeek = current.getUTCDay()

  const mondayOffset =
    dayOfWeek === 0
      ? -6
      : 1 - dayOfWeek

  current.setUTCDate(
    current.getUTCDate() + mondayOffset,
  )

  return Array.from(
    { length: 7 },
    (_, index) => {
      const date = new Date(current)

      date.setUTCDate(
        date.getUTCDate() + index,
      )

      const dateString =
        date.toISOString().slice(0, 10)

      const dayRecords = records.filter(
        (record) => {
          const status = getCollectionStatus(
            record,
            today,
          )

          return (
            record.dueDate === dateString &&
            status !== 'Cancelled' &&
            status !== 'Settled Early' &&
            status !== 'Paid'
          )
        },
      )

      const amount = dayRecords.reduce(
        (total, record) =>
          total.plus(
            toMoney(record.remainingAmount),
          ),
        new Decimal(0),
      )

      return {
        date: dateString,

        label: new Intl.DateTimeFormat(
          'en-PH',
          {
            weekday: 'short',
            timeZone: 'UTC',
          },
        ).format(date),

        dayNumber: date.getUTCDate(),

        expectedAmount: amount.toNumber(),

        installmentCount: dayRecords.length,

        isToday: dateString === today,
      }
    },
  )
}

// ========================================
// Currency Formatter
// ========================================

export function formatCollectionCurrency(
  value: number,
): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

// ========================================
// Date Formatter
// ========================================

export function formatCollectionDate(
  value: string,
): string {
  const [year, month, day] =
    value.split('-').map(Number)

  const date = new Date(
    Date.UTC(year, month - 1, day),
  )

  return new Intl.DateTimeFormat('en-PH', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}
