import { useState } from 'react'
import type { ReactNode } from 'react'

import {
  PaymentsContext,
} from './payments.context'

import {
  useBorrowers,
} from '../../borrowers/hooks/useBorrowers'

import {
  borrowerLoanHistoryMockData,
} from '../../borrowers/data/borrower-loans.mock'

import {
  collectionsMockData,
} from '../../collections/data/collections.mock'

import {
  collectionRemindersMockData,
} from '../../collections/data/collection-reminders.mock'

import {
  paymentsMockData,
} from '../data/payments.mock'

import {
  allocatePayment,
  applyPaymentAllocations,
} from '../utils/payment-allocation.utils'

import {
  applyAdvanceCredit,
} from '../utils/advance-credit.utils'

import {
  toPaymentCentavos,
  applyRecognizedLoanCredit,
} from '../utils/borrower-payment-summary.utils'

import type {
  PaymentFormValues,
  PaymentTransaction,
  AdvanceCredit,
  AdvanceCreditApplication,
} from '../types/payment.types'

import type {
  CollectionScheduleRecord,
} from '../../collections/types/collection.types'

import type {
  CollectionReminder,
} from '../../collections/types/collection-reminder.types'

interface PaymentsProviderProps {
  children: ReactNode
}

// ========================================
// Philippine Date
// ========================================

function getPhilippineToday(): string {
  const parts = new Intl.DateTimeFormat(
    'en-CA',
    {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    },
  ).formatToParts(new Date())

  const year = parts.find(
    (part) => part.type === 'year',
  )?.value

  const month = parts.find(
    (part) => part.type === 'month',
  )?.value

  const day = parts.find(
    (part) => part.type === 'day',
  )?.value

  return `${year}-${month}-${day}`
}

// ========================================
// Payments Provider
// ========================================

export default function PaymentsProvider({
  children,
}: PaymentsProviderProps) {
  const {
    borrowers,
    setBorrowers,
  } = useBorrowers()

  // ========================================
  // Payment State
  // ========================================

  const [transactions, setTransactions] =
    useState<PaymentTransaction[]>(
      () => [...paymentsMockData],
    )

  const [schedules, setSchedules] =
    useState<CollectionScheduleRecord[]>(
      () => [...collectionsMockData],
    )

  const [advanceCredits, setAdvanceCredits] =
    useState<AdvanceCredit[]>([])

  const [
    advanceApplications,
    setAdvanceApplications,
  ] = useState<AdvanceCreditApplication[]>([])

  // ========================================
  // Collection Reminder State
  // ========================================

  const [reminders, setReminders] =
    useState<CollectionReminder[]>(
      () => [...collectionRemindersMockData],
    )

  // ========================================
  // Loan Balances
  // ========================================

  const [loanBalances, setLoanBalances] =
    useState<Record<string, number>>(
      () =>
        Object.fromEntries(
          borrowerLoanHistoryMockData.map(
            (loan) => [
              `${loan.borrowerCode}:${loan.loanCode}`,
              loan.outstandingReceivables,
            ],
          ),
        ),
    )

  // ========================================
  // Record Payment
  // ========================================

  function recordPayment(
    values: PaymentFormValues,
  ): PaymentTransaction {
    // Validate Borrower

    const borrower = borrowers.find(
      (record) =>
        record.borrowerCode ===
        values.borrowerCode,
    )

    if (
      !borrower ||
      borrower.status !== 'Active'
    ) {
      throw new Error(
        'Active borrower not found.',
      )
    }

    // Validate Loan

    const loan =
      borrowerLoanHistoryMockData.find(
        (record) =>
          record.borrowerCode ===
            values.borrowerCode &&
          record.loanCode === values.loanCode,
      )

    if (
      !loan ||
      (
        loan.status !== 'Active' &&
        loan.status !== 'Overdue'
      )
    ) {
      throw new Error(
        'Eligible loan account not found.',
      )
    }

    // Validate Payment Date

    const today = getPhilippineToday()

    const paymentDate = new Date(
      `${values.paymentDate}T00:00:00Z`,
    )

    if (
      Number.isNaN(paymentDate.getTime()) ||
      paymentDate.toISOString().slice(0, 10) !==
        values.paymentDate ||
      values.paymentDate > today
    ) {
      throw new Error(
        'Invalid payment date.',
      )
    }

    // Validate Monetary Amounts

    const cash = toPaymentCentavos(
      values.cashReceived,
    )

    const penalty = toPaymentCentavos(
      values.penaltyAmount,
    )

    if (
      cash <= 0 ||
      penalty > cash
    ) {
      throw new Error(
        'Invalid payment or penalty amount.',
      )
    }

    const loanKey =
      `${values.borrowerCode}:${values.loanCode}`

    const currentLoanBalance =
      toPaymentCentavos(
        loanBalances[loanKey] ??
          loan.outstandingReceivables,
      )

    const existingAdvance =
      toPaymentCentavos(
        advanceCredits.find(
          (record) =>
            record.borrowerCode ===
              values.borrowerCode &&
            record.loanCode === values.loanCode,
        )?.balance ?? 0,
      )

    // Calculate Payment Allocation

    const allocation = allocatePayment(
      schedules,
      values.borrowerCode,
      values.loanCode,
      cash / 100,
      penalty / 100,
      values.acceptAdvance,
    )

    const regularCredit =
      toPaymentCentavos(
        allocation.regularAmount,
      )

    const advanceCredit =
      toPaymentCentavos(
        allocation.advanceAmount,
      )

    const newLoanAmount =
      regularCredit + advanceCredit

    // Prevent Overpayment

    if (
      newLoanAmount + existingAdvance >
      currentLoanBalance
    ) {
      throw new Error(
        'Payment exceeds the remaining loan obligation.',
      )
    }

    // Prepare Borrower Financial Summary

    const nextBorrowerSummary =
      applyRecognizedLoanCredit(
        borrower.financialSummary,
        allocation.regularAmount,
      )

    const now = new Date().toISOString()

    const transactionId =
      crypto.randomUUID()

    // Create Payment Transaction

    const transaction: PaymentTransaction = {
      id: transactionId,

      paymentCode:
        `PAY-${Date.now()}-${transactionId.slice(0, 6).toUpperCase()}`,

      borrowerCode:
        borrower.borrowerCode,

      borrowerName:
        borrower.fullName,

      loanCode:
        loan.loanCode,

      paymentDate:
        values.paymentDate,

      paymentMethod:
        values.paymentMethod,

      paymentType:
        allocation.advanceAmount > 0
          ? 'Partial'
          : 'Regular',

      status: 'Recorded',

      cashReceived:
        allocation.cashReceived,

      regularAmount:
        allocation.regularAmount,

      advanceAmount:
        allocation.advanceAmount,

      settlementAmount: 0,

      penaltyAmount:
        allocation.penaltyAmount,

      allocations:
        allocation.allocations,

      remarks:
        values.remarks.trim() || null,

      recordedAt: now,
    }

    // Prepare Updated Balances

    const updatedSchedules =
      applyPaymentAllocations(
        schedules,
        allocation.allocations,
      )

    const newAdvance =
      (
        existingAdvance +
        advanceCredit
      ) / 100

    const newLoanBalance =
      (
        currentLoanBalance -
        regularCredit
      ) / 100

    // Save Collection Schedules

    setSchedules(
      updatedSchedules,
    )

    // Save Payment Transaction

    setTransactions((current) => [
      transaction,
      ...current,
    ])

    // Update Loan Balance

    setLoanBalances((current) => ({
      ...current,
      [loanKey]: newLoanBalance,
    }))

    // Update Advance Credit Balance

    setAdvanceCredits((current) => {
      const exists = current.some(
        (credit) =>
          credit.borrowerCode ===
            values.borrowerCode &&
          credit.loanCode === values.loanCode,
      )

      if (exists) {
        return current.map((credit) =>
          credit.borrowerCode ===
            values.borrowerCode &&
          credit.loanCode === values.loanCode
            ? {
                ...credit,
                balance: newAdvance,
                updatedAt: now,
              }
            : credit,
        )
      }

      if (newAdvance === 0) {
        return current
      }

      return [
        ...current,
        {
          borrowerCode: values.borrowerCode,
          loanCode: values.loanCode,
          balance: newAdvance,
          updatedAt: now,
        },
      ]
    })

    // Synchronize Borrower Financial Summary

    setBorrowers((current) =>
      current.map((record) =>
        record.borrowerCode !==
          values.borrowerCode
          ? record
          : {
              ...record,

              updatedAt: now,

              financialSummary:
                nextBorrowerSummary,
            },
      ),
    )

    return transaction
  }

  // ========================================
  // Apply Existing Advance Credit
  // ========================================

  function applyExistingAdvance(
    borrowerCode: string,
    loanCode: string,
  ): AdvanceCreditApplication[] {
    // Validate Borrower

    const borrower = borrowers.find(
      (record) =>
        record.borrowerCode === borrowerCode,
    )

    if (
      !borrower ||
      borrower.status !== 'Active'
    ) {
      throw new Error(
        'Active borrower not found.',
      )
    }

    // Find Available Credit

    const credit = advanceCredits.find(
      (record) =>
        record.borrowerCode === borrowerCode &&
        record.loanCode === loanCode,
    )

    if (
      !credit ||
      credit.balance <= 0
    ) {
      throw new Error(
        'No advance credit is available.',
      )
    }

    const now = new Date().toISOString()

    // Calculate Advance Application

    const result = applyAdvanceCredit(
      credit,
      schedules,
      now,
    )

    if (result.totalApplied <= 0) {
      throw new Error(
        'No advance credit could be applied.',
      )
    }

    const loanKey =
      `${borrowerCode}:${loanCode}`

    const currentBalance =
      toPaymentCentavos(
        loanBalances[loanKey] ?? 0,
      )

    const applied =
      toPaymentCentavos(
        result.totalApplied,
      )

    if (applied > currentBalance) {
      throw new Error(
        'Advance application exceeds the loan balance.',
      )
    }

    // Prepare Updated Borrower Summary

    const nextBorrowerSummary =
      applyRecognizedLoanCredit(
        borrower.financialSummary,
        result.totalApplied,
      )

    // Update Collection Schedules

    setSchedules(
      result.updatedSchedules,
    )

    // Update Advance Credit Balance

    setAdvanceCredits((current) =>
      current.map((record) =>
        record.borrowerCode === borrowerCode &&
        record.loanCode === loanCode
          ? result.updatedCredit
          : record,
      ),
    )

    // Preserve Advance Application History

    setAdvanceApplications((current) => [
      ...current,
      ...result.applications,
    ])

    // Update Outstanding Loan Balance

    setLoanBalances((current) => ({
      ...current,

      [loanKey]:
        (currentBalance - applied) / 100,
    }))

    // Synchronize Borrower Financial Summary

    setBorrowers((current) =>
      current.map((record) =>
        record.borrowerCode !== borrowerCode
          ? record
          : {
              ...record,

              updatedAt: now,

              financialSummary:
                nextBorrowerSummary,
            },
      ),
    )

    // No new payment transaction is created.
    // Advance credit was already received previously.

    return result.applications
  }

  // ========================================
  // Context Provider
  // ========================================

  return (
    <PaymentsContext.Provider
      value={{
        transactions,
        schedules,
        advanceCredits,
        advanceApplications,

        reminders,
        setReminders,

        setSchedules,
        recordPayment,
        applyExistingAdvance,
      }}
    >
      {children}
    </PaymentsContext.Provider>
  )
}