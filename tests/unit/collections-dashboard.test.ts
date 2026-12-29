
import {
  describe,
  it,
  expect,
} from 'vitest'

import {
  getCollectionToday,
  getCollectionStatus,
  filterCollections,
  searchCollections,
  sortCollections,
  calculateCollectionSummary,
  getCollectionWeek,
  validateCollectionRecord,
} from '../../src/features/collections/utils/collection-dashboard.utils'

import {
  collectionsMockData,
} from '../../src/features/collections/data/collections.mock'

import type {
  CollectionScheduleRecord,
} from '../../src/features/collections/types/collection.types'

describe('Collections Dashboard', () => {
  it('uses the Philippine calendar date', () => {
    expect(
      getCollectionToday(
        new Date('2026-12-28T16:30:00.000Z'),
      ),
    ).toBe('2026-12-29')
  })

  it('classifies an overdue installment', () => {
    expect(
      getCollectionStatus(
        collectionsMockData[0],
        '2026-12-29',
      ),
    ).toBe('Delayed')
  })

  it('classifies an installment due today', () => {
    expect(
      getCollectionStatus(
        collectionsMockData[1],
        '2026-12-29',
      ),
    ).toBe('Due Today')
  })

  it('classifies a future installment as upcoming', () => {
    expect(
      getCollectionStatus(
        collectionsMockData[2],
        '2026-12-29',
      ),
    ).toBe('Upcoming')
  })

  it('filters installments due today', () => {
    const result = filterCollections(
      collectionsMockData,
      'today',
      '2026-12-29',
    )

    expect(result).toHaveLength(1)
    expect(result[0].installmentCode).toBe('INS-0002')
  })

  it('filters overdue installments', () => {
    const result = filterCollections(
      collectionsMockData,
      'delayed',
      '2026-12-29',
    )

    expect(result).toHaveLength(1)
    expect(result[0].installmentCode).toBe('INS-0001')
  })

  it('searches by borrower name', () => {
    const result = searchCollections(
      collectionsMockData,
      'Maria',
    )

    expect(result).toHaveLength(2)
  })

  it('searches by loan reference', () => {
    const result = searchCollections(
      collectionsMockData,
      'LN-0002',
    )

    expect(result).toHaveLength(2)
  })

  it('sorts by oldest due date', () => {
    const result = sortCollections(
      collectionsMockData,
      'oldest-due',
    )

    expect(result[0].dueDate).toBe('2026-12-22')
  })

  it('sorts by highest remaining balance', () => {
    const result = sortCollections(
      collectionsMockData,
      'highest-balance',
    )

    expect(result[0].remainingAmount).toBe(1084)
  })

  it('calculates collection summary correctly', () => {
    const summary = calculateCollectionSummary(
      collectionsMockData,
      '2026-12-29',
    )

    expect(summary.dueToday).toBe(1084)
    expect(summary.dueTodayCount).toBe(1)

    expect(summary.overdue).toBe(1084)
    expect(summary.overdueCount).toBe(1)

    expect(summary.upcoming).toBe(3836)
    expect(summary.upcomingCount).toBe(4)

    expect(summary.totalExpected).toBe(6004)
  })

  it('calculates a weekly calendar', () => {
    const week = getCollectionWeek(
      new Date('2026-12-29T04:00:00.000Z'),
      collectionsMockData,
    )

    expect(week).toHaveLength(7)

    expect(week[0].date).toBe('2026-12-28')
    expect(week[1].date).toBe('2026-12-29')
    expect(week[1].isToday).toBe(true)
  })

  it('rejects inconsistent installment balances', () => {
    const invalid: CollectionScheduleRecord = {
      ...collectionsMockData[0],
      remainingAmount: 500,
    }

    expect(() =>
      validateCollectionRecord(invalid),
    ).toThrow()
  })

  it('rejects invalid monetary amounts', () => {
    const invalid: CollectionScheduleRecord = {
      ...collectionsMockData[0],
      scheduledAmount: -100,
    }

    expect(() =>
      validateCollectionRecord(invalid),
    ).toThrow()
  })
})
