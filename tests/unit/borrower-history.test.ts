
import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  borrowerLoanHistoryMockData,
  borrowerActiveLoansMockData,
} from '@/features/borrowers/data/borrower-loans.mock'

import {
  borrowerPaymentHistoryMockData,
} from '@/features/borrowers/data/borrower-payments.mock'

import {
  getBorrowerLoanHistory,
  getBorrowerPaymentHistory,
  filterPaymentsByLoan,
  calculatePaymentHistorySummary,
  isPaymentBreakdownBalanced,
} from '@/features/borrowers/utils/borrower-history.utils'

import type {
  BorrowerPaymentHistoryRecord,
} from '@/features/borrowers/types/borrower.types'

const samplePayment =
  borrowerPaymentHistoryMockData[0]

describe('getBorrowerLoanHistory', () => {
  it('returns Maria’s loan history', () => {
    const loans = getBorrowerLoanHistory(
      borrowerLoanHistoryMockData,
      'BR-0001',
    )

    expect(loans).toHaveLength(1)
    expect(loans[0].loanCode).toBe('LN-0001')
  })

  it('returns Juan’s loan history', () => {
    const loans = getBorrowerLoanHistory(
      borrowerLoanHistoryMockData,
      'BR-0002',
    )

    expect(loans).toHaveLength(1)
    expect(loans[0].loanCode).toBe('LN-0002')
  })

  it('returns no loans for an unknown borrower', () => {
    expect(
      getBorrowerLoanHistory(
        borrowerLoanHistoryMockData,
        'BR-9999',
      ),
    ).toEqual([])
  })

  it('retains completed loan accounts', () => {
    const completedLoan = {
      ...borrowerLoanHistoryMockData[0],
      loanCode: 'LN-0003',
      status: 'Completed' as const,
    }

    const loans = getBorrowerLoanHistory(
      [
        ...borrowerLoanHistoryMockData,
        completedLoan,
      ],
      'BR-0001',
    )

    expect(loans).toHaveLength(2)

    expect(
      loans.some(
        (loan) =>
          loan.status === 'Completed',
      ),
    ).toBe(true)
  })

  it('derives both active loan accounts', () => {
    expect(
      borrowerActiveLoansMockData,
    ).toHaveLength(2)
  })
})

describe('getBorrowerPaymentHistory', () => {
  it('returns Maria’s two payments', () => {
    expect(
      getBorrowerPaymentHistory(
        borrowerPaymentHistoryMockData,
        'BR-0001',
      ),
    ).toHaveLength(2)
  })

  it('returns no payments for Juan', () => {
    expect(
      getBorrowerPaymentHistory(
        borrowerPaymentHistoryMockData,
        'BR-0002',
      ),
    ).toEqual([])
  })

  it('sorts newest payments first', () => {
    const payments = getBorrowerPaymentHistory(
      [...borrowerPaymentHistoryMockData]
        .reverse(),
      'BR-0001',
    )

    expect(payments[0].paymentCode)
      .toBe('PAY-0002')

    expect(payments[1].paymentCode)
      .toBe('PAY-0001')
  })

  it('retains voided transactions in history', () => {
    const voidedPayment:
      BorrowerPaymentHistoryRecord = {
        ...samplePayment,
        status: 'Voided',
      }

    const payments = getBorrowerPaymentHistory(
      [voidedPayment],
      'BR-0001',
    )

    expect(payments).toHaveLength(1)
    expect(payments[0].status).toBe('Voided')
  })
})

describe('filterPaymentsByLoan', () => {
  it('returns all payments for all loans', () => {
    expect(
      filterPaymentsByLoan(
        borrowerPaymentHistoryMockData,
        'all',
      ),
    ).toHaveLength(2)
  })

  it('filters payments by loan reference', () => {
    expect(
      filterPaymentsByLoan(
        borrowerPaymentHistoryMockData,
        'LN-0001',
      ),
    ).toHaveLength(2)
  })

  it('returns no payments for another loan', () => {
    expect(
      filterPaymentsByLoan(
        borrowerPaymentHistoryMockData,
        'LN-0002',
      ),
    ).toEqual([])
  })
})

describe('calculatePaymentHistorySummary', () => {
  it('calculates Maria’s payment breakdown', () => {
    const summary =
      calculatePaymentHistorySummary(
        borrowerPaymentHistoryMockData,
      )

    expect(summary).toEqual({
      paymentCount: 2,
      regularPayments: 2168,
      advancePayments: 32,
      settlementPayments: 0,
      penaltiesPaid: 0,
      totalLoanPayments: 2200,
      totalCashReceived: 2200,
    })
  })

  it('returns zero totals for empty history', () => {
    expect(
      calculatePaymentHistorySummary([]),
    ).toEqual({
      paymentCount: 0,
      regularPayments: 0,
      advancePayments: 0,
      settlementPayments: 0,
      penaltiesPaid: 0,
      totalLoanPayments: 0,
      totalCashReceived: 0,
    })
  })

  it('excludes voided payments from totals', () => {
    const voidedPayment:
      BorrowerPaymentHistoryRecord = {
        ...samplePayment,
        status: 'Voided',
      }

    const summary =
      calculatePaymentHistorySummary([
        voidedPayment,
      ])

    expect(summary.paymentCount).toBe(0)
    expect(summary.totalCashReceived).toBe(0)
    expect(summary.totalLoanPayments).toBe(0)
  })

  it('excludes penalties from loan payments', () => {
    const payment = {
      ...samplePayment,
      penaltyAmount: 50,
      totalReceived: 1150,
    }

    const summary =
      calculatePaymentHistorySummary([
        payment,
      ])

    expect(summary.penaltiesPaid).toBe(50)
    expect(summary.totalLoanPayments).toBe(1100)
    expect(summary.totalCashReceived).toBe(1150)
  })

  it('includes settlement cash in loan payments', () => {
    const payment:
      BorrowerPaymentHistoryRecord = {
        ...samplePayment,
        paymentType: 'Early Settlement',
        regularAmount: 0,
        advanceAmount: 0,
        settlementAmount: 5000,
        penaltyAmount: 0,
        totalReceived: 5000,
      }

    const summary =
      calculatePaymentHistorySummary([
        payment,
      ])

    expect(summary.settlementPayments).toBe(5000)
    expect(summary.totalLoanPayments).toBe(5000)
    expect(summary.totalCashReceived).toBe(5000)
  })

  it('handles decimal amounts accurately', () => {
    const payment = {
      ...samplePayment,
      regularAmount: 100.1,
      advanceAmount: 100.2,
      settlementAmount: 0,
      penaltyAmount: 0,
      totalReceived: 200.3,
    }

    const summary =
      calculatePaymentHistorySummary([
        payment,
      ])

    expect(summary.totalLoanPayments).toBe(200.3)
  })
})

describe('isPaymentBreakdownBalanced', () => {
  it('accepts a balanced payment', () => {
    expect(
      isPaymentBreakdownBalanced(
        samplePayment,
      ),
    ).toBe(true)
  })

  it('detects an incorrect recorded total', () => {
    expect(
      isPaymentBreakdownBalanced({
        ...samplePayment,
        totalReceived: 1200,
      }),
    ).toBe(false)
  })

  it('accepts a payment including penalties', () => {
    expect(
      isPaymentBreakdownBalanced({
        ...samplePayment,
        penaltyAmount: 50,
        totalReceived: 1150,
      }),
    ).toBe(true)
  })

  it('rejects negative payment components', () => {
    expect(
      isPaymentBreakdownBalanced({
        ...samplePayment,
        penaltyAmount: -50,
        totalReceived: 1050,
      }),
    ).toBe(false)
  })

  it('rejects invalid numeric amounts', () => {
    expect(
      isPaymentBreakdownBalanced({
        ...samplePayment,
        regularAmount: NaN,
      }),
    ).toBe(false)
  })

  it('rejects amounts beyond centavo precision', () => {
    expect(
      isPaymentBreakdownBalanced({
        ...samplePayment,
        regularAmount: 1084.001,
        totalReceived: 1100.001,
      }),
    ).toBe(false)
  })

  it('compares decimal amounts accurately', () => {
    expect(
      isPaymentBreakdownBalanced({
        ...samplePayment,
        regularAmount: 100.1,
        advanceAmount: 100.2,
        totalReceived: 200.3,
      }),
    ).toBe(true)
  })
})
