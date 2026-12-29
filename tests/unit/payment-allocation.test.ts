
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
  collectionsMockData,
} from '../../src/features/collections/data/collections.mock'

describe('Payment Allocation Engine', () => {
  it('allocates payment to the oldest installment first', () => {
    const result = allocatePayment(
      collectionsMockData,
      'BR-0001',
      'LN-0001',
      1084,
      0,
      false,
    )

    expect(result.regularAmount).toBe(1084)
    expect(result.advanceAmount).toBe(0)

    expect(result.allocations[0].installmentCode)
      .toBe('INS-0001')
  })

  it('allocates across remaining installments before creating advance credit', () => {
    const result = allocatePayment(
      collectionsMockData,
      'BR-0001',
      'LN-0001',
      2000,
      0,
      true,
    )

    expect(result.regularAmount).toBe(1668)
    expect(result.advanceAmount).toBe(332)
    expect(result.cashReceived).toBe(2000)

    expect(result.allocations).toHaveLength(2)

    expect(result.allocations[0].installmentCode)
      .toBe('INS-0001')

    expect(result.allocations[1].installmentCode)
      .toBe('INS-0005')
  })

  it('rejects excess when advance is not accepted', () => {
    expect(() =>
      allocatePayment(
        collectionsMockData,
        'BR-0001',
        'LN-0001',
        2000,
        0,
        false,
      ),
    ).toThrow(
      'Payment exceeds the outstanding installments. Confirm advance credit before proceeding.',
    )
  })

  it('records penalties separately', () => {
    const result = allocatePayment(
      collectionsMockData,
      'BR-0001',
      'LN-0001',
      1184,
      100,
      false,
    )

    expect(result.regularAmount).toBe(1084)
    expect(result.penaltyAmount).toBe(100)
    expect(result.cashReceived).toBe(1184)
  })

  it('allocates across multiple installments in due-date order', () => {
    const result = allocatePayment(
      collectionsMockData,
      'BR-0002',
      'LN-0002',
      1500,
      0,
      true,
    )

    expect(result.allocations).toHaveLength(2)

    expect(result.allocations[0].installmentCode)
      .toBe('INS-0002')

    expect(result.allocations[1].installmentCode)
      .toBe('INS-0004')

    expect(result.allocations[0].amount).toBe(1084)
    expect(result.allocations[1].amount).toBe(416)

    expect(result.advanceAmount).toBe(0)
  })

  it('does not allocate another borrower payment to this loan', () => {
    const result = allocatePayment(
      collectionsMockData,
      'BR-0002',
      'LN-0002',
      1084,
      0,
      false,
    )

    expect(
      result.allocations.every(
        (item) => item.loanCode === 'LN-0002',
      ),
    ).toBe(true)
  })

  it('rejects a payment without an eligible installment', () => {
    expect(() =>
      allocatePayment(
        collectionsMockData,
        'BR-9999',
        'LN-9999',
        1000,
        0,
        false,
      ),
    ).toThrow()
  })

  it('rejects negative payments', () => {
    expect(() =>
      allocatePayment(
        collectionsMockData,
        'BR-0001',
        'LN-0001',
        -100,
        0,
        false,
      ),
    ).toThrow()
  })

  it('rejects penalties greater than cash received', () => {
    expect(() =>
      allocatePayment(
        collectionsMockData,
        'BR-0001',
        'LN-0001',
        100,
        150,
        false,
      ),
    ).toThrow()
  })

  it('rejects zero loan payment after penalty deduction', () => {
    expect(() =>
      allocatePayment(
        collectionsMockData,
        'BR-0001',
        'LN-0001',
        100,
        100,
        false,
      ),
    ).toThrow()
  })
})

describe('Apply Payment Allocations', () => {
  it('updates installment credited and remaining amounts', () => {
    const result = allocatePayment(
      collectionsMockData,
      'BR-0001',
      'LN-0001',
      1084,
      0,
      false,
    )

    const updated = applyPaymentAllocations(
      collectionsMockData,
      result.allocations,
    )

    const installment = updated.find(
      (record) =>
        record.installmentCode === 'INS-0001',
    )

    expect(installment?.creditedAmount).toBe(1084)
    expect(installment?.remainingAmount).toBe(0)
    expect(installment?.status).toBe('Paid')
  })

  it('preserves unrelated installment records', () => {
    const result = allocatePayment(
      collectionsMockData,
      'BR-0001',
      'LN-0001',
      1084,
      0,
      false,
    )

    const updated = applyPaymentAllocations(
      collectionsMockData,
      result.allocations,
    )

    const unrelated = updated.find(
      (record) =>
        record.installmentCode === 'INS-0002',
    )

    expect(unrelated?.creditedAmount).toBe(0)
    expect(unrelated?.remainingAmount).toBe(1084)
  })

  it('rejects allocation exceeding installment balance', () => {
    expect(() =>
      applyPaymentAllocations(
        collectionsMockData,
        [
          {
            id: 'allocation-test',
            installmentCode: 'INS-0001',
            loanCode: 'LN-0001',
            installmentNumber: 1,
            amount: 2000,
          },
        ],
      ),
    ).toThrow()
  })
})
