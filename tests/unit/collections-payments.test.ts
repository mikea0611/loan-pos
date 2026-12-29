import {
  describe,
  it,
  expect,
} from 'vitest'

import {
  allocatePayment,
  applyPaymentAllocations,
} from '../../src/features/payments/utils/payment-allocation.utils'

import {
  applyAdvanceCredit,
} from '../../src/features/payments/utils/advance-credit.utils'

import {
  applyRecognizedLoanCredit,
  toPaymentCentavos,
} from '../../src/features/payments/utils/borrower-payment-summary.utils'

import {
  buildCollectionReport,
} from '../../src/features/collections/utils/collection-report.utils'

import {
  collectionsMockData,
} from '../../src/features/collections/data/collections.mock'

import type {
  CollectionScheduleRecord,
} from '../../src/features/collections/types/collection.types'

import type {
  CollectionReportFilters,
} from '../../src/features/collections/utils/collection-report.utils'

import type {
  AdvanceCredit,
} from '../../src/features/payments/types/payment.types'

import type {
  BorrowerFinancialSummary,
} from '../../src/features/borrowers/types/borrower.types'

const BORROWER_CODE = 'BR-TEST-001'
const LOAN_CODE = 'LN-TEST-001'

const TODAY = '2026-12-29'

const APPLIED_AT =
  '2026-12-29T04:00:00.000Z'

const reportFilters: CollectionReportFilters = {
  tab: 'all',
  searchTerm: '',
  sort: 'oldest-due',
  selectedDate: '',
  startDate: '',
  endDate: '',
}

// ========================================
// Test Fixtures
// ========================================

function makeSchedule(
  overrides: Partial<CollectionScheduleRecord> = {},
): CollectionScheduleRecord {
  return {
    ...collectionsMockData[0],

    id: 'test-schedule-001',

    installmentCode: 'INS-TEST-001',

    borrowerCode: BORROWER_CODE,

    borrowerName: 'Test Borrower',

    loanCode: LOAN_CODE,

    installmentNumber: 1,

    totalInstallments: 2,

    dueDate: '2026-12-08',

    scheduledAmount: 1000,

    creditedAmount: 0,

    advanceApplied: 0,

    remainingAmount: 1000,

    status: 'Delayed',

    ...overrides,
  }
}

function makeSchedules(): CollectionScheduleRecord[] {
  return [
    makeSchedule(),

    makeSchedule({
      id: 'test-schedule-002',
      installmentCode: 'INS-TEST-002',
      installmentNumber: 2,
      dueDate: '2026-12-15',
    }),
  ]
}

function makeBorrowerSummary(): BorrowerFinancialSummary {
  return {
    totalLoanAccounts: 1,

    activeLoanAccounts: 1,

    totalPrincipalReleased: 1500,

    totalAgreedPayable: 2000,

    totalLoanPayments: 0,

    outstandingReceivables: 2000,
  }
}

function makeAdvanceCredit(
  balance = 300,
): AdvanceCredit {
  return {
    borrowerCode: BORROWER_CODE,

    loanCode: LOAN_CODE,

    balance,

    updatedAt: APPLIED_AT,
  }
}

function makeReport(
  schedules: CollectionScheduleRecord[],
) {
  return buildCollectionReport(
    schedules,
    reportFilters,
    TODAY,
    APPLIED_AT,
  )
}

// ========================================
// Regular Payment Integration
// ========================================

describe(
  'Collections and Regular Payment Integration',
  () => {
    it(
      'updates the collection balance after a partial payment',
      () => {
        const schedules = makeSchedules()

        const allocation = allocatePayment(
          schedules,
          BORROWER_CODE,
          LOAN_CODE,
          400,
          0,
          false,
        )

        const updatedSchedules =
          applyPaymentAllocations(
            schedules,
            allocation.allocations,
          )

        expect(
          updatedSchedules[0].creditedAmount,
        ).toBe(400)

        expect(
          updatedSchedules[0].remainingAmount,
        ).toBe(600)
      },
    )

    it(
      'allocates across installments in oldest-first order',
      () => {
        const schedules = makeSchedules()

        const allocation = allocatePayment(
          schedules,
          BORROWER_CODE,
          LOAN_CODE,
          1250,
          0,
          false,
        )

        const updatedSchedules =
          applyPaymentAllocations(
            schedules,
            allocation.allocations,
          )

        expect(
          updatedSchedules[0].remainingAmount,
        ).toBe(0)

        expect(
          updatedSchedules[1].creditedAmount,
        ).toBe(250)

        expect(
          updatedSchedules[1].remainingAmount,
        ).toBe(750)
      },
    )

    it(
      'preserves an unrelated loan schedule',
      () => {
        const unrelated = makeSchedule({
          id: 'unrelated-schedule',

          installmentCode:
            'INS-UNRELATED',

          borrowerCode:
            'BR-TEST-002',

          loanCode:
            'LN-TEST-002',
        })

        const schedules = [
          ...makeSchedules(),
          unrelated,
        ]

        const allocation = allocatePayment(
          schedules,
          BORROWER_CODE,
          LOAN_CODE,
          500,
          0,
          false,
        )

        const updatedSchedules =
          applyPaymentAllocations(
            schedules,
            allocation.allocations,
          )

        expect(
          updatedSchedules.find(
            (record) =>
              record.id === unrelated.id,
          ),
        ).toEqual(unrelated)
      },
    )

    it(
      'does not modify the original schedule records',
      () => {
        const schedules = makeSchedules()

        const original =
          structuredClone(schedules)

        const allocation = allocatePayment(
          schedules,
          BORROWER_CODE,
          LOAN_CODE,
          500,
          0,
          false,
        )

        applyPaymentAllocations(
          schedules,
          allocation.allocations,
        )

        expect(schedules).toEqual(original)
      },
    )
  },
)

// ========================================
// Penalty and Report Integration
// ========================================

describe(
  'Penalty and Collection Report Integration',
  () => {
    it(
      'keeps penalties separate from outstanding loan balances',
      () => {
        const schedules = makeSchedules()

        const allocation = allocatePayment(
          schedules,
          BORROWER_CODE,
          LOAN_CODE,
          450,
          50,
          false,
        )

        expect(
          allocation.cashReceived,
        ).toBe(450)

        expect(
          allocation.penaltyAmount,
        ).toBe(50)

        expect(
          allocation.regularAmount,
        ).toBe(400)

        const updatedSchedules =
          applyPaymentAllocations(
            schedules,
            allocation.allocations,
          )

        const report =
          makeReport(updatedSchedules)

        expect(
          report.summary.creditedAmount,
        ).toBe(400)

        expect(
          report.summary.remainingAmount,
        ).toBe(1600)
      },
    )

    it(
      'exports updated payment allocations',
      () => {
        const schedules = makeSchedules()

        const allocation = allocatePayment(
          schedules,
          BORROWER_CODE,
          LOAN_CODE,
          500,
          0,
          false,
        )

        const updatedSchedules =
          applyPaymentAllocations(
            schedules,
            allocation.allocations,
          )

        const report =
          makeReport(updatedSchedules)

        expect(
          report.summary.scheduledAmount,
        ).toBe(2000)

        expect(
          report.summary.creditedAmount,
        ).toBe(500)

        expect(
          report.summary.remainingAmount,
        ).toBe(1500)
      },
    )
  },
)

// ========================================
// Advance Credit Integration
// ========================================

describe(
  'Advance Credit and Collection Integration',
  () => {
    it(
      'reduces the advance balance when credit is recognized',
      () => {
        const result = applyAdvanceCredit(
          makeAdvanceCredit(300),
          makeSchedules(),
          APPLIED_AT,
        )

        expect(
          result.totalApplied,
        ).toBe(300)

        expect(
          result.updatedCredit.balance,
        ).toBe(0)

        expect(
          result.updatedSchedules[0]
            .remainingAmount,
        ).toBe(700)
      },
    )

    it(
      'does not count recognized advances twice in reports',
      () => {
        const schedules = makeSchedules()

        const paymentAllocation =
          allocatePayment(
            schedules,
            BORROWER_CODE,
            LOAN_CODE,
            400,
            0,
            false,
          )

        const regularlyUpdatedSchedules =
          applyPaymentAllocations(
            schedules,
            paymentAllocation.allocations,
          )

        const advanceResult =
          applyAdvanceCredit(
            makeAdvanceCredit(300),
            regularlyUpdatedSchedules,
            APPLIED_AT,
          )

        const report = makeReport(
          advanceResult.updatedSchedules,
        )

        expect(
          report.summary.creditedAmount,
        ).toBe(700)

        expect(
          report.summary.advanceApplied,
        ).toBe(300)

        expect(
          report.summary.remainingAmount,
        ).toBe(1300)

        expect(
          report.summary.creditedAmount +
            report.summary.remainingAmount,
        ).toBe(2000)
      },
    )

    it(
      'keeps advance recognition synchronized with borrower balances',
      () => {
        const initialSummary =
          makeBorrowerSummary()

        const afterRegularPayment =
          applyRecognizedLoanCredit(
            initialSummary,
            400,
          )

        const result = applyAdvanceCredit(
          makeAdvanceCredit(300),
          makeSchedules().map(
            (record, index) =>
              index === 0
                ? {
                    ...record,

                    creditedAmount: 400,

                    remainingAmount: 600,
                  }
                : record,
          ),
          APPLIED_AT,
        )

        const afterRecognition =
          applyRecognizedLoanCredit(
            afterRegularPayment,
            result.totalApplied,
          )

        const report = makeReport(
          result.updatedSchedules,
        )

        expect(
          afterRecognition.totalLoanPayments,
        ).toBe(
          report.summary.creditedAmount,
        )

        expect(
          afterRecognition.outstandingReceivables,
        ).toBe(
          report.summary.remainingAmount,
        )
      },
    )
  },
)

// ========================================
// Borrower Financial Summary
// ========================================

describe(
  'Borrower Financial Summary Integration',
  () => {
    it(
      'reduces outstanding receivables after recognized loan credit',
      () => {
        const summary =
          applyRecognizedLoanCredit(
            makeBorrowerSummary(),
            500,
          )

        expect(
          summary.totalLoanPayments,
        ).toBe(500)

        expect(
          summary.outstandingReceivables,
        ).toBe(1500)
      },
    )

    it(
      'preserves other borrower summary fields',
      () => {
        const original =
          makeBorrowerSummary()

        const updated =
          applyRecognizedLoanCredit(
            original,
            500,
          )

        expect(
          updated.totalLoanAccounts,
        ).toBe(
          original.totalLoanAccounts,
        )

        expect(
          updated.totalPrincipalReleased,
        ).toBe(
          original.totalPrincipalReleased,
        )

        expect(
          updated.totalAgreedPayable,
        ).toBe(
          original.totalAgreedPayable,
        )
      },
    )

    it(
      'does not modify the original borrower summary',
      () => {
        const original =
          makeBorrowerSummary()

        const before = {
          ...original,
        }

        applyRecognizedLoanCredit(
          original,
          500,
        )

        expect(original).toEqual(before)
      },
    )

    it(
      'rejects credit exceeding outstanding receivables',
      () => {
        expect(() =>
          applyRecognizedLoanCredit(
            makeBorrowerSummary(),
            2000.01,
          ),
        ).toThrow()
      },
    )

    it(
      'allows an exact remaining balance payment',
      () => {
        const result =
          applyRecognizedLoanCredit(
            makeBorrowerSummary(),
            2000,
          )

        expect(
          result.outstandingReceivables,
        ).toBe(0)

        expect(
          result.totalLoanPayments,
        ).toBe(2000)
      },
    )

    it(
      'leaves balances unchanged for zero recognized credit',
      () => {
        const original =
          makeBorrowerSummary()

        expect(
          applyRecognizedLoanCredit(
            original,
            0,
          ),
        ).toEqual(original)
      },
    )
  },
)

// ========================================
// Monetary Precision
// ========================================

describe(
  'Integrated Monetary Precision',
  () => {
    it(
      'accepts valid centavo amounts',
      () => {
        expect(
          toPaymentCentavos(0.29),
        ).toBe(29)
      },
    )

    it(
      'rejects fractions smaller than one centavo',
      () => {
        expect(() =>
          toPaymentCentavos(1.005),
        ).toThrow()
      },
    )

    it(
      'rejects negative monetary amounts',
      () => {
        expect(() =>
          toPaymentCentavos(-1),
        ).toThrow()
      },
    )

    it(
      'rejects invalid monetary amounts',
      () => {
        expect(() =>
          toPaymentCentavos(Number.NaN),
        ).toThrow()
      },
    )

    it(
      'maintains exact centavo precision across repeated credits',
      () => {
        const first =
          applyRecognizedLoanCredit(
            makeBorrowerSummary(),
            0.1,
          )

        const second =
          applyRecognizedLoanCredit(
            first,
            0.2,
          )

        expect(
          second.totalLoanPayments,
        ).toBe(0.3)

        expect(
          second.outstandingReceivables,
        ).toBe(1999.7)
      },
    )
  },
)

// ========================================
// Pending Approved Business Rule Coverage
// ========================================

describe(
  'Pending Production Financial Safeguards',
  () => {
    it.todo(
      'classifies payments for future installments as explicit advances',
    )

    it.todo(
      'automatically recognizes advances only on eligible due dates or approved settlement',
    )

    it.todo(
      'records penalty-only payments without reducing principal or interest',
    )

    it.todo(
      'prevents duplicate submissions using persistent transaction identifiers',
    )

    it.todo(
      'reconciles payment allocations and advance recognition with persistent cash flow records',
    )
  },
)