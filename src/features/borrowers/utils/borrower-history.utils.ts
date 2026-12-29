
import Decimal from 'decimal.js'

import type {
  BorrowerLoanHistoryRecord,
  BorrowerPaymentHistoryRecord,
  BorrowerPaymentHistorySummary,
} from '../types/borrower.types'

export function getBorrowerLoanHistory(
  loans: BorrowerLoanHistoryRecord[],
  borrowerCode: string,
): BorrowerLoanHistoryRecord[] {
  return loans
    .filter(
      (loan) =>
        loan.borrowerCode === borrowerCode,
    )
    .sort(
      (a, b) =>
        b.releaseDate.localeCompare(
          a.releaseDate,
        ) ||
        b.loanCode.localeCompare(a.loanCode),
    )
}

export function getBorrowerPaymentHistory(
  payments: BorrowerPaymentHistoryRecord[],
  borrowerCode: string,
): BorrowerPaymentHistoryRecord[] {
  return payments
    .filter(
      (payment) =>
        payment.borrowerCode === borrowerCode,
    )
    .sort(
      (a, b) =>
        b.paymentDate.localeCompare(
          a.paymentDate,
        ) ||
        b.paymentCode.localeCompare(
          a.paymentCode,
        ),
    )
}

export function filterPaymentsByLoan(
  payments: BorrowerPaymentHistoryRecord[],
  loanCode: string,
): BorrowerPaymentHistoryRecord[] {
  if (loanCode === 'all') {
    return payments
  }

  return payments.filter(
    (payment) =>
      payment.loanCode === loanCode,
  )
}

export function calculatePaymentHistorySummary(
  payments: BorrowerPaymentHistoryRecord[],
): BorrowerPaymentHistorySummary {
  const recordedPayments = payments.filter(
    (payment) =>
      payment.status === 'Recorded',
  )

  let regular = new Decimal(0)
  let advance = new Decimal(0)
  let settlement = new Decimal(0)
  let penalties = new Decimal(0)
  let cashReceived = new Decimal(0)

  for (const payment of recordedPayments) {
    regular = regular.plus(
      payment.regularAmount,
    )

    advance = advance.plus(
      payment.advanceAmount,
    )

    settlement = settlement.plus(
      payment.settlementAmount,
    )

    penalties = penalties.plus(
      payment.penaltyAmount,
    )

    cashReceived = cashReceived.plus(
      payment.totalReceived,
    )
  }

  const loanPayments = regular
    .plus(advance)
    .plus(settlement)

  return {
    paymentCount: recordedPayments.length,

    regularPayments: regular.toNumber(),
    advancePayments: advance.toNumber(),
    settlementPayments: settlement.toNumber(),
    penaltiesPaid: penalties.toNumber(),

    totalLoanPayments: loanPayments.toNumber(),
    totalCashReceived: cashReceived.toNumber(),
  }
}

export function isPaymentBreakdownBalanced(
  payment: BorrowerPaymentHistoryRecord,
): boolean {
  const amounts = [
    payment.regularAmount,
    payment.advanceAmount,
    payment.settlementAmount,
    payment.penaltyAmount,
    payment.totalReceived,
  ]

  if (
    amounts.some(
      (amount) =>
        !Number.isFinite(amount) ||
        amount < 0 ||
        new Decimal(amount).decimalPlaces() > 2,
    )
  ) {
    return false
  }

  const expectedTotal = new Decimal(
    payment.regularAmount,
  )
    .plus(payment.advanceAmount)
    .plus(payment.settlementAmount)
    .plus(payment.penaltyAmount)

  return expectedTotal.equals(
    payment.totalReceived,
  )
}
