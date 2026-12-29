/** Monetary values in financial records are integer centavos, not pesos. */
export const componentKeys = [
  'initialCapital', 'additionalCapital', 'capitalWithdrawn', 'principalDisbursed',
  'principalRecovered', 'interestRecognized', 'penaltyReceived', 'advanceReceived',
  'advanceRecognized', 'unclassifiedCredit', 'expense', 'salary', 'missingLoss',
  'missingRecovered', 'profitWithdrawn', 'verifiedCashAdjustment',
] as const

export type ComponentKey = typeof componentKeys[number]
export type LedgerComponent = { kind: ComponentKey; amount: number }
export type ManualKind =
  | 'Initial Capital' | 'Additional Capital' | 'Capital Withdrawal' | 'Profit Withdrawal'
  | 'Expense' | 'Salary' | 'Missing Funds' | 'Missing Funds Recovery'
export type FinancialKind = ManualKind | 'Loan Disbursement' | 'Payment Received'
  | 'Advance Recognition' | 'Verified Excess Cash' | 'Reversal'
export type FinancialSource = 'manual' | 'loan' | 'payment' | 'advance' | 'reconciliation'

export interface FinancialEntry {
  id: string
  reference: string
  kind: FinancialKind
  effectiveDate: string
  recordedAt: string
  source: FinancialSource
  sourceId: string | null
  sourceReference: string | null
  components: LedgerComponent[]
  cashDelta: number
  description: string
  reason: string
  category: string | null
  recipient: string | null
  salaryPeriod: string | null
  attachment: File | null
  reversesId: string | null
  replacesId: string | null
  fundingOverride: boolean
}

export interface ManualTransactionInput {
  kind: ManualKind
  amount: number
  effectiveDate: string
  description: string
  reason: string
  category: string
  recipient: string
  salaryPeriod: string
  attachment: File | null
  relatedLossId: string
  confirmed: boolean
  investigated: boolean
}

export interface CountBreakdown { label: string; amount: number }
export interface ReconciliationInput {
  effectiveDate: string
  actualCash: number
  breakdown: CountBreakdown[]
  reason: string
  relatedCountId: string
  confirmed: boolean
}
export interface CashReconciliation {
  id: string
  reference: string
  effectiveDate: string
  recordedAt: string
  ledgerCutoff: number
  expectedCash: number
  actualCash: number
  breakdown: CountBreakdown[]
  difference: number
  reason: string
  relatedCountId: string | null
  replacesId: string | null
}
export interface CountResolution {
  id: string
  countId: string
  ledgerEntryId: string
  amount: number
  kind: 'Confirmed Missing Funds' | 'Verified Excess Cash'
  reason: string
  recordedAt: string
}
export interface CountAdjustment {
  id: string
  countId: string
  kind: 'Voided' | 'Superseded'
  replacementId: string | null
  reason: string
  recordedAt: string
}
export interface FinanceState {
  ledger: FinancialEntry[]
  counts: CashReconciliation[]
  resolutions: CountResolution[]
  countAdjustments: CountAdjustment[]
}
export interface FinancialSummary extends Record<ComponentKey, number> {
  expectedCash: number
  investedCapital: number
  netCapital: number
  outstandingPrincipal: number
  unrecognizedAdvance: number
  actualProfit: number
  undistributedProfit: number
  projectedProfit: number
  cashRecoveryPercent: number | null
  principalRecoveryPercent: number | null
  remainingBreakEven: number
  consistencyDifference: number
}
export type CountStatus = 'Matched' | 'Unresolved' | 'Partially Resolved' | 'Resolved'
  | 'Related' | 'Voided' | 'Superseded'
