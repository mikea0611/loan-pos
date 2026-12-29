
import { useState } from 'react'
import { Users } from 'lucide-react'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'

import { Button } from '@/components/ui/button'

import EmptyState from '@/components/shared/EmptyState'
import DirectoryPagination from '@/components/shared/DirectoryPagination'

import BorrowerFilterTabs from './BorrowerFilterTabs'
import BorrowersToolbar from './BorrowersToolbar'
import BorrowersTable from './BorrowersTable'
import BorrowerMobileCard from './BorrowerMobileCard'

import BorrowerDirectoryExportDialog
  from './BorrowerDirectoryExportDialog'

import {
  calculateBorrowersSummary,
  filterBorrowers,
  searchBorrowers,
} from '../utils/borrower.utils'

import {
  sortBorrowers,
  paginateBorrowers,
} from '../utils/borrower-directory.utils'

import type {
  BorrowerDirectoryRecord,
  BorrowerFilter,
  BorrowerSort,
  BorrowerPageSize,
} from '../types/borrower.types'

import type {
  BorrowerDirectoryExportFilters,
} from '../types/borrower-statement.types'

interface BorrowersDirectoryProps {
  borrowers: BorrowerDirectoryRecord[]
}

const emptyMessages: Record<
  BorrowerFilter,
  string
> = {
  all:
    'Registered borrowers will appear here.',

  'with-active-loans':
    'There are currently no borrowers with active loans.',

  'no-active-loans':
    'There are currently no registered borrowers without active loans.',

  archived:
    'Archived borrower records will appear here.',
}

export default function BorrowersDirectory({
  borrowers,
}: BorrowersDirectoryProps) {
  const [filter, setFilter] =
    useState<BorrowerFilter>('all')

  const [searchTerm, setSearchTerm] =
    useState('')

  const [sort, setSort] =
    useState<BorrowerSort>('newest')

  const [page, setPage] =
    useState(1)

  const [pageSize, setPageSize] =
    useState<BorrowerPageSize>(10)

  const [exportOpen, setExportOpen] =
    useState(false)

  const summary =
    calculateBorrowersSummary(borrowers)

  // 1. Apply status filter.
  const filteredBorrowers =
    filterBorrowers(borrowers, filter)

  // 2. Apply search.
  const searchedBorrowers =
    searchBorrowers(
      filteredBorrowers,
      searchTerm,
    )

  // 3. Apply sorting.
  const sortedBorrowers =
    sortBorrowers(searchedBorrowers, sort)

  // 4. Apply pagination.
  const pagination =
    paginateBorrowers(
      sortedBorrowers,
      page,
      pageSize,
    )

  const hasSearch =
    searchTerm.trim().length > 0

  const exportFilters:
    BorrowerDirectoryExportFilters = {
      filter,
      searchTerm,
      sort,
    }

  function handleFilterChange(
    value: BorrowerFilter,
  ) {
    setFilter(value)
    setPage(1)
  }

  function handleSearchChange(
    value: string,
  ) {
    setSearchTerm(value)
    setPage(1)
  }

  function handleSortChange(
    value: BorrowerSort,
  ) {
    setSort(value)
    setPage(1)
  }

  function handlePageSizeChange(
    value: BorrowerPageSize,
  ) {
    setPageSize(value)
    setPage(1)
  }

  return (
    <section
      aria-labelledby="borrower-directory-heading"
      className="min-w-0"
    >
      <Card className="min-w-0 shadow-sm">
        <CardHeader>
          <CardTitle
            id="borrower-directory-heading"
            className="text-lg font-semibold"
          >
            Borrower Directory
          </CardTitle>

          <CardDescription>
            View registered borrowers and
            their loan accounts.
          </CardDescription>
        </CardHeader>

        <CardContent className="min-w-0 space-y-4">
          {/* Status Filters */}

          <BorrowerFilterTabs
            filter={filter}
            summary={summary}
            onFilterChange={handleFilterChange}
          />

          {/* Search and Sorting */}

          <BorrowersToolbar
            searchTerm={searchTerm}
            sort={sort}
            onSearchChange={handleSearchChange}
            onSortChange={handleSortChange}
            onExportClick={() =>
              setExportOpen(true)
            }
          />

          {/* Borrower Records */}

          {pagination.totalItems === 0 ? (
            <div className="space-y-3">
              <EmptyState
                icon={Users}
                title="No borrowers found"
                description={
                  hasSearch
                    ? 'No borrowers match your search. Try a different name, code or contact number.'
                    : emptyMessages[filter]
                }
              />

              {hasSearch && (
                <div className="flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      handleSearchChange('')
                    }
                  >
                    Clear search
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Desktop Table */}

              <div className="hidden xl:block">
                <BorrowersTable
                  borrowers={pagination.items}
                />
              </div>

              {/* Tablet and Mobile Cards */}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:hidden">
                {pagination.items.map(
                  (borrower) => (
                    <BorrowerMobileCard
                      key={borrower.id}
                      borrower={borrower}
                    />
                  ),
                )}
              </div>
            </>
          )}

          {/* Pagination */}

          <DirectoryPagination
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            startItem={pagination.startItem}
            endItem={pagination.endItem}
            pageSize={pageSize}
            itemLabel="borrowers"
            onPageChange={setPage}
            onPageSizeChange={handlePageSizeChange}
          />
        </CardContent>
      </Card>

      {/* Directory Export Dialog */}

      <BorrowerDirectoryExportDialog
        borrowers={borrowers}
        open={exportOpen}
        onOpenChange={setExportOpen}
        initialFilters={exportFilters}
      />
    </section>
  )
}
