import type { BorrowerLoanHistoryRecord } from '../../borrowers/types/borrower.types'

export type LoanTermMode = 'monthly' | 'custom-weekly'
export type LoanLifecycleStatus = 'Pending Release' | 'Active' | 'Completed' | 'Settled Early' | 'Cancelled'
export type LoanDisplayStatus = LoanLifecycleStatus | 'Overdue'

export interface LoanTermsInput {
  principal: string
  termMode: LoanTermMode
  months: string
  weeks: string
  monthlyRate: string
  customInterest: string
  releaseDate: string
  firstDueDate: string
}

export interface PlannedInstallment {
  installmentNumber: number
  dueDate: string
  scheduledAmount: number
  principalAmount: number
  interestAmount: number
}

export interface LoanPlan {
  principal: number
  agreedInterest: number
  agreedPayable: number
  monthlyInterestRate: number | null
  termLabel: string
  totalInstallments: number
  releaseDate: string
  firstDueDate: string
  maturityDate: string
  installments: PlannedInstallment[]
}

export interface LoanActivity {
  id: string
  kind: 'Created' | 'Draft Updated' | 'Released' | 'Cancelled' | 'Due Date Changed' | 'Completed'
  recordedAt: string
  reason: string
  installmentCode?: string
  previousDueDate?: string
  newDueDate?: string
}

export interface LoanAccount {
  id: string
  loanCode: string
  borrowerCode: string
  status: LoanLifecycleStatus
  source: 'legacy-demo' | 'new-demo'
  terms: LoanTermsInput | null
  plan: LoanPlan | null
  legacy: BorrowerLoanHistoryRecord | null
  remarks: string
  createdAt: string | null
  releasedOn: string | null
  closedAt: string | null
  activities: LoanActivity[]
}

export interface LoanView extends LoanAccount {
  displayStatus: LoanDisplayStatus
  principal: number
  agreedInterest: number
  agreedPayable: number
  termLabel: string
  monthlyInterestRate: number | null
  totalInstallments: number
  paidInstallments: number
  releaseDate: string
  firstDueDate: string
  maturityDate: string
  nextUnpaidDueDate: string | null
  outstandingReceivables: number
  totalLoanPayments: number
  advanceBalance: number
  scheduleCount: number
  scheduleReconciled: boolean
}

export interface SaveLoanDraftInput {
  borrowerCode: string
  terms: LoanTermsInput
  remarks: string
}
