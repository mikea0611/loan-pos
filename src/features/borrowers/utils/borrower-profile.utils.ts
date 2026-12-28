
import type {
  BorrowerProfile,
  BorrowerActiveLoan,
} from '../types/borrower.types'

export function findBorrowerByCode(
  borrowers: BorrowerProfile[],
  borrowerCode: string,
): BorrowerProfile | undefined {
  return borrowers.find(
    (borrower) =>
      borrower.borrowerCode === borrowerCode,
  )
}

export function getBorrowerActiveLoans(
  loans: BorrowerActiveLoan[],
  borrowerCode: string,
): BorrowerActiveLoan[] {
  return loans.filter(
    (loan) =>
      loan.borrowerCode === borrowerCode,
  )
}

export function calculateInstallmentProgress(
  paidInstallments: number,
  totalInstallments: number,
): number {
  if (
    !Number.isFinite(paidInstallments) ||
    !Number.isFinite(totalInstallments) ||
    totalInstallments <= 0
  ) {
    return 0
  }

  const percentage =
    (paidInstallments / totalInstallments) * 100

  return Math.min(
    100,
    Math.max(0, percentage),
  )
}
