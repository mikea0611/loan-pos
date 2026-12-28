
import type {
  BorrowerProfile,
  PendingBorrowerDocument,
} from '../types/borrower.types'

import type {
  BorrowerFormValues,
} from '../schemas/borrower.schema'

export interface BorrowerDuplicateMatch {
  borrower: BorrowerProfile
  reasons: string[]
}

function normalizeName(value: string): string {
  return value
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('en-PH')
}

function normalizeContact(value: string): string {
  const digits = value.replace(/\D/g, '')

  // Normalize Philippine mobile numbers.
  if (/^639\d{9}$/.test(digits)) {
    return `0${digits.slice(2)}`
  }

  if (/^9\d{9}$/.test(digits)) {
    return `0${digits}`
  }

  return digits
}

export function findDuplicateBorrowers(
  borrowers: BorrowerProfile[],
  values: BorrowerFormValues,
): BorrowerDuplicateMatch[] {
  const name = normalizeName(values.fullName)

  const contact = normalizeContact(
    values.contactNumber,
  )

  const matches: BorrowerDuplicateMatch[] = []

  for (const borrower of borrowers) {
    const reasons: string[] = []

    if (
      name !== '' &&
      normalizeName(borrower.fullName) === name
    ) {
      reasons.push('Matching full name')
    }

    if (
      contact !== '' &&
      borrower.contactNumber &&
      normalizeContact(
        borrower.contactNumber,
      ) === contact
    ) {
      reasons.push('Matching contact number')
    }

    if (reasons.length > 0) {
      matches.push({
        borrower,
        reasons,
      })
    }
  }

  return matches
}

export function generateBorrowerCode(
  borrowers: BorrowerProfile[],
): string {
  const highestNumber = borrowers.reduce(
    (highest, borrower) => {
      const match =
        /^BR-(\d+)$/.exec(borrower.borrowerCode)

      if (!match) return highest

      const number = Number(match[1])

      return Math.max(highest, number)
    },
    0,
  )

  return `BR-${String(
    highestNumber + 1,
  ).padStart(4, '0')}`
}


export function createDemoBorrower(
  values: BorrowerFormValues,
  borrowers: BorrowerProfile[],
  pendingDocuments: PendingBorrowerDocument[] = [],
): BorrowerProfile {
  const timestamp = new Date().toISOString()

  return {
    id: crypto.randomUUID(),

    borrowerCode:
      generateBorrowerCode(borrowers),

    fullName: values.fullName
      .trim()
      .replace(/\s+/g, ' '),

    contactNumber:
      values.contactNumber.trim() || null,

    address:
      values.address.trim() || null,

    remarks:
      values.remarks.trim() || null,

    status: 'Active',

    createdAt: timestamp,
    updatedAt: timestamp,

    archivedAt: null,
    archiveReason: null,

    financialSummary: {
      totalLoanAccounts: 0,
      activeLoanAccounts: 0,
      totalPrincipalReleased: 0,
      totalAgreedPayable: 0,
      totalLoanPayments: 0,
      outstandingReceivables: 0,
    },

    documents: [],

    demoDocuments: [...pendingDocuments],
  }
}
