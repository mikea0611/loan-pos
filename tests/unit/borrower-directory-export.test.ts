
import { describe, it, expect } from 'vitest'

import {
  generateBorrowerDirectoryExport,
  getBorrowersForExport,
  calculateDirectoryExportSummary,
} from '../../src/features/borrowers/utils/borrower-directory-export.utils'

import type {
  BorrowerDirectoryRecord,
} from '../../src/features/borrowers/types/borrower.types'

import type {
  BorrowerDirectoryExportFilters,
  BorrowerDirectoryExportRow,
} from '../../src/features/borrowers/types/borrower-statement.types'

// ========================================
// Test Data
// ========================================

const borrowers: BorrowerDirectoryRecord[] = [
  {
    id: 'borrower-001',
    borrowerCode: 'BR-0001',
    fullName: 'Maria Santos Dela Cruz',
    contactNumber: '09171234567',
    address: 'Angeles City',
    remarks: null,
    status: 'Active',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    archivedAt: null,
    archiveReason: null,
    financialSummary: {
      totalLoanAccounts: 1,
      activeLoanAccounts: 1,
      totalPrincipalReleased: 10000,
      totalAgreedPayable: 13000,
      totalLoanPayments: 2200,
      outstandingReceivables: 10800,
    },
  },
  {
    id: 'borrower-002',
    borrowerCode: 'BR-0002',
    fullName: 'Juan Reyes Garcia',
    contactNumber: '09181234567',
    address: 'Angeles City',
    remarks: null,
    status: 'Active',
    createdAt: '2026-12-02T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
    archivedAt: null,
    archiveReason: null,
    financialSummary: {
      totalLoanAccounts: 1,
      activeLoanAccounts: 1,
      totalPrincipalReleased: 10000,
      totalAgreedPayable: 13000,
      totalLoanPayments: 0,
      outstandingReceivables: 13000,
    },
  },
  {
    id: 'borrower-003',
    borrowerCode: 'BR-0003',
    fullName: 'Ana Mendoza Reyes',
    contactNumber: '09191234567',
    address: 'Angeles City',
    remarks: null,
    status: 'Active',
    createdAt: '2026-12-03T00:00:00.000Z',
    updatedAt: '2026-12-03T00:00:00.000Z',
    archivedAt: null,
    archiveReason: null,
    financialSummary: {
      totalLoanAccounts: 0,
      activeLoanAccounts: 0,
      totalPrincipalReleased: 0,
      totalAgreedPayable: 0,
      totalLoanPayments: 0,
      outstandingReceivables: 0,
    },
  },
]

// ========================================
// Default Filters
// ========================================

const defaultFilters: BorrowerDirectoryExportFilters = {
  filter: 'all',
  searchTerm: '',
  sort: 'newest',
}

// ========================================
// Directory Filtering Tests
// ========================================

describe('Borrower Directory Export Filtering', () => {
  it('returns all non-archived borrowers', () => {
    const result = getBorrowersForExport(
      borrowers,
      defaultFilters,
    )

    expect(result).toHaveLength(3)
  })

  it('returns borrowers with active loans', () => {
    const result = getBorrowersForExport(
      borrowers,
      {
        ...defaultFilters,
        filter: 'with-active-loans',
      },
    )

    expect(result).toHaveLength(2)
  })

  it('returns borrowers without active loans', () => {
    const result = getBorrowersForExport(
      borrowers,
      {
        ...defaultFilters,
        filter: 'no-active-loans',
      },
    )

    expect(result).toHaveLength(1)

    expect(result[0].borrowerCode)
      .toBe('BR-0003')
  })

  it('searches by borrower name', () => {
    const result = getBorrowersForExport(
      borrowers,
      {
        ...defaultFilters,
        searchTerm: 'maria',
      },
    )

    expect(result).toHaveLength(1)

    expect(result[0].borrowerCode)
      .toBe('BR-0001')
  })

  it('searches by borrower reference', () => {
    const result = getBorrowersForExport(
      borrowers,
      {
        ...defaultFilters,
        searchTerm: 'BR-0002',
      },
    )

    expect(result).toHaveLength(1)
  })

  it('sorts by borrower name', () => {
    const result = getBorrowersForExport(
      borrowers,
      {
        ...defaultFilters,
        sort: 'name-asc',
      },
    )

    expect(result[0].fullName)
      .toBe('Ana Mendoza Reyes')
  })

  it('does not apply pagination to export records', () => {
    const result = getBorrowersForExport(
      borrowers,
      defaultFilters,
    )

    expect(result).toHaveLength(3)
  })
})

// ========================================
// Export Summary Tests
// ========================================

describe('Borrower Directory Export Summary', () => {
  const rows: BorrowerDirectoryExportRow[] = [
    {
      borrowerCode: 'BR-0001',
      fullName: 'Maria Santos Dela Cruz',
      contactNumber: '09171234567',
      address: 'Angeles City',
      status: 'Active',
      totalLoanAccounts: 1,
      activeLoanAccounts: 1,
      outstandingReceivables: 10800,
      createdAt: '2026-12-01T00:00:00.000Z',
    },
    {
      borrowerCode: 'BR-0002',
      fullName: 'Juan Reyes Garcia',
      contactNumber: '09181234567',
      address: 'Angeles City',
      status: 'Active',
      totalLoanAccounts: 1,
      activeLoanAccounts: 1,
      outstandingReceivables: 13000,
      createdAt: '2026-12-02T00:00:00.000Z',
    },
    {
      borrowerCode: 'BR-0003',
      fullName: 'Ana Mendoza Reyes',
      contactNumber: '09191234567',
      address: 'Angeles City',
      status: 'Active',
      totalLoanAccounts: 0,
      activeLoanAccounts: 0,
      outstandingReceivables: 0,
      createdAt: '2026-12-03T00:00:00.000Z',
    },
  ]

  it('calculates borrower counts correctly', () => {
    const summary =
      calculateDirectoryExportSummary(rows)

    expect(summary.totalBorrowers).toBe(3)
    expect(summary.withActiveLoans).toBe(2)
    expect(summary.noActiveLoans).toBe(1)
    expect(summary.archivedBorrowers).toBe(0)
  })

  it('calculates loan account totals correctly', () => {
    const summary =
      calculateDirectoryExportSummary(rows)

    expect(summary.totalLoanAccounts).toBe(2)
    expect(summary.activeLoanAccounts).toBe(2)
  })

  it('calculates outstanding receivables', () => {
    const summary =
      calculateDirectoryExportSummary(rows)

    expect(
      summary.totalOutstandingReceivables,
    ).toBe(23800)
  })

  it('rejects invalid financial values', () => {
    const invalidRows = [
      {
        ...rows[0],
        outstandingReceivables: -100,
      },
    ]

    expect(() =>
      calculateDirectoryExportSummary(
        invalidRows,
      ),
    ).toThrow()
  })

  it('generates complete export data', () => {
    const result = generateBorrowerDirectoryExport(
      borrowers,
      defaultFilters,
      new Date('2026-12-28T12:00:00.000Z'),
    )

    expect(result.rows).toHaveLength(3)
    expect(result.summary.totalBorrowers).toBe(3)
    expect(result.isDemoData).toBe(true)
  })
})
