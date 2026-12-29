import type { BorrowerProfile } from '../../borrowers/types/borrower.types'
import type { LoanAccount } from '../../loans/types/loan.types'
import type { PaymentTransaction, AdvanceCredit, AdvanceCreditApplication } from '../../payments/types/payment.types'
import type { CollectionScheduleRecord } from '../../collections/types/collection.types'
import type { CollectionReminder } from '../../collections/types/collection-reminder.types'
import type { FinanceState } from '../../capital-cash-flow/types/finance.types'

export const dateFormats = ['MMM D, YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'] as const
export type DateFormat = typeof dateFormats[number]
export interface PaymentMethodSetting { id: string; name: string; active: boolean }
export interface NotificationSettings {
  enabled: boolean
  dueToday: boolean
  upcoming: boolean
  overdue: boolean
  reminders: boolean
  financial: boolean
  reconciliation: boolean
  leadDays: number
}
export interface Preferences {
  dateFormat: DateFormat
  monthlyRate: string
  paymentMethods: PaymentMethodSetting[]
  allowManualMethod: boolean
  notifications: NotificationSettings
}
export type Category = 'Settings' | 'Borrowers' | 'Loans' | 'Payments' | 'Finance' | 'Reconciliation' | 'Reminders' | 'Data & Backup'
export interface ActivityRecord {
  id: string
  category: Category
  action: string
  reference: string
  recordedAt: string
  detail: string
}
export type ImportMode = 'borrowers' | 'legacy-loans'
export const importFields = ['name','borrowerCode','contact','address','loanReference','principal','interest','payable','paid','outstanding','weekly','term','dueDate'] as const
export type ImportField = typeof importFields[number]
export type ColumnMapping = Partial<Record<ImportField, number>>
export interface ExcelRow { rowNumber: number; cells: string[] }
export interface ExcelSheet { name: string; rows: ExcelRow[]; width: number }
export interface ImportReviewRow {
  rowNumber: number
  raw: string[]
  values: Partial<Record<ImportField,string>>
  status: 'Ready' | 'Review' | 'Invalid'
  issues: string[]
}
export interface ImportBatch {
  id: string
  reference: string
  recordedAt: string
  file: File
  fingerprint: string
  sheet: string
  mode: ImportMode
  headerRow: number
  firstRow: number
  lastRow: number
  mapping: ColumnMapping
  rows: ImportReviewRow[]
  registered: number
  reason: string
}
export interface AdminState {
  preferences: Preferences
  history: ActivityRecord[]
  imports: ImportBatch[]
  lastBackupAt: string | null
}
export interface DemoSessionState {
  borrowers: BorrowerProfile[]
  accounts: LoanAccount[]
  loanBalances: Record<string,number>
  transactions: PaymentTransaction[]
  schedules: CollectionScheduleRecord[]
  advanceCredits: AdvanceCredit[]
  advanceApplications: AdvanceCreditApplication[]
  reminders: CollectionReminder[]
  finance: FinanceState
}
export interface BackupPayload { session: DemoSessionState; admin: AdminState }
