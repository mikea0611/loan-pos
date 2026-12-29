import type {
  BorrowerFinancialSummary,
} from '../../borrowers/types/borrower.types'

// ========================================
// Monetary Validation
// ========================================

export function toPaymentCentavos(
  value: number,
): number {
  const scaled = value * 100
  const rounded = Math.round(scaled)

  if (
    !Number.isFinite(value) ||
    value < 0 ||
    !Number.isSafeInteger(rounded) ||
    Math.abs(scaled - rounded) > 0.0000001
  ) {
    throw new Error(
      'Invalid monetary amount.',
    )
  }

  return rounded
}

// ========================================
// Recognized Loan Credit
// ========================================

export function applyRecognizedLoanCredit(
  summary: BorrowerFinancialSummary,
  amount: number,
): BorrowerFinancialSummary {
  const credit = toPaymentCentavos(amount)

  const currentPayments =
    toPaymentCentavos(
      summary.totalLoanPayments,
    )

  const currentBalance =
    toPaymentCentavos(
      summary.outstandingReceivables,
    )

  if (credit > currentBalance) {
    throw new Error(
      'Recognized credit exceeds the borrower outstanding balance.',
    )
  }

  const nextPayments =
    currentPayments + credit

  if (!Number.isSafeInteger(nextPayments)) {
    throw new Error(
      'Payment total exceeds supported monetary precision.',
    )
  }

  return {
    ...summary,

    totalLoanPayments:
      nextPayments / 100,

    outstandingReceivables:
      (currentBalance - credit) / 100,
  }
}