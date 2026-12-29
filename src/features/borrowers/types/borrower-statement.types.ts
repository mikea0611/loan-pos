import type {
  BorrowerStatus,
  BorrowerLoanHistoryStatus,
  BorrowerPaymentType,
  BorrowerFilter,
  BorrowerSort,
} from './borrower.types'

// ========================================
// Statement Filter Types
// ========================================

export type BorrowerStatementDateRange =
  | 'all'
  | 'month'
  | 'year'
  | 'custom'

export type BorrowerExportFormat =
  | 'pdf'
  | 'excel'

export interface BorrowerStatementFilters {
  loanCode: string
  dateRange: BorrowerStatementDateRange
  startDate: string
  endDate: string
}

export interface BorrowerStatementPeriod {
  startDate: string | null
  endDate: string | null
  label: string
}

// ========================================
// Borrower Information
// ========================================

export interface BorrowerStatementIdentity {
  borrowerCode: string
  fullName: string
  contactNumber: string | null
  address: string | null
  status: BorrowerStatus
}

// ========================================
// Statement Loan Account
// ========================================

export interface BorrowerStatementLoan {
  loanCode: string

  status: BorrowerLoanHistoryStatus

  releaseDate: string
  firstDueDate: string
  maturityDate: string
  closedAt: string | null

  termLabel: string
  monthlyInterestRate: number | null

  principal: number
  agreedInterest: number
  agreedPayable: number

  totalLoanPayments: number
  outstandingReceivables: number

  totalInstallments: number
  paidInstallments: number

  nextUnpaidDueDate: string | null
}

// ========================================
// Statement Payment Transaction
// ========================================

export interface BorrowerStatementPayment {
  paymentCode: string
  loanCode: string
  paymentDate: string

  paymentType: BorrowerPaymentType

  regularAmount: number
  advanceAmount: number
  settlementAmount: number
  penaltyAmount: number

  totalLoanPayment: number
  totalReceived: number

  paymentMethod: string | null
}

// ========================================
// Current Loan Account Summary
// ========================================

export interface BorrowerStatementAccountSummary {
  totalLoanAccounts: number
  activeLoanAccounts: number

  totalPrincipalReleased: number
  totalAgreedInterest: number
  totalAgreedPayable: number

  totalLoanPayments: number
  outstandingReceivables: number
}

// ========================================
// Selected-Period Payment Summary
// ========================================

export interface BorrowerStatementPaymentSummary {
  paymentCount: number

  regularPayments: number
  advancePayments: number
  settlementPayments: number
  penaltiesPaid: number

  totalLoanPayments: number
  totalCashReceived: number
}

// ========================================
// Statement Data
// ========================================

export interface BorrowerStatementData {
  statementTitle: string

  generatedAt: string
  isDemoData: boolean

  borrower: BorrowerStatementIdentity

  filters: BorrowerStatementFilters
  period: BorrowerStatementPeriod

  selectedLoanLabel: string

  loans: BorrowerStatementLoan[]
  payments: BorrowerStatementPayment[]

  accountSummary: BorrowerStatementAccountSummary

  paymentSummary: BorrowerStatementPaymentSummary
}

// ========================================
// Borrower Directory Export
// ========================================

export interface BorrowerDirectoryExportFilters {
  filter: BorrowerFilter
  searchTerm: string
  sort: BorrowerSort
}

export interface BorrowerDirectoryExportRow {
  borrowerCode: string
  fullName: string

  contactNumber: string | null
  address: string | null

  status: BorrowerStatus

  totalLoanAccounts: number
  activeLoanAccounts: number

  outstandingReceivables: number

  createdAt: string
}

export interface BorrowerDirectoryExportSummary {
  totalBorrowers: number
  withActiveLoans: number
  noActiveLoans: number
  archivedBorrowers: number

  totalLoanAccounts: number
  activeLoanAccounts: number

  totalOutstandingReceivables: number
}

export interface BorrowerDirectoryExportData {
  generatedAt: string
  isDemoData: boolean

  filters: BorrowerDirectoryExportFilters

  rows: BorrowerDirectoryExportRow[]

  summary: BorrowerDirectoryExportSummary
}