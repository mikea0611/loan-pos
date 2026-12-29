
export type ReconciliationSeverity =
  | 'error'
  | 'warning'
  | 'info'

export type ReconciliationCategory =
  | 'payment-total'
  | 'allocation'
  | 'duplicate-reference'
  | 'installment-balance'
  | 'advance-credit'
  | 'invalid-amount'

export interface ReconciliationIssue {
  id: string
  severity: ReconciliationSeverity
  category: ReconciliationCategory
  reference: string
  message: string
}

export interface PaymentReconciliationSummary {
  totalTransactions: number
  recordedTransactions: number
  voidedTransactions: number

  totalCashReceived: number
  totalLoanAllocated: number
  totalAdvanceRecorded: number
  totalPenalties: number

  totalOutstandingInstallments: number
  totalAvailableAdvance: number

  verifiedTransactions: number
  unverifiedHistoricalTransactions: number

  errorCount: number
  warningCount: number
  infoCount: number

  isBalanced: boolean
}

export interface PaymentReconciliationResult {
  generatedAt: string
  summary: PaymentReconciliationSummary
  issues: ReconciliationIssue[]
}
