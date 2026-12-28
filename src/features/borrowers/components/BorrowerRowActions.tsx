import { Link } from 'react-router-dom'
import {
  MoreHorizontal,
  Eye,
  Pencil,
  FilePlus2,
  Archive,
  ArchiveRestore,
} from 'lucide-react'

import { Button } from '@/components/ui/button'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import type {
  BorrowerDirectoryRecord,
} from '../types/borrower.types'

import {
  canArchiveBorrower,
} from '../utils/borrower.utils'

interface BorrowerRowActionsProps {
  borrower: BorrowerDirectoryRecord
}

export default function BorrowerRowActions({
  borrower,
}: BorrowerRowActionsProps) {
  const isArchived =
    borrower.status === 'Archived'

  const archiveEligible =
    canArchiveBorrower(borrower)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 shrink-0"
          aria-label={`Actions for ${borrower.fullName}`}
        >
          <MoreHorizontal
            className="size-5"
            aria-hidden="true"
          />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-56"
      >
        <DropdownMenuItem disabled>
          <Eye className="size-4" />
          View Profile
        </DropdownMenuItem>

        {!isArchived && (
          <>
            <DropdownMenuItem disabled>
              <Pencil className="size-4" />
              Edit Borrower
            </DropdownMenuItem>

            <DropdownMenuItem disabled>
              <FilePlus2 className="size-4" />
              Create Loan
            </DropdownMenuItem>
          </>
        )}

        <DropdownMenuSeparator />

        {isArchived ? (
          <DropdownMenuItem disabled>
            <ArchiveRestore className="size-4" />
            Restore Borrower
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem disabled>
            <Archive className="size-4" />

            {archiveEligible
              ? 'Archive Borrower'
              : 'Archive Unavailable'}
          </DropdownMenuItem>
        )}

        <div className="px-2 py-1.5 text-xs text-muted-foreground">
          Actions will be enabled in later
          development steps.
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
