
import type {
  BorrowerPaymentType,
  BorrowerPaymentStatus,
} from '../../borrowers/types/borrower.types'

export interface PaymentAllocation {
  id: string
  installmentCode: string
  loanCode: string
  installmentNumber: number
  amount: number
}

export interface PaymentTransaction {
  id: string
  paymentCode: string
  borrowerCode: string
  borrowerName: string
  loanCode: string
  paymentDate: string
  paymentMethod: string
  paymentType: BorrowerPaymentType
  status: BorrowerPaymentStatus
  cashReceived: number
  regularAmount: number
  advanceAmount: number
  settlementAmount: number
  penaltyAmount: number
  allocations: PaymentAllocation[]
  remarks: string | null
  recordedAt: string
}

export interface AdvanceCredit {
  borrowerCode: string
  loanCode: string
  balance: number
  updatedAt: string
}

export interface AdvanceCreditApplication {
  id: string
  borrowerCode: string
  loanCode: string
  installmentCode: string
  amount: number
  appliedAt: string
}

export interface PaymentFormValues {
  borrowerCode: string
  loanCode: string
  paymentDate: string
  paymentMethod: string
  cashReceived: number
  penaltyAmount: number
  acceptAdvance: boolean
  remarks: string
}

export interface PaymentAllocationResult {
  allocations: PaymentAllocation[]
  regularAmount: number
  advanceAmount: number
  penaltyAmount: number
  cashReceived: number
  remainingAdvance: number
  totalAllocated: number
}

export interface PaymentSummary {
  totalTransactions: number
  totalCashReceived: number
  totalLoanPayments: number
  totalAdvanceCredits: number
  totalPenalties: number
}
