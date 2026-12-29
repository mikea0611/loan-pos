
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

  const encodedCode =
    encodeURIComponent(borrower.borrowerCode)

  const profilePath =
    `/borrowers/${encodedCode}`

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
        <DropdownMenuItem asChild>
          <Link to={profilePath}>
            <Eye className="size-4" />
            View Profile
          </Link>
        </DropdownMenuItem>

        {!isArchived && (
          <>
            <DropdownMenuItem asChild>
              <Link
                to={`${profilePath}?action=edit`}
              >
                <Pencil className="size-4" />
                Edit Borrower
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem asChild>
              <Link
                to={`/loans?action=create&borrower=${encodedCode}`}
              >
                <FilePlus2 className="size-4" />
                Create Loan
              </Link>
            </DropdownMenuItem>
          </>
        )}

        <DropdownMenuSeparator />

        {isArchived ? (
          <DropdownMenuItem asChild>
            <Link
              to={`${profilePath}?action=restore`}
            >
              <ArchiveRestore className="size-4" />
              Restore Borrower
            </Link>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem asChild>
            <Link
              to={`${profilePath}?action=archive`}
            >
              <Archive className="size-4" />

              {archiveEligible
                ? 'Archive Borrower'
                : 'Archive Unavailable'}
            </Link>
          </DropdownMenuItem>
        )}

        {!isArchived && !archiveEligible && (
          <div className="px-2 py-1.5 text-xs text-muted-foreground">
            Resolve active loans and outstanding
            balances before archiving.
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
