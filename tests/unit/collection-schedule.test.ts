
import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  calculateScheduleTotals,
  calculateDaysOverdue,
} from '@/utils/collection-schedule'

describe('calculateScheduleTotals', () => {
  it('returns zero totals for an empty schedule', () => {
    expect(
      calculateScheduleTotals([]),
    ).toEqual({
      expected: 0,
      collected: 0,
      remaining: 0,
    })
  })

  it('calculates a fully paid installment', () => {
    const result = calculateScheduleTotals([
      {
        scheduledAmount: 1084,
        creditedAmount: 1084,
        remainingAmount: 0,
      },
    ])

    expect(result).toEqual({
      expected: 1084,
      collected: 1084,
      remaining: 0,
    })
  })

  it('calculates a partially paid installment', () => {
    const result = calculateScheduleTotals([
      {
        scheduledAmount: 1084,
        creditedAmount: 500,
        remainingAmount: 584,
      },
    ])

    expect(result).toEqual({
      expected: 1084,
      collected: 500,
      remaining: 584,
    })
  })

  it('calculates an unpaid installment', () => {
    const result = calculateScheduleTotals([
      {
        scheduledAmount: 1084,
        creditedAmount: 0,
        remainingAmount: 1084,
      },
    ])

    expect(result).toEqual({
      expected: 1084,
      collected: 0,
      remaining: 1084,
    })
  })

  it('calculates multiple installment totals', () => {
    const result = calculateScheduleTotals([
      {
        scheduledAmount: 1084,
        creditedAmount: 1084,
        remainingAmount: 0,
      },
      {
        scheduledAmount: 1084,
        creditedAmount: 500,
        remainingAmount: 584,
      },
      {
        scheduledAmount: 1084,
        creditedAmount: 0,
        remainingAmount: 1084,
      },
    ])

    expect(result).toEqual({
      expected: 3252,
      collected: 1584,
      remaining: 1668,
    })
  })

  it('preserves decimal monetary precision', () => {
    const result = calculateScheduleTotals([
      {
        scheduledAmount: 100.1,
        creditedAmount: 50.05,
        remainingAmount: 50.05,
      },
      {
        scheduledAmount: 100.2,
        creditedAmount: 50.1,
        remainingAmount: 50.1,
      },
    ])

    expect(result).toEqual({
      expected: 200.3,
      collected: 100.15,
      remaining: 100.15,
    })
  })
})

describe('calculateDaysOverdue', () => {
  it('calculates five days overdue', () => {
    expect(
      calculateDaysOverdue(
        '2026-12-22',
        '2026-12-27',
      ),
    ).toBe(5)
  })

  it('calculates one day overdue', () => {
    expect(
      calculateDaysOverdue(
        '2026-12-26',
        '2026-12-27',
      ),
    ).toBe(1)
  })

  it('returns zero for an installment due today', () => {
    expect(
      calculateDaysOverdue(
        '2026-12-27',
        '2026-12-27',
      ),
    ).toBe(0)
  })

  it('returns zero for a future installment', () => {
    expect(
      calculateDaysOverdue(
        '2026-12-30',
        '2026-12-27',
      ),
    ).toBe(0)
  })

  it('handles dates across different months', () => {
    expect(
      calculateDaysOverdue(
        '2026-11-30',
        '2026-12-02',
      ),
    ).toBe(2)
  })

  it('handles dates across different years', () => {
    expect(
      calculateDaysOverdue(
        '2026-12-31',
        '2027-01-02',
      ),
    ).toBe(2)
  })

  it('handles a leap year', () => {
    expect(
      calculateDaysOverdue(
        '2028-02-28',
        '2028-03-01',
      ),
    ).toBe(2)
  })

  it('returns zero for an unparseable date', () => {
    expect(
      calculateDaysOverdue(
        'invalid-date',
        '2026-12-27',
      ),
    ).toBe(0)
  })
})
