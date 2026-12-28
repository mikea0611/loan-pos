
import {
  Search,
  X,
  Download,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import type {
  BorrowerSort,
} from '../types/borrower.types'

interface BorrowersToolbarProps {
  searchTerm: string
  sort: BorrowerSort
  onSearchChange: (value: string) => void
  onSortChange: (value: BorrowerSort) => void
}

export default function BorrowersToolbar({
  searchTerm,
  sort,
  onSearchChange,
  onSortChange,
}: BorrowersToolbarProps) {
  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-center">

      {/* Search */}
      <div className="relative min-w-0 flex-1">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />

        <Input
          type="search"
          value={searchTerm}
          onChange={(event) =>
            onSearchChange(event.target.value)
          }
          placeholder="Search name, code or contact..."
          aria-label="Search borrowers"
          className="h-11 pl-9 pr-10 [&::-webkit-search-cancel-button]:appearance-none"
        />

        {searchTerm && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Clear borrower search"
            onClick={() => onSearchChange('')}
            className="absolute right-1 top-1/2 size-8 -translate-y-1/2"
          >
            <X className="size-4" />
          </Button>
        )}
      </div>

      {/* Sorting and Export */}
      <div className="flex flex-col gap-2 sm:flex-row">

        <Select
          value={sort}
          onValueChange={(value) =>
            onSortChange(value as BorrowerSort)
          }
        >
          <SelectTrigger
            aria-label="Sort borrowers"
            className="min-h-11 w-full sm:w-[190px]"
          >
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="newest">
              Newest registered
            </SelectItem>

            <SelectItem value="oldest">
              Oldest registered
            </SelectItem>

            <SelectItem value="name-asc">
              Name (A–Z)
            </SelectItem>

            <SelectItem value="name-desc">
              Name (Z–A)
            </SelectItem>

            <SelectItem value="balance-desc">
              Highest outstanding
            </SelectItem>
          </SelectContent>
        </Select>

        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full sm:w-auto"
          disabled
          title="Export will be available in Phase 6.2.9"
        >
          <Download className="size-4" />
          Export
        </Button>

      </div>
    </div>
  )
}
