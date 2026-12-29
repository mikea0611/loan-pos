
import type {
  PaymentTransaction,
  AdvanceCredit,
  AdvanceCreditApplication,
} from '../types/payment.types'

import type {
  CollectionScheduleRecord,
} from '../../collections/types/collection.types'

import type {
  PaymentReconciliationResult,
  ReconciliationIssue,
} from '../types/payment-reconciliation.types'

// ========================================
// Money Validation
// ========================================

function toCentavos(value: number): number {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    Math.round(value * 100) !== value * 100
  ) {
    throw new Error('Invalid monetary amount.')
  }

  const result = Math.round(value * 100)

  if (!Number.isSafeInteger(result)) {
    throw new Error('Amount exceeds supported limit.')
  }

  return result
}

function addIssue(
  issues: ReconciliationIssue[],
  issue: Omit<ReconciliationIssue, 'id'>,
) {
  issues.push({
    ...issue,
    id: `${issue.category}-${issue.reference}-${issues.length + 1}`,
  })
}

// ========================================
// Reconciliation
// ========================================

export function reconcilePayments(
  transactions: PaymentTransaction[],
  schedules: CollectionScheduleRecord[],
  advanceCredits: AdvanceCredit[],
  advanceApplications: AdvanceCreditApplication[],
  generatedAt: string = new Date().toISOString(),
): PaymentReconciliationResult {
  const issues: ReconciliationIssue[] = []

  const recorded = transactions.filter(
    (payment) => payment.status === 'Recorded',
  )

  const voided = transactions.filter(
    (payment) => payment.status === 'Voided',
  )

  let totalCashReceived = 0
  let totalLoanAllocated = 0
  let totalAdvanceRecorded = 0
  let totalPenalties = 0

  let verifiedTransactions = 0
  let unverifiedHistoricalTransactions = 0

  // ======================================
  // Duplicate Payment References
  // ======================================

  const paymentReferences = new Map<string, number>()

  for (const payment of transactions) {
    const count =
      paymentReferences.get(payment.paymentCode) ?? 0

    paymentReferences.set(
      payment.paymentCode,
      count + 1,
    )
  }

  for (const [reference, count] of paymentReferences) {
    if (!reference || count > 1) {
      addIssue(issues, {
        severity: 'error',
        category: 'duplicate-reference',
        reference: reference || 'Missing payment reference',
        message: reference
          ? `Payment reference occurs ${count} times.`
          : 'Payment reference is missing.',
      })
    }
  }

  // ======================================
  // Payment Transaction Validation
  // ======================================

  for (const payment of recorded) {
    const reference = payment.paymentCode

    try {
      const cash = toCentavos(payment.cashReceived)
      const regular = toCentavos(payment.regularAmount)
      const advance = toCentavos(payment.advanceAmount)
      const settlement = toCentavos(payment.settlementAmount)
      const penalty = toCentavos(payment.penaltyAmount)

      totalCashReceived += cash
      totalLoanAllocated += regular + settlement
      totalAdvanceRecorded += advance
      totalPenalties += penalty

      const expectedCash =
        regular + advance + settlement + penalty

      if (cash !== expectedCash) {
        addIssue(issues, {
          severity: 'error',
          category: 'payment-total',
          reference,
          message:
            `Cash received does not reconcile. Expected ${expectedCash} centavos but found ${cash}.`,
        })
      }

      if (
        regular + settlement > 0 &&
        payment.allocations.length === 0
      ) {
        unverifiedHistoricalTransactions++

        addIssue(issues, {
          severity: 'warning',
          category: 'allocation',
          reference,
          message:
            'No installment-level allocation history exists. Historical allocation cannot be independently verified.',
        })
      } else if (payment.allocations.length > 0) {
        const allocationTotal =
          payment.allocations.reduce(
            (total, allocation) =>
              total + toCentavos(allocation.amount),
            0,
          )

        if (
          allocationTotal !== regular + settlement
        ) {
          addIssue(issues, {
            severity: 'error',
            category: 'allocation',
            reference,
            message:
              'Installment allocation total does not match the recorded loan allocation.',
          })
        } else {
          verifiedTransactions++
        }
      } else {
        verifiedTransactions++
      }

      if (
        payment.borrowerCode.trim() === '' ||
        payment.loanCode.trim() === ''
      ) {
        addIssue(issues, {
          severity: 'error',
          category: 'invalid-amount',
          reference,
          message:
            'Borrower or loan reference is missing.',
        })
      }
    } catch (error) {
      addIssue(issues, {
        severity: 'error',
        category: 'invalid-amount',
        reference,
        message:
          error instanceof Error
            ? error.message
            : 'Invalid payment data.',
      })
    }
  }

  // ======================================
  // Installment Balance Validation
  // ======================================

  const scheduleReferences = new Set<string>()

  let totalOutstandingInstallments = 0

  for (const schedule of schedules) {
    try {
      const scheduled = toCentavos(
        schedule.scheduledAmount,
      )

      const credited = toCentavos(
        schedule.creditedAmount,
      )

      const remaining = toCentavos(
        schedule.remainingAmount,
      )

      toCentavos(schedule.advanceApplied)

      if (scheduleReferences.has(schedule.installmentCode)) {
        addIssue(issues, {
          severity: 'error',
          category: 'duplicate-reference',
          reference: schedule.installmentCode,
          message:
            'Duplicate installment reference detected.',
        })
      }

      scheduleReferences.add(schedule.installmentCode)

      if (scheduled !== credited + remaining) {
        addIssue(issues, {
          severity: 'error',
          category: 'installment-balance',
          reference: schedule.installmentCode,
          message:
            'Scheduled amount does not equal credited amount plus remaining balance.',
        })
      }

      if (
        schedule.status === 'Paid' &&
        remaining !== 0
      ) {
        addIssue(issues, {
          severity: 'error',
          category: 'installment-balance',
          reference: schedule.installmentCode,
          message:
            'Paid installment still has an outstanding balance.',
        })
      }

      if (
        schedule.status === 'Cancelled' &&
        remaining !== 0
      ) {
        addIssue(issues, {
          severity: 'error',
          category: 'installment-balance',
          reference: schedule.installmentCode,
          message:
            'Cancelled installment still has an outstanding balance.',
        })
      }

      if (
        schedule.status !== 'Paid' &&
        schedule.status !== 'Cancelled' &&
        schedule.status !== 'Settled Early'
      ) {
        totalOutstandingInstallments += remaining
      }
    } catch (error) {
      addIssue(issues, {
        severity: 'error',
        category: 'invalid-amount',
        reference: schedule.installmentCode,
        message:
          error instanceof Error
            ? error.message
            : 'Invalid installment data.',
      })
    }
  }

  // ======================================
  // Advance Credit Validation
  // ======================================

  let totalAvailableAdvance = 0

  const advanceKeys = new Set<string>()

  for (const credit of advanceCredits) {
    const key =
      `${credit.borrowerCode}:${credit.loanCode}`

    if (advanceKeys.has(key)) {
      addIssue(issues, {
        severity: 'error',
        category: 'duplicate-reference',
        reference: key,
        message:
          'Duplicate advance credit account detected.',
      })
    }

    advanceKeys.add(key)

    try {
      const balance = toCentavos(credit.balance)

      totalAvailableAdvance += balance
    } catch {
      addIssue(issues, {
        severity: 'error',
        category: 'advance-credit',
        reference: key,
        message: 'Invalid advance credit balance.',
      })
    }
  }

  const applicationReferences = new Set<string>()

  for (const application of advanceApplications) {
    try {
      const amount = toCentavos(application.amount)

      if (
        applicationReferences.has(application.id)
      ) {
        addIssue(issues, {
          severity: 'error',
          category: 'duplicate-reference',
          reference: application.id,
          message:
            'Duplicate advance application reference.',
        })
      }

      applicationReferences.add(application.id)

      const installment = schedules.find(
        (record) =>
          record.installmentCode ===
            application.installmentCode &&
          record.borrowerCode === application.borrowerCode &&
          record.loanCode === application.loanCode,
      )

      if (!installment) {
        addIssue(issues, {
          severity: 'error',
          category: 'advance-credit',
          reference: application.id,
          message:
            'Advance application references an unknown installment.',
        })
      } else if (
        toCentavos(installment.advanceApplied) < amount
      ) {
        addIssue(issues, {
          severity: 'error',
          category: 'advance-credit',
          reference: application.id,
          message:
            'Advance application exceeds the installment advance-applied record.',
        })
      }
    } catch {
      addIssue(issues, {
        severity: 'error',
        category: 'advance-credit',
        reference: application.id,
        message: 'Invalid advance application amount.',
      })
    }
  }

  // ======================================
  // Final Summary
  // ======================================

  const errorCount = issues.filter(
    (issue) => issue.severity === 'error',
  ).length

  const warningCount = issues.filter(
    (issue) => issue.severity === 'warning',
  ).length

  const infoCount = issues.filter(
    (issue) => issue.severity === 'info',
  ).length

  return {
    generatedAt,

    summary: {
      totalTransactions: transactions.length,
      recordedTransactions: recorded.length,
      voidedTransactions: voided.length,

      totalCashReceived: totalCashReceived / 100,
      totalLoanAllocated: totalLoanAllocated / 100,
      totalAdvanceRecorded: totalAdvanceRecorded / 100,
      totalPenalties: totalPenalties / 100,

      totalOutstandingInstallments:
        totalOutstandingInstallments / 100,

      totalAvailableAdvance:
        totalAvailableAdvance / 100,

      verifiedTransactions,
      unverifiedHistoricalTransactions,

      errorCount,
      warningCount,
      infoCount,

      isBalanced: errorCount === 0,
    },

    issues,
  }
}
