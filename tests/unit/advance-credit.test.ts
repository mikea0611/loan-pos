
import {
  describe,
  it,
  expect,
} from 'vitest'

import {
  applyAdvanceCredit,
} from '../../src/features/payments/utils/advance-credit.utils'

import {
  collectionsMockData,
} from '../../src/features/collections/data/collections.mock'

describe('Advance Credit Management', () => {
  it('applies advance to the oldest installments first', () => {
    const result = applyAdvanceCredit(
      {
        borrowerCode: 'BR-0001',
        loanCode: 'LN-0001',
        balance: 1200,
        updatedAt: '2026-12-29T00:00:00.000Z',
      },
      collectionsMockData,
      '2026-12-29T12:00:00.000Z',
    )

    expect(result.applications).toHaveLength(2)

    expect(result.applications[0].installmentCode)
      .toBe('INS-0001')

    expect(result.applications[0].amount)
      .toBe(1084)

    expect(result.applications[1].installmentCode)
      .toBe('INS-0005')

    expect(result.applications[1].amount)
      .toBe(116)

    expect(result.updatedCredit.balance)
      .toBe(0)

    expect(result.totalApplied).toBe(1200)
  })

  it('applies credit across multiple installments', () => {
    const result = applyAdvanceCredit(
      {
        borrowerCode: 'BR-0001',
        loanCode: 'LN-0001',
        balance: 1500,
        updatedAt: '2026-12-29T00:00:00.000Z',
      },
      collectionsMockData,
      '2026-12-29T12:00:00.000Z',
    )

    expect(result.totalApplied).toBe(1500)
    expect(result.updatedCredit.balance).toBe(0)
    expect(result.applications).toHaveLength(2)
  })

  it('rejects zero advance credit', () => {
    expect(() =>
      applyAdvanceCredit(
        {
          borrowerCode: 'BR-0001',
          loanCode: 'LN-0001',
          balance: 0,
          updatedAt: '2026-12-29T00:00:00.000Z',
        },
        collectionsMockData,
        '2026-12-29T12:00:00.000Z',
      ),
    ).toThrow()
  })

  it('does not change unrelated installments', () => {
    const result = applyAdvanceCredit(
      {
        borrowerCode: 'BR-0001',
        loanCode: 'LN-0001',
        balance: 500,
        updatedAt: '2026-12-29T00:00:00.000Z',
      },
      collectionsMockData,
      '2026-12-29T12:00:00.000Z',
    )

    const unrelated = result.updatedSchedules.find(
      (record) =>
        record.installmentCode === 'INS-0002',
    )

    expect(unrelated?.remainingAmount).toBe(1084)
  })
})
