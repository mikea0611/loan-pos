
import type {
  BorrowerDirectoryRecord,
} from '../types/borrower.types'

import type {
  BorrowerDirectoryExportFilters,
  BorrowerDirectoryExportRow,
  BorrowerDirectoryExportSummary,
  BorrowerDirectoryExportData,
} from '../types/borrower-statement.types'

import {
  sortBorrowers,
} from './borrower-directory.utils'

// ========================================
// Search Borrowers
// ========================================

function searchBorrowers(
  borrowers: BorrowerDirectoryRecord[],
  searchTerm: string,
): BorrowerDirectoryRecord[] {
  const normalizedSearch =
    searchTerm.trim().toLocaleLowerCase('en-PH')

  if (!normalizedSearch) {
    return borrowers
  }

  return borrowers.filter((borrower) => {
    const searchableFields = [
      borrower.fullName,
      borrower.borrowerCode,
      borrower.contactNumber ?? '',
      borrower.address ?? '',
    ]

    return searchableFields.some((field) =>
      field
        .toLocaleLowerCase('en-PH')
        .includes(normalizedSearch),
    )
  })
}

// ========================================
// Filter Borrowers
// ========================================

function filterBorrowers(
  borrowers: BorrowerDirectoryRecord[],
  filter: BorrowerDirectoryExportFilters['filter'],
): BorrowerDirectoryRecord[] {
  switch (filter) {
    case 'all':
      return borrowers.filter(
        (borrower) =>
          borrower.status !== 'Archived',
      )

    case 'with-active-loans':
      return borrowers.filter(
        (borrower) =>
          borrower.status !== 'Archived' &&
          borrower.financialSummary.activeLoanAccounts > 0,
      )

    case 'no-active-loans':
      return borrowers.filter(
        (borrower) =>
          borrower.status !== 'Archived' &&
          borrower.financialSummary.activeLoanAccounts === 0,
      )

    case 'archived':
      return borrowers.filter(
        (borrower) =>
          borrower.status === 'Archived',
      )

    default: {
      const exhaustiveCheck: never = filter

      throw new Error(
        `Unsupported borrower filter: ${exhaustiveCheck}`,
      )
    }
  }
}

// ========================================
// Get All Matching Borrowers
// ========================================

export function getBorrowersForExport(
  borrowers: BorrowerDirectoryRecord[],
  filters: BorrowerDirectoryExportFilters,
): BorrowerDirectoryRecord[] {
  let results = filterBorrowers(
    borrowers,
    filters.filter,
  )

  results = searchBorrowers(
    results,
    filters.searchTerm,
  )

  results = sortBorrowers(
    results,
    filters.sort,
  )

  // Export all matching records.
  // Do not apply directory pagination.

  return results
}

// ========================================
// Map Borrower to Export Row
// ========================================

function mapBorrowerExportRow(
  borrower: BorrowerDirectoryRecord,
): BorrowerDirectoryExportRow {
  return {
    borrowerCode: borrower.borrowerCode,
    fullName: borrower.fullName,
    contactNumber: borrower.contactNumber,
    address: borrower.address,
    status: borrower.status,

    totalLoanAccounts:
      borrower.financialSummary.totalLoanAccounts,

    activeLoanAccounts:
      borrower.financialSummary.activeLoanAccounts,

    outstandingReceivables:
      borrower.financialSummary.outstandingReceivables,

    createdAt: borrower.createdAt,
  }
}

// ========================================
// Calculate Financial Summary
// ========================================

function sumMoney(
  records: BorrowerDirectoryExportRow[],
  selector: (
    record: BorrowerDirectoryExportRow,
  ) => number,
): number {
  const totalInCentavos = records.reduce(
    (total, record) => {
      const value = selector(record)

      if (
        !Number.isFinite(value) ||
        value < 0 ||
        Math.round(value * 100) !== value * 100
      ) {
        throw new Error(
          'Invalid financial value detected during directory export.',
        )
      }

      const centavos = Math.round(value * 100)

      if (
        !Number.isSafeInteger(centavos) ||
        !Number.isSafeInteger(total + centavos)
      ) {
        throw new Error(
          'Financial total exceeds the supported technical limit.',
        )
      }

      return total + centavos
    },
    0,
  )

  return totalInCentavos / 100
}

// ========================================
// Calculate Export Summary
// ========================================

export function calculateDirectoryExportSummary(
  records: BorrowerDirectoryExportRow[],
): BorrowerDirectoryExportSummary {
  const activeRecords = records.filter(
    (record) => record.status === 'Active',
  )

  const archivedRecords = records.filter(
    (record) => record.status === 'Archived',
  )

  const withActiveLoans = activeRecords.filter(
    (record) =>
      record.activeLoanAccounts > 0,
  )

  const noActiveLoans = activeRecords.filter(
    (record) =>
      record.activeLoanAccounts === 0,
  )

  return {
    totalBorrowers: records.length,

    withActiveLoans:
      withActiveLoans.length,

    noActiveLoans:
      noActiveLoans.length,

    archivedBorrowers:
      archivedRecords.length,

    totalLoanAccounts:
      records.reduce(
        (total, record) => {
          if (
            !Number.isSafeInteger(record.totalLoanAccounts) ||
            record.totalLoanAccounts < 0
          ) {
            throw new Error(
              'Invalid loan account count.',
            )
          }

          return total + record.totalLoanAccounts
        },
        0,
      ),

    activeLoanAccounts:
      records.reduce(
        (total, record) => {
          if (
            !Number.isSafeInteger(record.activeLoanAccounts) ||
            record.activeLoanAccounts < 0
          ) {
            throw new Error(
              'Invalid active loan account count.',
            )
          }

          return total + record.activeLoanAccounts
        },
        0,
      ),

    totalOutstandingReceivables:
      sumMoney(
        records,
        (record) =>
          record.outstandingReceivables,
      ),
  }
}

// ========================================
// Generate Directory Export Data
// ========================================

export function generateBorrowerDirectoryExport(
  borrowers: BorrowerDirectoryRecord[],
  filters: BorrowerDirectoryExportFilters,
  referenceDate: Date = new Date(),
): BorrowerDirectoryExportData {
  if (
    Number.isNaN(referenceDate.getTime())
  ) {
    throw new Error(
      'Invalid export generation date.',
    )
  }

  const matchingBorrowers =
    getBorrowersForExport(
      borrowers,
      filters,
    )

  const rows = matchingBorrowers.map(
    mapBorrowerExportRow,
  )

  const summary =
    calculateDirectoryExportSummary(rows)

  return {
    generatedAt: referenceDate.toISOString(),
    isDemoData: true,

    filters: {
      filter: filters.filter,
      searchTerm: filters.searchTerm,
      sort: filters.sort,
    },

    rows,
    summary,
  }
}
