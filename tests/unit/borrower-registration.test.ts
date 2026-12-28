
import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  borrowerSchema,
  borrowerFormDefaults,
} from '@/features/borrowers/schemas/borrower.schema'

import {
  borrowersMockData,
} from '@/features/borrowers/data/borrowers.mock'

import {
  findDuplicateBorrowers,
  generateBorrowerCode,
  createDemoBorrower,
} from '@/features/borrowers/utils/borrower-registration.utils'

const validValues = {
  ...borrowerFormDefaults,
  fullName: 'Ana Mendoza Reyes',
}

describe('borrowerSchema', () => {
  it('requires a full name', () => {
    expect(
      borrowerSchema.safeParse(
        borrowerFormDefaults,
      ).success,
    ).toBe(false)
  })

  it('rejects whitespace-only names', () => {
    expect(
      borrowerSchema.safeParse({
        ...validValues,
        fullName: '   ',
      }).success,
    ).toBe(false)
  })

  it('rejects names containing only numbers', () => {
    expect(
      borrowerSchema.safeParse({
        ...validValues,
        fullName: '123456',
      }).success,
    ).toBe(false)
  })

  it('accepts names with accents and hyphens', () => {
    expect(
      borrowerSchema.safeParse({
        ...validValues,
        fullName: 'María Anne-Reyes',
      }).success,
    ).toBe(true)
  })

  it('allows optional fields to remain empty', () => {
    expect(
      borrowerSchema.safeParse(
        validValues,
      ).success,
    ).toBe(true)
  })

  it('accepts Philippine mobile numbers', () => {
    expect(
      borrowerSchema.safeParse({
        ...validValues,
        contactNumber: '09123456789',
      }).success,
    ).toBe(true)
  })

  it('accepts international contact format', () => {
    expect(
      borrowerSchema.safeParse({
        ...validValues,
        contactNumber: '+63 912 345 6789',
      }).success,
    ).toBe(true)
  })

  it('rejects alphabetic contact numbers', () => {
    expect(
      borrowerSchema.safeParse({
        ...validValues,
        contactNumber: 'abc123',
      }).success,
    ).toBe(false)
  })

  it('rejects contact numbers that are too short', () => {
    expect(
      borrowerSchema.safeParse({
        ...validValues,
        contactNumber: '123',
      }).success,
    ).toBe(false)
  })

  it('rejects excessively long addresses', () => {
    expect(
      borrowerSchema.safeParse({
        ...validValues,
        address: 'a'.repeat(501),
      }).success,
    ).toBe(false)
  })

  it('rejects excessively long remarks', () => {
    expect(
      borrowerSchema.safeParse({
        ...validValues,
        remarks: 'a'.repeat(1001),
      }).success,
    ).toBe(false)
  })

  it('trims surrounding whitespace', () => {
    const result = borrowerSchema.parse({
      ...validValues,
      fullName: '  Ana Mendoza Reyes  ',
    })

    expect(result.fullName)
      .toBe('Ana Mendoza Reyes')
  })
})

describe('findDuplicateBorrowers', () => {
  it('detects a matching full name', () => {
    const result = findDuplicateBorrowers(
      borrowersMockData,
      {
        ...validValues,
        fullName: 'Maria Santos Dela Cruz',
      },
    )

    expect(result).toHaveLength(1)

    expect(result[0].borrower.borrowerCode)
      .toBe('BR-0001')
  })

  it('ignores name casing and extra spaces', () => {
    const result = findDuplicateBorrowers(
      borrowersMockData,
      {
        ...validValues,
        fullName: '  MARIA  SANTOS DELA CRUZ ',
      },
    )

    expect(result).toHaveLength(1)
  })

  it('does not match empty contact numbers', () => {
    const result = findDuplicateBorrowers(
      borrowersMockData,
      validValues,
    )

    expect(result).toHaveLength(0)
  })

  it('normalizes Philippine contact numbers', () => {
    const existing = [
      {
        ...borrowersMockData[0],
        contactNumber: '09123456789',
      },
    ]

    const result = findDuplicateBorrowers(
      existing,
      {
        ...validValues,
        contactNumber: '+63 912 345 6789',
      },
    )

    expect(result).toHaveLength(1)

    expect(result[0].reasons)
      .toContain('Matching contact number')
  })

  it('also detects archived borrowers', () => {
    const existing = [
      {
        ...borrowersMockData[0],
        status: 'Archived' as const,
      },
    ]

    const result = findDuplicateBorrowers(
      existing,
      {
        ...validValues,
        fullName: 'Maria Santos Dela Cruz',
      },
    )

    expect(result).toHaveLength(1)
  })
})

describe('generateBorrowerCode', () => {
  it('generates the first borrower reference', () => {
    expect(
      generateBorrowerCode([]),
    ).toBe('BR-0001')
  })

  it('continues from existing references', () => {
    expect(
      generateBorrowerCode(borrowersMockData),
    ).toBe('BR-0003')
  })

  it('uses the highest existing reference', () => {
    const records = [
      {
        ...borrowersMockData[0],
        borrowerCode: 'BR-0010',
        status: 'Archived' as const,
      },
      borrowersMockData[1],
    ]

    expect(
      generateBorrowerCode(records),
    ).toBe('BR-0011')
  })
})

describe('createDemoBorrower', () => {
  it('creates a new active borrower', () => {
    const borrower = createDemoBorrower(
      validValues,
      borrowersMockData,
    )

    expect(borrower.borrowerCode)
      .toBe('BR-0003')

    expect(borrower.fullName)
      .toBe('Ana Mendoza Reyes')

    expect(borrower.status)
      .toBe('Active')
  })

  it('initializes all financial values to zero', () => {
    const borrower = createDemoBorrower(
      validValues,
      borrowersMockData,
    )

    expect(borrower.financialSummary)
      .toEqual({
        totalLoanAccounts: 0,
        activeLoanAccounts: 0,
        totalPrincipalReleased: 0,
        totalAgreedPayable: 0,
        totalLoanPayments: 0,
        outstandingReceivables: 0,
      })
  })

  it('stores empty optional fields as null', () => {
    const borrower = createDemoBorrower(
      validValues,
      borrowersMockData,
    )

    expect(borrower.contactNumber).toBeNull()
    expect(borrower.address).toBeNull()
    expect(borrower.remarks).toBeNull()
  })

  it('initializes documents and archive information', () => {
    const borrower = createDemoBorrower(
      validValues,
      borrowersMockData,
    )

    expect(borrower.documents).toEqual([])
    expect(borrower.archivedAt).toBeNull()
    expect(borrower.archiveReason).toBeNull()
  })

  it('does not modify the original records', () => {
    const originalLength =
      borrowersMockData.length

    createDemoBorrower(
      validValues,
      borrowersMockData,
    )

    expect(borrowersMockData)
      .toHaveLength(originalLength)
  })

  it('generates different identifiers', () => {
    const first = createDemoBorrower(
      validValues,
      borrowersMockData,
    )

    const second = createDemoBorrower(
      validValues,
      [...borrowersMockData, first],
    )

    expect(first.id).not.toBe(second.id)

    expect(second.borrowerCode)
      .toBe('BR-0004')
  })
})
