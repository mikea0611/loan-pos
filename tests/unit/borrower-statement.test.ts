
import { describe, it, expect } from 'vitest'

import {
  generateBorrowerStatement,
  resolveStatementPeriod,
  isDateWithinStatementPeriod,
  calculateStatementPaymentSummary,
} from '../../src/features/borrowers/utils/borrower-statement.utils'

import type {
  BorrowerProfile,
  BorrowerLoanHistoryRecord,
  BorrowerPaymentHistoryRecord,
} from '../../src/features/borrowers/types/borrower.types'

import type {
  BorrowerStatementFilters,
  BorrowerStatementPayment,
} from '../../src/features/borrowers/types/borrower-statement.types'

// ========================================
// Test Data
// ========================================

const borrower: BorrowerProfile = {
  id: 'borrower-001',
  borrowerCode: 'BR-0001',
  fullName: 'Maria Santos Dela Cruz',
  contactNumber: '09171234567',
  address: 'Angeles City, Pampanga',
  remarks: null,
  status: 'Active',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  archivedAt: null,
  archiveReason: null,
  documents: [],
  financialSummary: {
    totalLoanAccounts: 1,
    activeLoanAccounts: 1,
    totalPrincipalReleased: 10000,
    totalAgreedPayable: 13000,
    totalLoanPayments: 2200,
    outstandingReceivables: 10800,
  },
}

const loan: BorrowerLoanHistoryRecord = {
  borrowerCode: 'BR-0001',
  loanCode: 'LN-0001',
  principal: 10000,
  agreedInterest: 3000,
  agreedPayable: 13000,
  outstandingReceivables: 10800,
  totalLoanPayments: 2200,
  totalInstallments: 12,
  paidInstallments: 2,
  releaseDate: '2026-12-01',
  firstDueDate: '2027-01-01',
  maturityDate: '2027-12-01',
  nextUnpaidDueDate: '2027-02-01',
  closedAt: null,
  termLabel: '12 months',
  monthlyInterestRate: 2.5,
  status: 'Active',
}

const payments: BorrowerPaymentHistoryRecord[] = [
  {
    id: 'payment-001',
    paymentCode: 'PAY-0001',
    borrowerCode: 'BR-0001',
    loanCode: 'LN-0001',
    paymentDate: '2026-12-08',
    paymentType: 'Regular',
    status: 'Recorded',
    regularAmount: 1084,
    advanceAmount: 16,
    settlementAmount: 0,
    penaltyAmount: 0,
    totalReceived: 1100,
    paymentMethod: 'Cash',
    remarks: null,
  },
  {
    id: 'payment-002',
    paymentCode: 'PAY-0002',
    borrowerCode: 'BR-0001',
    loanCode: 'LN-0001',
    paymentDate: '2026-12-15',
    paymentType: 'Regular',
    status: 'Recorded',
    regularAmount: 1084,
    advanceAmount: 16,
    settlementAmount: 0,
    penaltyAmount: 0,
    totalReceived: 1100,
    paymentMethod: 'GCash',
    remarks: null,
  },
  {
    id: 'payment-003',
    paymentCode: 'PAY-0003',
    borrowerCode: 'BR-0001',
    loanCode: 'LN-0001',
    paymentDate: '2026-12-20',
    paymentType: 'Regular',
    status: 'Voided',
    regularAmount: 500,
    advanceAmount: 0,
    settlementAmount: 0,
    penaltyAmount: 0,
    totalReceived: 500,
    paymentMethod: 'Cash',
    remarks: null,
  },
]

// ========================================
// Test Filters
// ========================================

const allTimeFilters: BorrowerStatementFilters = {
  loanCode: 'all',
  dateRange: 'all',
  startDate: '',
  endDate: '',
}

const customFilters: BorrowerStatementFilters = {
  loanCode: 'all',
  dateRange: 'custom',
  startDate: '2026-12-01',
  endDate: '2026-12-10',
}

// ========================================
// Philippine Date Tests
// ========================================

describe('Borrower Statement Date Handling', () => {
  it('resolves the All Time period', () => {
    const result = resolveStatementPeriod(
      allTimeFilters,
      new Date('2026-12-28T12:00:00.000Z'),
    )

    expect(result.startDate).toBeNull()
    expect(result.endDate).toBeNull()
    expect(result.label).toBe('All Time')
  })

  it('resolves a custom date range', () => {
    const result = resolveStatementPeriod(
      customFilters,
      new Date('2026-12-28T12:00:00.000Z'),
    )

    expect(result.startDate).toBe('2026-12-01')
    expect(result.endDate).toBe('2026-12-10')
  })

  it('includes a payment on the start date', () => {
    const period = {
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      label: 'Custom',
    }

    expect(
      isDateWithinStatementPeriod(
        '2026-12-01',
        period,
      ),
    ).toBe(true)
  })

  it('includes a payment on the end date', () => {
    const period = {
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      label: 'Custom',
    }

    expect(
      isDateWithinStatementPeriod(
        '2026-12-10',
        period,
      ),
    ).toBe(true)
  })

  it('excludes a payment outside the selected period', () => {
    const period = {
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      label: 'Custom',
    }

    expect(
      isDateWithinStatementPeriod(
        '2026-12-15',
        period,
      ),
    ).toBe(false)
  })
})

// ========================================
// Statement Generation Tests
// ========================================

describe('Borrower Statement Generation', () => {
  it('generates a complete borrower statement', () => {
    const statement = generateBorrowerStatement(
      borrower,
      [loan],
      payments,
      allTimeFilters,
      new Date('2026-12-28T12:00:00.000Z'),
    )

    expect(statement.borrower.borrowerCode)
      .toBe('BR-0001')

    expect(statement.loans).toHaveLength(1)

    expect(statement.payments).toHaveLength(2)
  })

  it('excludes voided payments', () => {
    const statement = generateBorrowerStatement(
      borrower,
      [loan],
      payments,
      allTimeFilters,
      new Date('2026-12-28T12:00:00.000Z'),
    )

    expect(
      statement.payments.some(
        (payment) =>
          payment.paymentCode === 'PAY-0003',
      ),
    ).toBe(false)
  })

  it('preserves the current outstanding balance', () => {
    const statement = generateBorrowerStatement(
      borrower,
      [loan],
      payments,
      customFilters,
      new Date('2026-12-28T12:00:00.000Z'),
    )

    expect(
      statement.accountSummary.outstandingReceivables,
    ).toBe(10800)
  })

  it('filters payments by the selected date range', () => {
    const statement = generateBorrowerStatement(
      borrower,
      [loan],
      payments,
      customFilters,
      new Date('2026-12-28T12:00:00.000Z'),
    )

    expect(statement.payments).toHaveLength(1)

    expect(statement.payments[0].paymentCode)
      .toBe('PAY-0001')
  })

  it('rejects a loan belonging to another borrower', () => {
    expect(() =>
      generateBorrowerStatement(
        borrower,
        [],
        payments,
        {
          ...allTimeFilters,
          loanCode: 'LN-9999',
        },
        new Date('2026-12-28T12:00:00.000Z'),
      ),
    ).toThrow()
  })

  it('rejects inconsistent payment breakdowns', () => {
    const invalidPayments = [
      {
        ...payments[0],
        totalReceived: 999,
      },
    ]

    expect(() =>
      generateBorrowerStatement(
        borrower,
        [loan],
        invalidPayments,
        allTimeFilters,
        new Date('2026-12-28T12:00:00.000Z'),
      ),
    ).toThrow()
  })

  it('rejects negative payment components', () => {
    const invalidPayments = [
      {
        ...payments[0],
        regularAmount: -100,
      },
    ]

    expect(() =>
      generateBorrowerStatement(
        borrower,
        [loan],
        invalidPayments,
        allTimeFilters,
        new Date('2026-12-28T12:00:00.000Z'),
      ),
    ).toThrow()
  })
})

// ========================================
// Payment Summary Tests
// ========================================

describe('Borrower Statement Payment Summary', () => {
  const samplePayments: BorrowerStatementPayment[] = [
    {
      paymentCode: 'PAY-0001',
      loanCode: 'LN-0001',
      paymentDate: '2026-12-08',
      paymentType: 'Regular',
      regularAmount: 1084,
      advanceAmount: 16,
      settlementAmount: 0,
      penaltyAmount: 50,
      totalLoanPayment: 1100,
      totalReceived: 1150,
      paymentMethod: 'Cash',
    },
  ]

  it('separates penalties from loan payments', () => {
    const summary =
      calculateStatementPaymentSummary(
        samplePayments,
      )

    expect(summary.regularPayments).toBe(1084)
    expect(summary.advancePayments).toBe(16)
    expect(summary.penaltiesPaid).toBe(50)
    expect(summary.totalLoanPayments).toBe(1100)
    expect(summary.totalCashReceived).toBe(1150)
  })

  it('returns zero totals for empty payments', () => {
    const summary =
      calculateStatementPaymentSummary([])

    expect(summary.paymentCount).toBe(0)
    expect(summary.totalLoanPayments).toBe(0)
    expect(summary.totalCashReceived).toBe(0)
  })
})
