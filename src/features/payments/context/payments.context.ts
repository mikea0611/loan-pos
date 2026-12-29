import { createContext } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { CollectionScheduleRecord } from '../../collections/types/collection.types'
import type { CollectionReminder } from '../../collections/types/collection-reminder.types'
import type { BorrowerLoanHistoryRecord } from '../../borrowers/types/borrower.types'
import type { LoanView, SaveLoanDraftInput } from '../../loans/types/loan.types'
import type { PaymentFormValues, PaymentTransaction, AdvanceCredit, AdvanceCreditApplication } from '../types/payment.types'
import type { DatedPaymentPreview } from '../utils/dated-payment.utils'

import type { FinanceState, ManualTransactionInput, ReconciliationInput } from '../../capital-cash-flow/types/finance.types'

import type { DemoSessionState } from '../../settings/types/settings.types'

export interface PaymentsContextValue {
  captureSession: () => DemoSessionState
  restoreSession: (snapshot: DemoSessionState) => void
  finance: FinanceState
  recordFinancialTransaction: (input: ManualTransactionInput) => void
  adjustFinancialTransaction: (id: string, reason: string, confirmed: boolean, replacement?: ManualTransactionInput) => void
  recordCashCount: (input: ReconciliationInput) => void
  resolveCashCount: (id: string, amount: number, reason: string, confirmed: boolean) => void
  adjustCashCount: (id: string, reason: string, confirmed: boolean, replacement?: ReconciliationInput) => void
  transactions: PaymentTransaction[]
  schedules: CollectionScheduleRecord[]
  advanceCredits: AdvanceCredit[]
  advanceApplications: AdvanceCreditApplication[]
  reminders: CollectionReminder[]
  setReminders: Dispatch<SetStateAction<CollectionReminder[]>>
  setSchedules: Dispatch<SetStateAction<CollectionScheduleRecord[]>>
  loans: LoanView[]
  loanHistory: BorrowerLoanHistoryRecord[]
  createLoan: (values: SaveLoanDraftInput) => string
  editLoan: (loanCode: string, values: SaveLoanDraftInput) => void
  releaseLoan: (loanCode: string, confirmed: boolean, reason: string, fundingOverride?: boolean) => void
  cancelPendingLoan: (loanCode: string, reason: string) => void
  rescheduleInstallment: (loanCode: string, installmentCode: string, newDate: string, reason: string) => void
  previewPayment: (values: PaymentFormValues) => DatedPaymentPreview
  recordPayment: (values: PaymentFormValues) => PaymentTransaction
  applyExistingAdvance: (borrowerCode: string, loanCode: string) => AdvanceCreditApplication[]
}

export const PaymentsContext = createContext<PaymentsContextValue | undefined>(undefined)
