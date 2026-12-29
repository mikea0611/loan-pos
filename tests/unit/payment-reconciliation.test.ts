
import {
  describe,
  it,
  expect,
} from 'vitest'

import {
  reconcilePayments,
} from '../../src/features/payments/utils/payment-reconciliation.utils'

import {
  paymentsMockData,
} from '../../src/features/payments/data/payments.mock'

import {
  collectionsMockData,
} from '../../src/features/collections/data/collections.mock'

import type {
  PaymentTransaction,
} from '../../src/features/payments/types/payment.types'

describe('Payment Reconciliation', () => {
  it('reconciles existing historical transactions', () => {
    const result = reconcilePayments(
      paymentsMockData,
      collectionsMockData,
      [],
      [],
      '2026-12-29T00:00:00.000Z',
    )

    expect(result.summary.totalTransactions).toBe(2)
    expect(result.summary.recordedTransactions).toBe(2)
    expect(result.summary.totalCashReceived).toBe(2200)
    expect(result.summary.totalLoanAllocated).toBe(2168)
    expect(result.summary.totalAdvanceRecorded).toBe(32)
    expect(result.summary.isBalanced).toBe(true)
  })

  it('reports historical transactions without allocations as warnings', () => {
    const result = reconcilePayments(
      paymentsMockData,
      collectionsMockData,
      [],
      [],
    )

    expect(
      result.summary.unverifiedHistoricalTransactions,
    ).toBe(2)

    expect(result.summary.warningCount).toBeGreaterThan(0)
  })

  it('detects an incorrect cash total', () => {
    const invalid: PaymentTransaction[] = [
      {
        ...paymentsMockData[0],
        cashReceived: 500,
      },
    ]

    const result = reconcilePayments(
      invalid,
      collectionsMockData,
      [],
      [],
    )

    expect(result.summary.errorCount).toBeGreaterThan(0)

    expect(
      result.issues.some(
        (issue) => issue.category === 'payment-total',
      ),
    ).toBe(true)
  })

  it('detects duplicate payment references', () => {
    const duplicate = {
      ...paymentsMockData[0],
      id: 'duplicate-payment',
    }

    const result = reconcilePayments(
      [paymentsMockData[0], duplicate],
      collectionsMockData,
      [],
      [],
    )

    expect(
      result.issues.some(
        (issue) =>
          issue.category === 'duplicate-reference',
      ),
    ).toBe(true)
  })

  it('detects inconsistent installment balances', () => {
    const invalidSchedules = [
      {
        ...collectionsMockData[0],
        remainingAmount: 500,
      },
    ]

    const result = reconcilePayments(
      [],
      invalidSchedules,
      [],
      [],
    )

    expect(
      result.issues.some(
        (issue) =>
          issue.category === 'installment-balance',
      ),
    ).toBe(true)
  })

  it('detects invalid advance credit balances', () => {
    const result = reconcilePayments(
      [],
      collectionsMockData,
      [
        {
          borrowerCode: 'BR-0001',
          loanCode: 'LN-0001',
          balance: -100,
          updatedAt: '2026-12-29T00:00:00.000Z',
        },
      ],
      [],
    )

    expect(
      result.issues.some(
        (issue) =>
          issue.category === 'advance-credit',
      ),
    ).toBe(true)
  })

  it('detects allocations that do not match the transaction', () => {
    const transaction: PaymentTransaction = {
      ...paymentsMockData[0],
      allocations: [
        {
          id: 'allocation-001',
          installmentCode: 'INS-0001',
          loanCode: 'LN-0001',
          installmentNumber: 1,
          amount: 500,
        },
      ],
    }

    const result = reconcilePayments(
      [transaction],
      collectionsMockData,
      [],
      [],
    )

    expect(
      result.issues.some(
        (issue) => issue.category === 'allocation',
      ),
    ).toBe(true)
  })

  it('excludes voided transactions from financial totals', () => {
    const voided: PaymentTransaction = {
      ...paymentsMockData[0],
      id: 'voided-payment',
      paymentCode: 'PAY-VOIDED',
      status: 'Voided',
    }

    const result = reconcilePayments(
      [voided],
      collectionsMockData,
      [],
      [],
    )

    expect(result.summary.voidedTransactions).toBe(1)
    expect(result.summary.recordedTransactions).toBe(0)
    expect(result.summary.totalCashReceived).toBe(0)
  })

  it('returns the supplied reconciliation timestamp', () => {
    const timestamp = '2026-12-29T12:00:00.000Z'

    const result = reconcilePayments(
      [],
      [],
      [],
      [],
      timestamp,
    )

    expect(result.generatedAt).toBe(timestamp)
  })
})
