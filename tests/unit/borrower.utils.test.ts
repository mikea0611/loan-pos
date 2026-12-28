
import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  borrowersMockData,
} from '@/features/borrowers/data/borrowers.mock'

import {
  calculateBorrowersSummary,
  getBorrowerLoanStatus,
  filterBorrowers,
  normalizeBorrowerName,
  normalizeContactNumber,
  searchBorrowers,
  canArchiveBorrower,
} from '@/features/borrowers/utils/borrower.utils'

import type {
  BorrowerDirectoryRecord,
} from '@/features/borrowers/types/borrower.types'

const activeBorrower = borrowersMockData[0]

const inactiveBorrower: BorrowerDirectoryRecord = {
  ...activeBorrower,

  id: 'test-borrower-003',
  borrowerCode: 'BR-TEST-003',
  fullName: 'Test Borrower Without Loans',

  financialSummary: {
    totalLoanAccounts: 0,
    activeLoanAccounts: 0,
    totalPrincipalReleased: 0,
    totalAgreedPayable: 0,
    totalLoanPayments: 0,
    outstandingReceivables: 0,
  },
}

const archivedBorrower: BorrowerDirectoryRecord = {
  ...inactiveBorrower,

  id: 'test-borrower-004',
  borrowerCode: 'BR-TEST-004',
  fullName: 'Test Archived Borrower',

  status: 'Archived',
  archivedAt: '2026-12-27T10:00:00+08:00',
  archiveReason: 'Demonstration test',
}

const testBorrowers = [
  ...borrowersMockData,
  inactiveBorrower,
  archivedBorrower,
]

describe('calculateBorrowersSummary', () => {
  it('calculates the original demonstration totals', () => {
    expect(
      calculateBorrowersSummary(borrowersMockData),
    ).toEqual({
      totalBorrowers: 2,
      withActiveLoans: 2,
      noActiveLoans: 0,
      archivedBorrowers: 0,
    })
  })

  it('separates archived borrowers from active records', () => {
    expect(
      calculateBorrowersSummary(testBorrowers),
    ).toEqual({
      totalBorrowers: 3,
      withActiveLoans: 2,
      noActiveLoans: 1,
      archivedBorrowers: 1,
    })
  })

  it('handles an empty borrower directory', () => {
    expect(
      calculateBorrowersSummary([]),
    ).toEqual({
      totalBorrowers: 0,
      withActiveLoans: 0,
      noActiveLoans: 0,
      archivedBorrowers: 0,
    })
  })
})

describe('getBorrowerLoanStatus', () => {
  it('identifies borrowers with active loans', () => {
    expect(
      getBorrowerLoanStatus(activeBorrower),
    ).toBe('With Active Loans')
  })

  it('identifies borrowers without active loans', () => {
    expect(
      getBorrowerLoanStatus(inactiveBorrower),
    ).toBe('No Active Loans')
  })

  it('identifies archived borrowers', () => {
    expect(
      getBorrowerLoanStatus(archivedBorrower),
    ).toBe('Archived')
  })
})

describe('filterBorrowers', () => {
  it('excludes archived borrowers from all borrowers', () => {
    expect(
      filterBorrowers(testBorrowers, 'all'),
    ).toHaveLength(3)
  })

  it('filters borrowers with active loans', () => {
    expect(
      filterBorrowers(
        testBorrowers,
        'with-active-loans',
      ),
    ).toHaveLength(2)
  })

  it('filters borrowers without active loans', () => {
    expect(
      filterBorrowers(
        testBorrowers,
        'no-active-loans',
      ),
    ).toHaveLength(1)
  })

  it('filters archived borrowers', () => {
    expect(
      filterBorrowers(testBorrowers, 'archived'),
    ).toEqual([archivedBorrower])
  })
})

describe('borrower normalization', () => {
  it('normalizes capitalization and extra spaces', () => {
    expect(
      normalizeBorrowerName('  MARIA   SANTOS  '),
    ).toBe('maria santos')
  })

  it('normalizes Philippine international numbers', () => {
    expect(
      normalizeContactNumber('+63 912 345 6789'),
    ).toBe('09123456789')
  })

  it('normalizes local contact numbers', () => {
    expect(
      normalizeContactNumber('0912-345-6789'),
    ).toBe('09123456789')
  })
})

describe('searchBorrowers', () => {
  it('searches names regardless of capitalization', () => {
    expect(
      searchBorrowers(borrowersMockData, 'MARIA'),
    ).toEqual([activeBorrower])
  })

  it('searches borrower reference codes', () => {
    expect(
      searchBorrowers(borrowersMockData, 'BR-0002'),
    ).toEqual([borrowersMockData[1]])
  })

  it('returns all supplied records for an empty query', () => {
    expect(
      searchBorrowers(borrowersMockData, '  '),
    ).toEqual(borrowersMockData)
  })

  it('returns no records for an unmatched query', () => {
    expect(
      searchBorrowers(
        borrowersMockData,
        'Unknown Borrower',
      ),
    ).toHaveLength(0)
  })

  it('searches normalized contact numbers', () => {
    const borrowerWithContact = {
      ...activeBorrower,
      contactNumber: '+63 912 345 6789',
    }

    expect(
      searchBorrowers(
        [borrowerWithContact],
        '09123456789',
      ),
    ).toEqual([borrowerWithContact])
  })
})

describe('canArchiveBorrower', () => {
  it('prevents archiving borrowers with active loans', () => {
    expect(
      canArchiveBorrower(activeBorrower),
    ).toBe(false)
  })

  it('prevents archiving outstanding balances', () => {
    expect(
      canArchiveBorrower({
        ...inactiveBorrower,
        financialSummary: {
          ...inactiveBorrower.financialSummary,
          outstandingReceivables: 500,
        },
      }),
    ).toBe(false)
  })

  it('allows eligible borrowers to be archived', () => {
    expect(
      canArchiveBorrower(inactiveBorrower),
    ).toBe(true)
  })

  it('prevents archiving an already archived borrower', () => {
    expect(
      canArchiveBorrower(archivedBorrower),
    ).toBe(false)
  })
})
