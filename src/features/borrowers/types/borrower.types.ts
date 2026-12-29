
// ========================================
// Borrower Status and Filters
// ========================================

export type BorrowerStatus =
  | 'Active'
  | 'Archived'

export type BorrowerFilter =
  | 'all'
  | 'with-active-loans'
  | 'no-active-loans'
  | 'archived'

export type BorrowerLoanStatus =
  | 'With Active Loans'
  | 'No Active Loans'
  | 'Archived'

// ========================================
// Borrower Identification Documents
// ========================================

export type LegalIdType =
  | 'National ID'
  | "Driver's License"
  | 'Passport'
  | 'UMID'
  | "Voter's ID"
  | 'Other'

export type BorrowerDocumentMimeType =
  | 'image/jpeg'
  | 'image/png'
  | 'application/pdf'

export interface BorrowerDocument {
  id: string
  borrowerId: string
  documentType: LegalIdType
  fileName: string
  mimeType: BorrowerDocumentMimeType
  fileSize: number
  uploadedAt: string
  remarks: string | null
  isActive: boolean
}

// ========================================
// Borrower Information
// ========================================

export interface Borrower {
  id: string
  borrowerCode: string
  fullName: string
  contactNumber: string | null
  address: string | null
  remarks: string | null
  status: BorrowerStatus
  createdAt: string
  updatedAt: string
  archivedAt: string | null
  archiveReason: string | null
}

// ========================================
// Borrower Financial Summary
// ========================================

export interface BorrowerFinancialSummary {
  totalLoanAccounts: number
  activeLoanAccounts: number
  totalPrincipalReleased: number
  totalAgreedPayable: number
  totalLoanPayments: number
  outstandingReceivables: number
}

// ========================================
// Borrower Directory and Profile
// ========================================

export interface BorrowerDirectoryRecord
  extends Borrower {
  financialSummary: BorrowerFinancialSummary
}

export interface BorrowerProfile
  extends BorrowerDirectoryRecord {
  documents: BorrowerDocument[]
  demoDocuments?: PendingBorrowerDocument[]
  managementHistory?: BorrowerManagementEvent[]
}

export interface BorrowersSummary {
  totalBorrowers: number
  withActiveLoans: number
  noActiveLoans: number
  archivedBorrowers: number
}

// ========================================
// Borrower Registration Form
// ========================================

export interface BorrowerFormValues {
  fullName: string
  contactNumber: string
  address: string
  remarks: string
}

// ========================================
// Directory Sorting and Pagination
// ========================================

export type BorrowerSort =
  | 'newest'
  | 'oldest'
  | 'name-asc'
  | 'name-desc'
  | 'balance-desc'

export type BorrowerPageSize =
  | 10
  | 25
  | 50

export interface BorrowerPaginationResult {
  items: BorrowerDirectoryRecord[]
  totalItems: number
  totalPages: number
  currentPage: number
  startItem: number
  endItem: number
}

// ========================================
// Pending Borrower Documents
// ========================================

export const borrowerIdentificationTypes = [
  'National ID',
  "Driver's License",
  'Passport',
  'UMID',
  "Voter's ID",
  'Other',
] as const

export type BorrowerIdentificationType =
  (typeof borrowerIdentificationTypes)[number]

export interface PendingBorrowerDocument {
  id: string
  identificationType: BorrowerIdentificationType
  file: File
}

// ========================================
// Borrower Active Loan Accounts
// ========================================

export interface BorrowerActiveLoan {
  borrowerCode: string
  loanCode: string

  principal: number
  agreedPayable: number
  outstandingReceivables: number

  totalInstallments: number
  paidInstallments: number

  releaseDate: string
  nextUnpaidDueDate: string | null

  status: 'Active' | 'Overdue'
}

// ========================================
// Borrower Loan History
// ========================================

export type BorrowerLoanHistoryStatus =
  | 'Active'
  | 'Overdue'
  | 'Completed'
  | 'Settled Early'
  | 'Cancelled'

export interface BorrowerLoanHistoryRecord
  extends Omit<BorrowerActiveLoan, 'status'> {
  status: BorrowerLoanHistoryStatus

  termLabel: string
  monthlyInterestRate: number | null

  agreedInterest: number
  totalLoanPayments: number

  firstDueDate: string
  maturityDate: string
  closedAt: string | null
}

// ========================================
// Borrower Payment History
// ========================================

export type BorrowerPaymentType =
  | 'Regular'
  | 'Partial'
  | 'Early Settlement'

export type BorrowerPaymentStatus =
  | 'Recorded'
  | 'Voided'

export interface BorrowerPaymentHistoryRecord {
  id: string

  paymentCode: string
  borrowerCode: string
  loanCode: string

  paymentDate: string
  paymentType: BorrowerPaymentType
  status: BorrowerPaymentStatus

  regularAmount: number
  advanceAmount: number
  settlementAmount: number
  penaltyAmount: number

  totalReceived: number

  paymentMethod: string | null
  remarks: string | null
}

export interface BorrowerPaymentHistorySummary {
  paymentCount: number

  regularPayments: number
  advancePayments: number
  settlementPayments: number
  penaltiesPaid: number

  totalLoanPayments: number
  totalCashReceived: number
}

// ========================================
// Borrower Management History
// ========================================

export type BorrowerManagementAction =
  | 'Edited'
  | 'Archived'
  | 'Restored'

export interface BorrowerManagementEvent {
  id: string
  borrowerId: string

  action: BorrowerManagementAction

  occurredAt: string
  reason: string | null

  previousValues: Record<string, unknown>
  updatedValues: Record<string, unknown>
}
