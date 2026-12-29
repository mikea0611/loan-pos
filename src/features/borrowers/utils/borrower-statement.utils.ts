
import Decimal from 'decimal.js'

import {
  borrowerStatementSchema,
  isValidStatementDate,
} from '../schemas/borrower-statement.schema'

import type {
  BorrowerProfile,
  BorrowerLoanHistoryRecord,
  BorrowerPaymentHistoryRecord,
} from '../types/borrower.types'

import type {
  BorrowerStatementFilters,
  BorrowerStatementPeriod,
  BorrowerStatementLoan,
  BorrowerStatementPayment,
  BorrowerStatementAccountSummary,
  BorrowerStatementPaymentSummary,
  BorrowerStatementData,
} from '../types/borrower-statement.types'

// ========================================
// Philippine Date Helpers
// ========================================

export function getPhilippineDate(
  date: Date = new Date(),
): string {
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid reference date.')
  }

  const parts = new Intl.DateTimeFormat(
    'en-PH',
    {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    },
  ).formatToParts(date)

  const year = parts.find(
    (part) => part.type === 'year',
  )?.value

  const month = parts.find(
    (part) => part.type === 'month',
  )?.value

  const day = parts.find(
    (part) => part.type === 'day',
  )?.value

  if (!year || !month || !day) {
    throw new Error(
      'Unable to determine Philippine date.',
    )
  }

  return `${year}-${month}-${day}`
}

function normalizeStatementDate(
  value: string,
): string {
  if (isValidStatementDate(value)) {
    return value
  }

  // Reject invalid date-only values instead
  // of allowing JavaScript to normalize them.

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(
      `Invalid record date: ${value}`,
    )
  }

  // Timestamp values must include a timezone.

  if (
    !/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/i
      .test(value) ||
    !isValidStatementDate(value.slice(0, 10))
  ) {
    throw new Error(
      `Invalid record timestamp: ${value}`,
    )
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    throw new Error(
      `Invalid record date: ${value}`,
    )
  }

  return getPhilippineDate(date)
}

// ========================================
// Financial Calculation Helpers
// ========================================

function validateMoney(
  value: number,
  fieldName: string,
): Decimal {
  if (!Number.isFinite(value)) {
    throw new Error(
      `Invalid monetary value: ${fieldName}`,
    )
  }

  const amount = new Decimal(value)

  if (
    amount.isNegative() ||
    amount.decimalPlaces() > 2
  ) {
    throw new Error(
      `Invalid monetary value: ${fieldName}`,
    )
  }

  return amount
}

function sumMoney<T>(
  records: T[],
  selector: (record: T) => number,
): number {
  return records
    .reduce(
      (total, record) =>
        total.plus(
          validateMoney(
            selector(record),
            'Statement amount',
          ),
        ),
      new Decimal(0),
    )
    .toDecimalPlaces(2)
    .toNumber()
}

// ========================================
// Resolve Statement Date Range
// ========================================

export function resolveStatementPeriod(
  filters: BorrowerStatementFilters,
  referenceDate: Date = new Date(),
): BorrowerStatementPeriod {
  const validatedFilters =
    borrowerStatementSchema.parse(filters)

  const today =
    getPhilippineDate(referenceDate)

  const year = today.slice(0, 4)
  const month = today.slice(5, 7)

  switch (validatedFilters.dateRange) {
    case 'all':
      return {
        startDate: null,
        endDate: null,
        label: 'All Time',
      }

    case 'month': {
      const monthLabel =
        new Intl.DateTimeFormat('en-PH', {
          timeZone: 'Asia/Manila',
          month: 'long',
          year: 'numeric',
        }).format(referenceDate)

      return {
        startDate: `${year}-${month}-01`,
        endDate: today,
        label: `${monthLabel} (Month to Date)`,
      }
    }

    case 'year':
      return {
        startDate: `${year}-01-01`,
        endDate: today,
        label: `${year} (Year to Date)`,
      }

    case 'custom':
      return {
        startDate:
          validatedFilters.startDate,

        endDate:
          validatedFilters.endDate,

        label:
          `${validatedFilters.startDate} to ` +
          validatedFilters.endDate,
      }
  }
}

// ========================================
// Check Whether a Date Is in the Period
// ========================================

export function isDateWithinStatementPeriod(
  value: string,
  period: BorrowerStatementPeriod,
): boolean {
  const date =
    normalizeStatementDate(value)

  if (
    period.startDate &&
    date < period.startDate
  ) {
    return false
  }

  if (
    period.endDate &&
    date > period.endDate
  ) {
    return false
  }

  return true
}

// ========================================
// Filter Borrower Loan Accounts
// ========================================

export function getStatementLoans(
  borrower: BorrowerProfile,
  loans: BorrowerLoanHistoryRecord[],
  loanCode: string,
): BorrowerLoanHistoryRecord[] {
  const borrowerLoans = loans.filter(
    (loan) =>
      loan.borrowerCode ===
      borrower.borrowerCode,
  )

  if (loanCode !== 'all') {
    const selectedLoan =
      borrowerLoans.find(
        (loan) =>
          loan.loanCode === loanCode,
      )

    if (!selectedLoan) {
      throw new Error(
        'The selected loan does not belong ' +
          'to this borrower or does not exist.',
      )
    }
  }

  const selectedLoans =
    loanCode === 'all'
      ? borrowerLoans
      : borrowerLoans.filter(
          (loan) =>
            loan.loanCode === loanCode,
        )

  return [...selectedLoans].sort(
    (first, second) => {
      const dateComparison =
        normalizeStatementDate(
          first.releaseDate,
        ).localeCompare(
          normalizeStatementDate(
            second.releaseDate,
          ),
        )

      return (
        dateComparison ||
        first.loanCode.localeCompare(
          second.loanCode,
        )
      )
    },
  )
}

// ========================================
// Filter Statement Payments
// ========================================

export function getStatementPayments(
  borrower: BorrowerProfile,
  payments: BorrowerPaymentHistoryRecord[],
  loans: BorrowerLoanHistoryRecord[],
  period: BorrowerStatementPeriod,
): BorrowerPaymentHistoryRecord[] {
  const selectedLoanCodes = new Set(
    loans.map((loan) => loan.loanCode),
  )

  return payments
    .filter((payment) => {
      if (
        payment.borrowerCode !==
        borrower.borrowerCode
      ) {
        return false
      }

      if (payment.status !== 'Recorded') {
        return false
      }

      if (
        !selectedLoanCodes.has(
          payment.loanCode,
        )
      ) {
        return false
      }

      return isDateWithinStatementPeriod(
        payment.paymentDate,
        period,
      )
    })
    .sort((first, second) => {
      const dateComparison =
        normalizeStatementDate(
          first.paymentDate,
        ).localeCompare(
          normalizeStatementDate(
            second.paymentDate,
          ),
        )

      return (
        dateComparison ||
        first.paymentCode.localeCompare(
          second.paymentCode,
        )
      )
    })
}

// ========================================
// Map Loan Records to Statement Records
// ========================================

function mapStatementLoan(
  loan: BorrowerLoanHistoryRecord,
): BorrowerStatementLoan {
  return {
    loanCode: loan.loanCode,
    status: loan.status,

    releaseDate: loan.releaseDate,
    firstDueDate: loan.firstDueDate,
    maturityDate: loan.maturityDate,
    closedAt: loan.closedAt,

    termLabel: loan.termLabel,
    monthlyInterestRate:
      loan.monthlyInterestRate,

    principal: loan.principal,
    agreedInterest: loan.agreedInterest,
    agreedPayable: loan.agreedPayable,

    totalLoanPayments:
      loan.totalLoanPayments,

    outstandingReceivables:
      loan.outstandingReceivables,

    totalInstallments:
      loan.totalInstallments,

    paidInstallments:
      loan.paidInstallments,

    nextUnpaidDueDate:
      loan.nextUnpaidDueDate,
  }
}

// ========================================
// Map Payment Records to Statement Records
// ========================================

function mapStatementPayment(
  payment: BorrowerPaymentHistoryRecord,
): BorrowerStatementPayment {
  const regular = validateMoney(
    payment.regularAmount,
    'Regular payment',
  )

  const advance = validateMoney(
    payment.advanceAmount,
    'Advance payment',
  )

  const settlement = validateMoney(
    payment.settlementAmount,
    'Settlement payment',
  )

  const penalty = validateMoney(
    payment.penaltyAmount,
    'Penalty payment',
  )

  const recordedTotal = validateMoney(
    payment.totalReceived,
    'Total cash received',
  )

  const totalLoanPayment = regular
    .plus(advance)
    .plus(settlement)

  const calculatedTotal =
    totalLoanPayment.plus(penalty)

  if (!calculatedTotal.equals(recordedTotal)) {
    throw new Error(
      `Payment ${payment.paymentCode} ` +
        'has an inconsistent payment breakdown.',
    )
  }

  return {
    paymentCode: payment.paymentCode,
    loanCode: payment.loanCode,

    paymentDate: normalizeStatementDate(
      payment.paymentDate,
    ),

    paymentType: payment.paymentType,

    regularAmount: regular.toNumber(),
    advanceAmount: advance.toNumber(),
    settlementAmount: settlement.toNumber(),
    penaltyAmount: penalty.toNumber(),

    totalLoanPayment:
      totalLoanPayment.toNumber(),

    totalReceived:
      recordedTotal.toNumber(),

    paymentMethod: payment.paymentMethod,
  }
}

// ========================================
// Calculate Current Account Summary
// ========================================

export function calculateStatementAccountSummary(
  loans: BorrowerStatementLoan[],
): BorrowerStatementAccountSummary {
  // Cancelled loans remain visible in the
  // loan history but are excluded from
  // financial account totals.

  const financialLoans = loans.filter(
    (loan) => loan.status !== 'Cancelled',
  )

  const activeLoans = financialLoans.filter(
    (loan) =>
      loan.status === 'Active' ||
      loan.status === 'Overdue',
  )

  return {
    totalLoanAccounts: loans.length,

    activeLoanAccounts:
      activeLoans.length,

    totalPrincipalReleased: sumMoney(
      financialLoans,
      (loan) => loan.principal,
    ),

    totalAgreedInterest: sumMoney(
      financialLoans,
      (loan) => loan.agreedInterest,
    ),

    totalAgreedPayable: sumMoney(
      financialLoans,
      (loan) => loan.agreedPayable,
    ),

    totalLoanPayments: sumMoney(
      financialLoans,
      (loan) => loan.totalLoanPayments,
    ),

    outstandingReceivables: sumMoney(
      financialLoans,
      (loan) =>
        loan.outstandingReceivables,
    ),
  }
}

// ========================================
// Calculate Selected-Period Payment Summary
// ========================================

export function calculateStatementPaymentSummary(
  payments: BorrowerStatementPayment[],
): BorrowerStatementPaymentSummary {
  return {
    paymentCount: payments.length,

    regularPayments: sumMoney(
      payments,
      (payment) => payment.regularAmount,
    ),

    advancePayments: sumMoney(
      payments,
      (payment) => payment.advanceAmount,
    ),

    settlementPayments: sumMoney(
      payments,
      (payment) => payment.settlementAmount,
    ),

    penaltiesPaid: sumMoney(
      payments,
      (payment) => payment.penaltyAmount,
    ),

    totalLoanPayments: sumMoney(
      payments,
      (payment) => payment.totalLoanPayment,
    ),

    totalCashReceived: sumMoney(
      payments,
      (payment) => payment.totalReceived,
    ),
  }
}

// ========================================
// Generate Complete Borrower Statement
// ========================================

export function generateBorrowerStatement(
  borrower: BorrowerProfile,
  loans: BorrowerLoanHistoryRecord[],
  payments: BorrowerPaymentHistoryRecord[],
  filters: BorrowerStatementFilters,
  referenceDate: Date = new Date(),
): BorrowerStatementData {
  const validatedFilters =
    borrowerStatementSchema.parse(filters)

  const period = resolveStatementPeriod(
    validatedFilters,
    referenceDate,
  )

  const selectedLoans = getStatementLoans(
    borrower,
    loans,
    validatedFilters.loanCode,
  )

  const selectedPayments =
    getStatementPayments(
      borrower,
      payments,
      selectedLoans,
      period,
    )

  const statementLoans =
    selectedLoans.map(mapStatementLoan)

  const statementPayments =
    selectedPayments.map(
      mapStatementPayment,
    )

  const accountSummary =
    calculateStatementAccountSummary(
      statementLoans,
    )

  const paymentSummary =
    calculateStatementPaymentSummary(
      statementPayments,
    )

  return {
    statementTitle: 'Statement of Account',

    generatedAt:
      referenceDate.toISOString(),

    isDemoData: true,

    borrower: {
      borrowerCode: borrower.borrowerCode,
      fullName: borrower.fullName,
      contactNumber: borrower.contactNumber,
      address: borrower.address,
      status: borrower.status,
    },

    filters: validatedFilters,
    period,

    selectedLoanLabel:
      validatedFilters.loanCode === 'all'
        ? 'All Loan Accounts'
        : validatedFilters.loanCode,

    loans: statementLoans,
    payments: statementPayments,

    accountSummary,
    paymentSummary,
  }
}
