
import {
  describe,
  expect,
  it,
} from 'vitest'

import Decimal from 'decimal.js'

import {
  dashboardMockData,
} from '@/features/dashboard/data/dashboard.mock'

import {
  calculateScheduleTotals,
  calculateDaysOverdue,
} from '@/utils/collection-schedule'

describe('Dashboard demonstration data', () => {
  const data = dashboardMockData

  it('uses the established demonstration date', () => {
    expect(data.asOfDate).toBe('2026-12-27')
  })

  it('contains two active loans', () => {
    expect(data.summary.activeLoans).toBe(2)
  })

  it('has consistent available funds', () => {
    const expectedFunds = new Decimal(20000)
      .minus(20000)
      .plus(2168)
      .plus(32)
      .minus(100)

    expect(
      data.summary.availableFunds,
    ).toBe(expectedFunds.toNumber())
  })

  it('has consistent total collections', () => {
    expect(
      data.summary.totalCollections,
    ).toBe(2200)
  })

  it('has consistent outstanding receivables', () => {
    const expectedReceivables = new Decimal(26000)
      .minus(2168)
      .minus(32)

    expect(
      data.summary.outstandingReceivables,
    ).toBe(expectedReceivables.toNumber())
  })

  it('has consistent actual net profit', () => {
    expect(
      data.summary.actualNetProfit,
    ).toBe(400)
  })

  it('has consistent projected net profit', () => {
    expect(
      data.summary.projectedNetProfit,
    ).toBe(5900)
  })

  it('uses the same available funds in both sections', () => {
    expect(
      data.capitalRecovery.availableFunds,
    ).toBe(data.summary.availableFunds)
  })

  it('has consistent invested capital', () => {
    expect(
      data.capitalRecovery.totalInvestedCapital,
    ).toBe(20000)

    expect(
      data.capitalRecovery.netContributedCapital,
    ).toBe(20000)
  })

  it('has consistent principal recovery', () => {
    expect(
      data.capitalRecovery.principalRecovered,
    ).toBe(1668)
  })

  it('has consistent cash recovery percentage', () => {
    const percentage = new Decimal(
      data.capitalRecovery.availableFunds,
    )
      .div(
        data.capitalRecovery.totalInvestedCapital,
      )
      .times(100)

    expect(percentage.toNumber()).toBe(10.5)
  })

  it('has consistent principal recovery percentage', () => {
    const percentage = new Decimal(
      data.capitalRecovery.principalRecovered,
    )
      .div(
        data.capitalRecovery.totalInvestedCapital,
      )
      .times(100)

    expect(percentage.toNumber()).toBe(8.34)
  })

  it('has consistent remaining break-even amount', () => {
    const remaining = new Decimal(
      data.capitalRecovery.totalInvestedCapital,
    ).minus(
      data.capitalRecovery.availableFunds,
    )

    expect(remaining.toNumber()).toBe(17900)
  })

  it('has no scheduled collections today', () => {
    expect(
      data.todayCollections,
    ).toHaveLength(0)
  })

  it('has one overdue installment', () => {
    expect(
      data.overdueCollections,
    ).toHaveLength(1)
  })

  it('has consistent overdue balances', () => {
    const totals = calculateScheduleTotals(
      data.overdueCollections,
    )

    expect(totals.remaining).toBe(1084)
  })

  it('has consistent overdue days', () => {
    const installment =
      data.overdueCollections[0]

    expect(
      calculateDaysOverdue(
        installment.dueDate,
        data.asOfDate,
      ),
    ).toBe(5)
  })

  it('contains five recent activities', () => {
    expect(
      data.recentActivity,
    ).toHaveLength(5)
  })

  it('contains one financial warning', () => {
    expect(data.warnings).toHaveLength(1)
  })

  it('reconciles the demonstration financial figures', () => {
    const difference = new Decimal(
      data.summary.availableFunds,
    )
      .plus(
        data.summary.outstandingReceivables,
      )
      .minus(
        data.capitalRecovery.netContributedCapital,
      )
      .minus(
        data.summary.projectedNetProfit,
      )

    expect(difference.toNumber()).toBe(0)
  })

  it.each([
    ['This Week', 1084, 0],
    ['This Month', 5420, 2168],
    ['This Year', 5420, 2168],
    ['All Time', 26000, 2168],
  ] as const)(
    'has consistent chart totals for %s',
    (period, expectedTotal, actualTotal) => {
      const points = data.collectionChart[period]

      const expected = points.reduce(
        (total, point) =>
          total.plus(point.expected),
        new Decimal(0),
      )

      const actual = points.reduce(
        (total, point) =>
          total.plus(point.actual),
        new Decimal(0),
      )

      expect(expected.toNumber()).toBe(
        expectedTotal,
      )

      expect(actual.toNumber()).toBe(
        actualTotal,
      )
    },
  )
})
