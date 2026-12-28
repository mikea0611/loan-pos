
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'

import { Button } from '@/components/ui/button'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface DirectoryPaginationProps {
  currentPage: number
  totalPages: number
  totalItems: number
  startItem: number
  endItem: number
  pageSize: 10 | 25 | 50
  itemLabel?: string
  onPageChange: (page: number) => void
  onPageSizeChange: (size: 10 | 25 | 50) => void
}

export default function DirectoryPagination({
  currentPage,
  totalPages,
  totalItems,
  startItem,
  endItem,
  pageSize,
  itemLabel = 'records',
  onPageChange,
  onPageSizeChange,
}: DirectoryPaginationProps) {
  const isFirstPage = currentPage <= 1

  const isLastPage =
    currentPage >= totalPages

  const isEmpty = totalItems === 0

  return (
    <div className="flex flex-col gap-4 border-t pt-4 xl:flex-row xl:items-center xl:justify-between">

      {/* Record Count */}
      <p
        aria-live="polite"
        className="text-sm text-muted-foreground"
      >
        {isEmpty
          ? `Showing 0 ${itemLabel}`
          : `Showing ${startItem}–${endItem} of ${totalItems} ${itemLabel}`}
      </p>

      <div className="flex flex-wrap items-center gap-3">

        {/* Page Size */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            Rows per page
          </span>

          <Select
            value={String(pageSize)}
            onValueChange={(value) =>
              onPageSizeChange(
                Number(value) as 10 | 25 | 50,
              )
            }
          >
            <SelectTrigger
              aria-label="Rows per page"
              className="w-[72px]"
            >
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="10">
                10
              </SelectItem>

              <SelectItem value="25">
                25
              </SelectItem>

              <SelectItem value="50">
                50
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Navigation */}
        <nav
          aria-label="Directory pagination"
          className="flex flex-wrap items-center gap-1"
        >
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="First page"
            disabled={isFirstPage || isEmpty}
            onClick={() => onPageChange(1)}
            className="hidden size-9 sm:inline-flex"
          >
            <ChevronsLeft className="size-4" />
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous page"
            disabled={isFirstPage || isEmpty}
            onClick={() =>
              onPageChange(currentPage - 1)
            }
            className="size-9"
          >
            <ChevronLeft className="size-4" />
          </Button>

          <span
            aria-live="polite"
            className="px-2 text-sm tabular-nums"
          >
            {currentPage} of {totalPages}
          </span>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next page"
            disabled={isLastPage || isEmpty}
            onClick={() =>
              onPageChange(currentPage + 1)
            }
            className="size-9"
          >
            <ChevronRight className="size-4" />
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Last page"
            disabled={isLastPage || isEmpty}
            onClick={() =>
              onPageChange(totalPages)
            }
            className="hidden size-9 sm:inline-flex"
          >
            <ChevronsRight className="size-4" />
          </Button>
        </nav>

      </div>
    </div>
  )
}
