
import type {
  BorrowerDirectoryRecord,
  BorrowerFilter,
  BorrowerLoanStatus,
  BorrowersSummary,
} from '../types/borrower.types'

export function getBorrowerLoanStatus(
  borrower: BorrowerDirectoryRecord,
): BorrowerLoanStatus {
  if (borrower.status === 'Archived') {
    return 'Archived'
  }

  if (
    borrower.financialSummary.activeLoanAccounts > 0
  ) {
    return 'With Active Loans'
  }

  return 'No Active Loans'
}

export function calculateBorrowersSummary(
  borrowers: BorrowerDirectoryRecord[],
): BorrowersSummary {
  const summary: BorrowersSummary = {
    totalBorrowers: 0,
    withActiveLoans: 0,
    noActiveLoans: 0,
    archivedBorrowers: 0,
  }

  for (const borrower of borrowers) {
    if (borrower.status === 'Archived') {
      summary.archivedBorrowers += 1
      continue
    }

    summary.totalBorrowers += 1

    if (
      borrower.financialSummary.activeLoanAccounts > 0
    ) {
      summary.withActiveLoans += 1
    } else {
      summary.noActiveLoans += 1
    }
  }

  return summary
}

export function filterBorrowers(
  borrowers: BorrowerDirectoryRecord[],
  filter: BorrowerFilter,
): BorrowerDirectoryRecord[] {
  return borrowers.filter((borrower) => {
    const status = getBorrowerLoanStatus(borrower)

    switch (filter) {
      case 'all':
        return borrower.status !== 'Archived'

      case 'with-active-loans':
        return status === 'With Active Loans'

      case 'no-active-loans':
        return status === 'No Active Loans'

      case 'archived':
        return status === 'Archived'
    }
  })
}

export function normalizeBorrowerName(
  name: string,
): string {
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('en-PH')
}

export function normalizeContactNumber(
  contactNumber: string,
): string {
  const digits = contactNumber.replace(/\D/g, '')

  if (
    digits.startsWith('63') &&
    digits.length === 12
  ) {
    return `0${digits.slice(2)}`
  }

  return digits
}

export function searchBorrowers(
  borrowers: BorrowerDirectoryRecord[],
  searchTerm: string,
): BorrowerDirectoryRecord[] {
  const query = normalizeBorrowerName(searchTerm)

  if (!query) {
    return borrowers
  }

  const queryPhone =
    normalizeContactNumber(searchTerm)

  return borrowers.filter((borrower) => {
    const name = normalizeBorrowerName(
      borrower.fullName,
    )

    const code =
      borrower.borrowerCode.toLowerCase()

    const contact = normalizeContactNumber(
      borrower.contactNumber ?? '',
    )

    return (
      name.includes(query) ||
      code.includes(query) ||
      (
        /^[+\d\s().-]+$/.test(searchTerm.trim()) &&
        queryPhone.length > 0 &&
        contact.includes(queryPhone)
      )
    )
  })
}

export function canArchiveBorrower(
  borrower: BorrowerDirectoryRecord,
): boolean {
  return (
    borrower.status === 'Active' &&
    borrower.financialSummary.activeLoanAccounts === 0 &&
    borrower.financialSummary.outstandingReceivables === 0
  )
}
