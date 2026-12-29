import type { FinanceState } from '../../capital-cash-flow/types/finance.types'

export const reportTabs = ['Overview', 'Loans', 'Collections', 'Interest & Profit', 'Borrowers'] as const
export type ReportTab = typeof reportTabs[number]
export type ReportPreset = 'This Month' | 'Today' | 'Last Month' | 'This Year' | 'All Time' | 'Custom'
export type DateRange = { from: string; to: string }
export interface ReportFilters extends DateRange {
  borrowerCode: string
  loanCode: string
  loanStatus: string
  scheduleStatus: string
  paymentMethod: string
}
export const allEntities = 'all'

/** Source interfaces are deliberately read-only projections of the existing providers.
 * Loan, schedule and payment records are in PHP; the financial ledger is in centavos.
 */
export interface ReportBorrower {
  borrowerCode: string
  fullName: string
  status: string
}
export interface ReportLoan {
  id: string
  loanCode: string
  borrowerCode: string
  source: 'legacy-demo' | 'new-demo'
  status: string
  displayStatus: string
  releasedOn: string | null
  releaseDate: string
  maturityDate: string
  principal: number
  agreedInterest: number
  agreedPayable: number
  totalLoanPayments: number
  outstandingReceivables: number
  advanceBalance: number
  totalInstallments: number
  paidInstallments: number
  nextUnpaidDueDate: string | null
  scheduleReconciled: boolean
}
export interface ReportSchedule {
  id: string
  installmentCode: string
  borrowerCode: string
  borrowerName: string
  loanCode: string
  dueDate: string
  scheduledAmount: number
  creditedAmount: number
  remainingAmount: number
  advanceApplied: number
  status: string
}
export interface ReportPayment {
  id: string
  paymentCode: string
  borrowerCode: string
  borrowerName: string
  loanCode: string
  paymentDate: string
  paymentMethod: string | null
  paymentType: string
  status: string
  cashReceived: number
  regularAmount: number
  advanceAmount: number
  settlementAmount: number
  penaltyAmount: number
}
export interface ReportInput {
  today: string
  borrowers: readonly ReportBorrower[]
  loans: readonly ReportLoan[]
  schedules: readonly ReportSchedule[]
  payments: readonly ReportPayment[]
  finance: FinanceState
  /** Known remaining contracted interest on currently active new-demo loans. */
  futureInterest: number
}
export type ReportValue = string | number | null
export type ValueKind = 'money' | 'percent' | 'count' | 'text'
export interface ReportColumn {
  label: string
  kind: ValueKind
  width?: number
}
export interface ReportMetric {
  label: string
  value: ReportValue
  kind: ValueKind
  note?: string
}
export interface ReportTable {
  id: string
  title: string
  description: string
  columns: ReportColumn[]
  rows: ReportValue[][]
}
export interface ReportSeries {
  label: string
  color: string
  values: { month: string; amount: number }[]
}
export interface ReportChart {
  id: string
  title: string
  description: string
  style: 'bar' | 'line'
  series: ReportSeries[]
}
export interface ReportView {
  tab: ReportTab
  title: string
  period: string
  scope: string
  today: string
  metrics: ReportMetric[]
  charts: ReportChart[]
  tables: ReportTable[]
  notes: string[]
}
export type ExportFormat = 'excel' | 'pdf'
export type ExportScope = 'current' | 'business'
export type ExportDetail = 'summary' | 'full'
