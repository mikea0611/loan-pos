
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

export interface BorrowerFinancialSummary {
  totalLoanAccounts: number
  activeLoanAccounts: number

  totalPrincipalReleased: number
  totalAgreedPayable: number
  totalLoanPayments: number
  outstandingReceivables: number
}

export interface BorrowerDirectoryRecord
  extends Borrower {
  financialSummary: BorrowerFinancialSummary
}

export interface BorrowerProfile
  extends BorrowerDirectoryRecord {
  documents: BorrowerDocument[]
  demoDocuments?: PendingBorrowerDocument[]
}

export interface BorrowersSummary {
  totalBorrowers: number
  withActiveLoans: number
  noActiveLoans: number
  archivedBorrowers: number
}

export interface BorrowerFormValues {
  fullName: string
  contactNumber: string
  address: string
  remarks: string
}

export type BorrowerSort =
  | 'newest'
  | 'oldest'
  | 'name-asc'
  | 'name-desc'
  | 'balance-desc'

export type BorrowerPageSize = 10 | 25 | 50

export interface BorrowerPaginationResult {
  items: BorrowerDirectoryRecord[]
  totalItems: number
  totalPages: number
  currentPage: number
  startItem: number
  endItem: number
}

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
