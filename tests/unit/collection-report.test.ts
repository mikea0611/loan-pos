import {
  describe,
  it,
  expect,
} from 'vitest'

import {
  buildCollectionReport,
  validateCollectionReportFilters,
  isValidReportDate,
  summarizeCollectionReport,
  getCollectionReportFilename,
  getCollectionReportFilterLines,
} from '../../src/features/collections/utils/collection-report.utils'

import {
  collectionsMockData,
} from '../../src/features/collections/data/collections.mock'

import type {
  CollectionReportFilters,
  CollectionReportRow,
} from '../../src/features/collections/utils/collection-report.utils'

import type {
  CollectionScheduleRecord,
} from '../../src/features/collections/types/collection.types'

const TODAY = '2026-12-29'

const defaultFilters: CollectionReportFilters = {
  tab: 'all',
  searchTerm: '',
  sort: 'oldest-due',
  selectedDate: '',
  startDate: '',
  endDate: '',
}

function makeRecord(
  overrides: Partial<CollectionScheduleRecord> = {},
): CollectionScheduleRecord {
  return {
    ...collectionsMockData[0],

    id: 'test-installment-001',

    installmentCode: 'INS-0001',

    borrowerCode: 'BR-0001',

    borrowerName: 'Maria Santos',

    loanCode: 'LN-0001',

    installmentNumber: 1,

    totalInstallments: 12,

    dueDate: '2026-12-29',

    scheduledAmount: 1000,

    creditedAmount: 200,

    advanceApplied: 50,

    remainingAmount: 800,

    status: 'Partial',

    ...overrides,
  }
}

function makeSchedules(): CollectionScheduleRecord[] {
  return [
    makeRecord({
      id: 'record-001',
      installmentCode: 'INS-0001',
      dueDate: '2026-12-22',
      status: 'Partial',
    }),

    makeRecord({
      id: 'record-002',
      installmentCode: 'INS-0002',
      installmentNumber: 2,
      dueDate: '2026-12-29',
      creditedAmount: 0,
      advanceApplied: 0,
      remainingAmount: 1000,
      status: 'Due Today',
    }),

    makeRecord({
      id: 'record-003',
      installmentCode: 'INS-0003',
      borrowerCode: 'BR-0002',
      borrowerName: 'Juan Reyes',
      loanCode: 'LN-0002',
      dueDate: '2027-01-05',
      creditedAmount: 0,
      advanceApplied: 0,
      remainingAmount: 1000,
      status: 'Upcoming',
    }),
  ]
}

function createReport(
  filters: Partial<CollectionReportFilters> = {},
) {
  return buildCollectionReport(
    makeSchedules(),
    {
      ...defaultFilters,
      ...filters,
    },
    TODAY,
    '2026-12-29T04:00:00.000Z',
  )
}

describe('Collection Report Date Validation', () => {
  it('accepts an empty optional date', () => {
    expect(
      isValidReportDate(''),
    ).toBe(true)
  })

  it('accepts a valid calendar date', () => {
    expect(
      isValidReportDate('2026-12-29'),
    ).toBe(true)
  })

  it('rejects an invalid calendar date', () => {
    expect(
      isValidReportDate('2026-02-30'),
    ).toBe(false)
  })

  it('rejects incorrectly formatted dates', () => {
    expect(
      isValidReportDate('12/29/2026'),
    ).toBe(false)
  })

  it('rejects reversed date ranges', () => {
    expect(
      validateCollectionReportFilters({
        ...defaultFilters,
        startDate: '2027-01-05',
        endDate: '2026-12-29',
      }),
    ).not.toBeNull()
  })

  it('accepts matching start and end dates', () => {
    expect(
      validateCollectionReportFilters({
        ...defaultFilters,
        startDate: TODAY,
        endDate: TODAY,
      }),
    ).toBeNull()
  })
})

describe('Collection Report Generation', () => {
  it('includes all eligible installments', () => {
    const report = createReport()

    expect(
      report.rows,
    ).toHaveLength(3)
  })

  it('calculates scheduled totals correctly', () => {
    const report = createReport()

    expect(
      report.summary.scheduledAmount,
    ).toBe(3000)
  })

  it('calculates credited totals correctly', () => {
    const report = createReport()

    expect(
      report.summary.creditedAmount,
    ).toBe(200)
  })

  it('calculates remaining balances correctly', () => {
    const report = createReport()

    expect(
      report.summary.remainingAmount,
    ).toBe(2800)
  })

  it('does not count applied advances twice', () => {
    const report = createReport()

    expect(
      report.summary.advanceApplied,
    ).toBe(50)

    expect(
      report.summary.creditedAmount,
    ).toBe(200)

    expect(
      report.summary.creditedAmount +
        report.summary.remainingAmount,
    ).toBe(
      report.summary.scheduledAmount,
    )
  })

  it('counts unique borrowers', () => {
    const report = createReport()

    expect(
      report.summary.borrowerCount,
    ).toBe(2)
  })

  it('calculates overdue balances', () => {
    const report = createReport()

    expect(
      report.summary.overdueAmount,
    ).toBe(800)
  })

  it('calculates due today balances', () => {
    const report = createReport()

    expect(
      report.summary.dueTodayAmount,
    ).toBe(1000)
  })

  it('calculates upcoming balances', () => {
    const report = createReport()

    expect(
      report.summary.upcomingAmount,
    ).toBe(1000)
  })

  it('applies borrower search filters', () => {
    const report = createReport({
      searchTerm: 'Maria Santos',
    })

    expect(
      report.rows,
    ).toHaveLength(2)
  })

  it('applies the selected calendar date', () => {
    const report = createReport({
      selectedDate: TODAY,
    })

    expect(
      report.rows,
    ).toHaveLength(1)

    expect(
      report.rows[0].dueDate,
    ).toBe(TODAY)
  })

  it('applies a custom due-date range', () => {
    const report = createReport({
      startDate: '2026-12-22',
      endDate: '2026-12-29',
    })

    expect(
      report.rows,
    ).toHaveLength(2)
  })

  it('applies the upcoming collection tab', () => {
    const report = createReport({
      tab: 'upcoming',
    })

    expect(
      report.rows,
    ).toHaveLength(1)

    expect(
      report.rows[0].dueDate,
    ).toBe('2027-01-05')
  })

  it('applies newest due-date sorting', () => {
    const report = createReport({
      sort: 'newest-due',
    })

    expect(
      report.rows[0].dueDate,
    ).toBe('2027-01-05')
  })

  it('excludes cancelled installments', () => {
    const schedules = [
      ...makeSchedules(),

      makeRecord({
        id: 'cancelled-record',
        installmentCode: 'INS-0098',
        status: 'Cancelled',
      }),
    ]

    const report = buildCollectionReport(
      schedules,
      defaultFilters,
      TODAY,
    )

    expect(
      report.rows,
    ).toHaveLength(3)
  })

  it('excludes early-settled installments', () => {
    const schedules = [
      ...makeSchedules(),

      makeRecord({
        id: 'settled-record',
        installmentCode: 'INS-0099',
        status: 'Settled Early',
      }),
    ]

    const report = buildCollectionReport(
      schedules,
      defaultFilters,
      TODAY,
    )

    expect(
      report.rows,
    ).toHaveLength(3)
  })

  it('returns zero totals for an empty report', () => {
    const report = createReport({
      searchTerm: 'Unknown Borrower',
    })

    expect(
      report.rows,
    ).toHaveLength(0)

    expect(
      report.summary.remainingAmount,
    ).toBe(0)
  })

  it('does not modify original schedules', () => {
    const schedules = makeSchedules()

    const original =
      structuredClone(schedules)

    buildCollectionReport(
      schedules,
      defaultFilters,
      TODAY,
    )

    expect(schedules).toEqual(original)
  })

  it('labels reports as demonstration data', () => {
    const report = createReport()

    expect(
      report.isDemoData,
    ).toBe(true)
  })
})

describe('Collection Report Monetary Precision', () => {
  it('sums amounts using centavo precision', () => {
    const baseRow: CollectionReportRow = {
      installmentCode: 'INS-0001',
      borrowerCode: 'BR-0001',
      borrowerName: 'Maria Santos',
      loanCode: 'LN-0001',
      installmentNumber: 1,
      totalInstallments: 12,
      dueDate: TODAY,
      status: 'Partial',
      scheduledAmount: 0.3,
      creditedAmount: 0.1,
      advanceApplied: 0,
      remainingAmount: 0.2,
    }

    const summary =
      summarizeCollectionReport(
        [
          baseRow,

          {
            ...baseRow,
            installmentCode: 'INS-0002',
            creditedAmount: 0.2,
            remainingAmount: 0.1,
          },
        ],
        TODAY,
      )

    expect(
      summary.scheduledAmount,
    ).toBe(0.6)

    expect(
      summary.creditedAmount,
    ).toBe(0.3)

    expect(
      summary.remainingAmount,
    ).toBe(0.3)
  })
})

describe('Collection Report Export Metadata', () => {
  it('generates a PDF filename', () => {
    const report = createReport()

    expect(
      getCollectionReportFilename(
        report,
        'pdf',
      ),
    ).toBe(
      'Loan-POS-Collections-all-2026-12-29.pdf',
    )
  })

  it('generates an Excel filename', () => {
    const report = createReport()

    expect(
      getCollectionReportFilename(
        report,
        'xlsx',
      ),
    ).toBe(
      'Loan-POS-Collections-all-2026-12-29.xlsx',
    )
  })

  it('preserves applied filter information', () => {
    const lines =
      getCollectionReportFilterLines({
        ...defaultFilters,
        searchTerm: 'Maria',
        tab: 'delayed',
      })

    expect(lines).toContain(
      'Collection tab: Delayed',
    )

    expect(lines).toContain(
      'Search: Maria',
    )
  })
})