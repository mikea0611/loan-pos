
import { createContext } from 'react'

import type {
  Dispatch,
  SetStateAction,
} from 'react'

import type {
  CollectionScheduleRecord,
} from '../../collections/types/collection.types'

import type {
  CollectionReminder,
} from '../../collections/types/collection-reminder.types'

import type {
  AdvanceCredit,
  AdvanceCreditApplication,
  PaymentTransaction,
  PaymentFormValues,
} from '../types/payment.types'

export interface PaymentsContextValue {
  transactions: PaymentTransaction[]

  schedules: CollectionScheduleRecord[]

  advanceCredits: AdvanceCredit[]

  advanceApplications: AdvanceCreditApplication[]

  reminders: CollectionReminder[]

  setSchedules: Dispatch<
    SetStateAction<CollectionScheduleRecord[]>
  >

  setReminders: Dispatch<
    SetStateAction<CollectionReminder[]>
  >

  recordPayment: (
    values: PaymentFormValues,
  ) => PaymentTransaction

  applyExistingAdvance: (
    borrowerCode: string,
    loanCode: string,
  ) => AdvanceCreditApplication[]
}

export const PaymentsContext =
  createContext<PaymentsContextValue | null>(null)
