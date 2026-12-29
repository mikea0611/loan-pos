
import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  borrowersMockData,
} from '@/features/borrowers/data/borrowers.mock'

import {
  borrowerActiveLoansMockData,
} from '@/features/borrowers/data/borrower-loans.mock'

import {
  findBorrowerByCode,
  getBorrowerActiveLoans,
  calculateInstallmentProgress,
} from '@/features/borrowers/utils/borrower-profile.utils'

import {
  createDemoBorrower,
} from '@/features/borrowers/utils/borrower-registration.utils'

import {
  borrowerFormDefaults,
} from '@/features/borrowers/schemas/borrower.schema'

describe('findBorrowerByCode', () => {
  it('finds Maria by borrower reference', () => {
    const borrower = findBorrowerByCode(
      borrowersMockData,
      'BR-0001',
    )

    expect(borrower?.fullName)
      .toBe('Maria Santos Dela Cruz')
  })

  it('finds Juan by borrower reference', () => {
    const borrower = findBorrowerByCode(
      borrowersMockData,
      'BR-0002',
    )

    expect(borrower?.fullName)
      .toBe('Juan Reyes Garcia')
  })

  it('returns undefined for an unknown reference', () => {
    expect(
      findBorrowerByCode(
        borrowersMockData,
        'BR-9999',
      ),
    ).toBeUndefined()
  })

  it('returns undefined for an empty reference', () => {
    expect(
      findBorrowerByCode(
        borrowersMockData,
        '',
      ),
    ).toBeUndefined()
  })

  it('finds newly registered borrowers', () => {
    const borrower = createDemoBorrower(
      {
        ...borrowerFormDefaults,
        fullName: 'Ana Mendoza Reyes',
      },
      borrowersMockData,
    )

    const records = [
      ...borrowersMockData,
      borrower,
    ]

    expect(
      findBorrowerByCode(
        records,
        borrower.borrowerCode,
      ),
    ).toEqual(borrower)
  })
})

describe('getBorrowerActiveLoans', () => {
  it('returns Maria’s active loan', () => {
    const loans = getBorrowerActiveLoans(
      borrowerActiveLoansMockData,
      'BR-0001',
    )

    expect(loans).toHaveLength(1)
    expect(loans[0].loanCode).toBe('LN-0001')
  })

  it('returns Juan’s active loan', () => {
    const loans = getBorrowerActiveLoans(
      borrowerActiveLoansMockData,
      'BR-0002',
    )

    expect(loans).toHaveLength(1)
    expect(loans[0].loanCode).toBe('LN-0002')
  })

  it('returns no loans for a new borrower', () => {
    expect(
      getBorrowerActiveLoans(
        borrowerActiveLoansMockData,
        'BR-0003',
      ),
    ).toEqual([])
  })

  it('supports multiple active loans', () => {
    const loans = [
      ...borrowerActiveLoansMockData,
      {
        ...borrowerActiveLoansMockData[0],
        loanCode: 'LN-0003',
      },
    ]

    expect(
      getBorrowerActiveLoans(
        loans,
        'BR-0001',
      ),
    ).toHaveLength(2)
  })
})

describe('calculateInstallmentProgress', () => {
  it('calculates two of twelve installments', () => {
    expect(
      calculateInstallmentProgress(2, 12),
    ).toBeCloseTo(16.6667, 4)
  })

  it('returns zero for no paid installments', () => {
    expect(
      calculateInstallmentProgress(0, 12),
    ).toBe(0)
  })

  it('returns 100 for completed installments', () => {
    expect(
      calculateInstallmentProgress(12, 12),
    ).toBe(100)
  })

  it('handles a zero installment count', () => {
    expect(
      calculateInstallmentProgress(0, 0),
    ).toBe(0)
  })

  it('clamps negative progress to zero', () => {
    expect(
      calculateInstallmentProgress(-1, 12),
    ).toBe(0)
  })

  it('clamps excessive progress to 100', () => {
    expect(
      calculateInstallmentProgress(15, 12),
    ).toBe(100)
  })

  it('handles invalid numeric values', () => {
    expect(
      calculateInstallmentProgress(NaN, 12),
    ).toBe(0)
  })
})

describe('borrower financial consistency', () => {
  it('matches Maria’s outstanding balance', () => {
    const borrower = findBorrowerByCode(
      borrowersMockData,
      'BR-0001',
    )

    const loans = getBorrowerActiveLoans(
      borrowerActiveLoansMockData,
      'BR-0001',
    )

    expect(
      borrower?.financialSummary
        .outstandingReceivables,
    ).toBe(loans[0].outstandingReceivables)
  })

  it('matches Juan’s outstanding balance', () => {
    const borrower = findBorrowerByCode(
      borrowersMockData,
      'BR-0002',
    )

    const loans = getBorrowerActiveLoans(
      borrowerActiveLoansMockData,
      'BR-0002',
    )

    expect(
      borrower?.financialSummary
        .outstandingReceivables,
    ).toBe(loans[0].outstandingReceivables)
  })

  it('matches the dashboard receivable total', () => {
    const total =
      borrowerActiveLoansMockData.reduce(
        (sum, loan) =>
          sum + loan.outstandingReceivables,
        0,
      )

    expect(total).toBe(23800)
  })

  it('matches the total released principal', () => {
    const total =
      borrowerActiveLoansMockData.reduce(
        (sum, loan) =>
          sum + loan.principal,
        0,
      )

    expect(total).toBe(20000)
  })
})
