
import type {
  BorrowerDirectoryRecord,
  BorrowerSort,
  BorrowerPageSize,
  BorrowerPaginationResult,
} from '../types/borrower.types'

export function sortBorrowers(
  borrowers: BorrowerDirectoryRecord[],
  sort: BorrowerSort,
): BorrowerDirectoryRecord[] {
  return [...borrowers].sort((a, b) => {
    let result = 0

    switch (sort) {
      case 'newest':
        result =
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
        break

      case 'oldest':
        result =
          new Date(a.createdAt).getTime() -
          new Date(b.createdAt).getTime()
        break

      case 'name-asc':
        result = a.fullName.localeCompare(
          b.fullName,
          'en-PH',
          { sensitivity: 'base' },
        )
        break

      case 'name-desc':
        result = b.fullName.localeCompare(
          a.fullName,
          'en-PH',
          { sensitivity: 'base' },
        )
        break

      case 'balance-desc':
        result =
          b.financialSummary.outstandingReceivables -
          a.financialSummary.outstandingReceivables
        break
    }

    return (
      result ||
      a.borrowerCode.localeCompare(b.borrowerCode)
    )
  })
}

export function paginateBorrowers(
  borrowers: BorrowerDirectoryRecord[],
  page: number,
  pageSize: BorrowerPageSize,
): BorrowerPaginationResult {
  const totalItems = borrowers.length

  const totalPages = Math.max(
    1,
    Math.ceil(totalItems / pageSize),
  )

  const requestedPage = Number.isFinite(page)
    ? Math.trunc(page)
    : 1

  const currentPage = Math.min(
    Math.max(requestedPage, 1),
    totalPages,
  )

  const startIndex =
    (currentPage - 1) * pageSize

  const items = borrowers.slice(
    startIndex,
    startIndex + pageSize,
  )

  return {
    items,
    totalItems,
    totalPages,
    currentPage,

    startItem:
      totalItems === 0 ? 0 : startIndex + 1,

    endItem:
      totalItems === 0
        ? 0
        : startIndex + items.length,
  }
}
