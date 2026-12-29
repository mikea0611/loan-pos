import {
  filterCollections,
  searchCollections,
  sortCollections,
  getCollectionStatus,
} from './collection-dashboard.utils'

import type {
  CollectionScheduleRecord,
  CollectionTab,
  CollectionSort,
} from '../types/collection.types'

export interface CollectionReportFilters {
  tab: CollectionTab
  searchTerm: string
  sort: CollectionSort
  selectedDate: string
  startDate: string
  endDate: string
}

export interface CollectionReportRow {
  installmentCode: string
  borrowerCode: string
  borrowerName: string
  loanCode: string
  installmentNumber: number
  totalInstallments: number
  dueDate: string
  status: string
  scheduledAmount: number
  creditedAmount: number
  advanceApplied: number
  remainingAmount: number
}

export interface CollectionReportSummary {
  installmentCount: number
  borrowerCount: number
  scheduledAmount: number
  creditedAmount: number
  advanceApplied: number
  remainingAmount: number
  dueTodayAmount: number
  overdueAmount: number
  upcomingAmount: number
}

export interface CollectionReportData {
  generatedAt: string
  today: string
  isDemoData: boolean
  filters: CollectionReportFilters
  rows: CollectionReportRow[]
  summary: CollectionReportSummary
}

export const collectionReportTabLabels: Record<
  CollectionTab,
  string
> = {
  today: 'Today',
  upcoming: 'Upcoming',
  delayed: 'Delayed',
  all: 'All Schedules',
}

export const collectionReportSortLabels: Record<
  CollectionSort,
  string
> = {
  'oldest-due': 'Oldest Due Date',
  'newest-due': 'Newest Due Date',
  'highest-balance': 'Highest Remaining Balance',
  'borrower-asc': 'Borrower Name A–Z',
}

export function isValidReportDate(
  value: string,
): boolean {
  if (!value) {
    return true
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const date = new Date(
    `${value}T00:00:00Z`,
  )

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  )
}

export function validateCollectionReportFilters(
  filters: CollectionReportFilters,
): string | null {
  if (
    !isValidReportDate(filters.selectedDate) ||
    !isValidReportDate(filters.startDate) ||
    !isValidReportDate(filters.endDate)
  ) {
    return 'Enter valid report dates.'
  }

  if (
    filters.startDate &&
    filters.endDate &&
    filters.startDate > filters.endDate
  ) {
    return 'Start date cannot be later than end date.'
  }

  return null
}

function sumMoney(
  amounts: number[],
): number {
  return (
    amounts.reduce(
      (total, amount) =>
        total + Math.round(amount * 100),
      0,
    ) / 100
  )
}

export function summarizeCollectionReport(
  rows: CollectionReportRow[],
  today: string,
): CollectionReportSummary {
  return {
    installmentCount: rows.length,

    borrowerCount: new Set(
      rows.map((row) => row.borrowerCode),
    ).size,

    scheduledAmount: sumMoney(
      rows.map((row) => row.scheduledAmount),
    ),

    creditedAmount: sumMoney(
      rows.map((row) => row.creditedAmount),
    ),

    advanceApplied: sumMoney(
      rows.map((row) => row.advanceApplied),
    ),

    remainingAmount: sumMoney(
      rows.map((row) => row.remainingAmount),
    ),

    dueTodayAmount: sumMoney(
      rows
        .filter(
          (row) =>
            row.dueDate === today &&
            row.remainingAmount > 0,
        )
        .map((row) => row.remainingAmount),
    ),

    overdueAmount: sumMoney(
      rows
        .filter(
          (row) =>
            row.dueDate < today &&
            row.remainingAmount > 0,
        )
        .map((row) => row.remainingAmount),
    ),

    upcomingAmount: sumMoney(
      rows
        .filter(
          (row) =>
            row.dueDate > today &&
            row.remainingAmount > 0,
        )
        .map((row) => row.remainingAmount),
    ),
  }
}

export function buildCollectionReport(
  schedules: CollectionScheduleRecord[],
  filters: CollectionReportFilters,
  today: string,
  generatedAt = new Date().toISOString(),
): CollectionReportData {
  const validationError =
    validateCollectionReportFilters(filters)

  if (validationError) {
    throw new Error(validationError)
  }

  // Exclude closed, non-collectible schedules.
  // The original schedule records are preserved.

  const eligibleSchedules = schedules.filter(
    (record) =>
      record.status !== 'Cancelled' &&
      record.status !== 'Settled Early',
  )

  let records = filterCollections(
    eligibleSchedules,
    filters.tab,
    today,
  )

  // Apply selected calendar date.

  if (filters.selectedDate) {
    records = records.filter(
      (record) =>
        record.dueDate === filters.selectedDate,
    )
  }

  // Apply optional report date range.

  if (filters.startDate) {
    records = records.filter(
      (record) =>
        record.dueDate >= filters.startDate,
    )
  }

  if (filters.endDate) {
    records = records.filter(
      (record) =>
        record.dueDate <= filters.endDate,
    )
  }

  records = searchCollections(
    records,
    filters.searchTerm,
  )

  records = sortCollections(
    records,
    filters.sort,
  )

  const rows: CollectionReportRow[] =
    records.map((record) => ({
      installmentCode:
        record.installmentCode,

      borrowerCode:
        record.borrowerCode,

      borrowerName:
        record.borrowerName,

      loanCode:
        record.loanCode,

      installmentNumber:
        record.installmentNumber,

      totalInstallments:
        record.totalInstallments,

      dueDate:
        record.dueDate,

      status:
        getCollectionStatus(record, today),

      scheduledAmount:
        record.scheduledAmount,

      creditedAmount:
        record.creditedAmount,

      advanceApplied:
        record.advanceApplied,

      remainingAmount:
        record.remainingAmount,
    }))

  return {
    generatedAt,
    today,
    isDemoData: true,

    filters: {
      ...filters,
    },

    rows,

    summary:
      summarizeCollectionReport(
        rows,
        today,
      ),
  }
}

export function getCollectionReportFilterLines(
  filters: CollectionReportFilters,
): string[] {
  return [
    `Collection tab: ${collectionReportTabLabels[filters.tab]}`,

    `Search: ${filters.searchTerm.trim() || 'None'}`,

    `Selected date: ${filters.selectedDate || 'None'}`,

    `Due-date range: ${filters.startDate || 'Any'} to ${filters.endDate || 'Any'}`,

    `Sort: ${collectionReportSortLabels[filters.sort]}`,
  ]
}

export function formatCollectionReportMoney(
  amount: number,
): string {
  return `PHP ${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function getCollectionReportFilename(
  report: CollectionReportData,
  extension: 'pdf' | 'xlsx',
): string {
  return [
    'Loan-POS',
    'Collections',
    report.filters.tab,
    report.today,
  ].join('-') + `.${extension}`
}