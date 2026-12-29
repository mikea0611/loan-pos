
import {
  Plus,
  Wallet,
  Pencil,
  FileText,
  Archive,
  ArchiveRestore,
} from 'lucide-react'

import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

import BorrowerStatusBadge
  from './BorrowerStatusBadge'

import {
  getBorrowerLoanStatus,
  canArchiveBorrower,
} from '../utils/borrower.utils'

import {
  formatDate,
} from '@/utils/formatters'

import type {
  BorrowerProfile,
} from '../types/borrower.types'

interface BorrowerProfileHeaderProps {
  borrower: BorrowerProfile
  onStatementClick: () => void
}

export default function BorrowerProfileHeader({
  borrower,
  onStatementClick,
}: BorrowerProfileHeaderProps) {
  const isArchived =
    borrower.status === 'Archived'

  const hasActiveLoans =
    borrower.financialSummary.activeLoanAccounts > 0

  const archiveEligible =
    canArchiveBorrower(borrower)

  const encodedCode =
    encodeURIComponent(borrower.borrowerCode)

  const profilePath =
    `/borrowers/${encodedCode}`

  return (
    <Card>
      <CardContent className="space-y-5 pt-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">
              {borrower.fullName}
            </h1>

            <p className="text-sm text-muted-foreground">
              {borrower.borrowerCode}
              {' · Registered '}
              {formatDate(borrower.createdAt)}
            </p>

            <BorrowerStatusBadge
              status={getBorrowerLoanStatus(
                borrower,
              )}
            />
          </div>

          {!isArchived && (
            <Button
              asChild
              variant="outline"
              className="min-h-11"
            >
              <Link
                to={`${profilePath}?action=edit`}
              >
                <Pencil className="size-4" />
                Edit Profile
              </Link>
            </Button>
          )}
        </div>

        {isArchived && (
          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-center gap-2 text-amber-800">
              <Archive className="size-4" />

              <p className="text-sm font-semibold">
                Archived Borrower
              </p>
            </div>

            <p className="text-sm text-amber-800">
              Archived on:
              {' '}
              {borrower.archivedAt
                ? formatDate(borrower.archivedAt)
                : 'Not available'}
            </p>

            <p className="whitespace-pre-wrap break-words text-sm text-amber-800">
              Reason:
              {' '}
              {borrower.archiveReason ||
                'Not specified'}
            </p>

            <p className="text-xs text-amber-700">
              Restore this borrower before
              editing information or creating
              new loan accounts.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 border-t pt-4 sm:flex sm:flex-wrap">
          {!isArchived && (
            <Button
              asChild
              className="min-h-11"
            >
              <Link
                to={`/loans?action=create&borrower=${encodedCode}`}
              >
                <Plus className="size-4" />
                Create Loan
              </Link>
            </Button>
          )}

          {!isArchived && hasActiveLoans && (
            <Button
              asChild
              variant="outline"
              className="min-h-11"
            >
              <Link
                to={`/payments?action=record&borrower=${encodedCode}`}
              >
                <Wallet className="size-4" />
                Record Payment
              </Link>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onStatementClick}
          >
            <FileText className="size-4" />
            Statement
          </Button>

          {isArchived ? (
            <Button
              asChild
              className="min-h-11"
            >
              <Link
                to={`${profilePath}?action=restore`}
              >
                <ArchiveRestore className="size-4" />
                Restore Borrower
              </Link>
            </Button>
          ) : (
            <Button
              asChild
              variant="outline"
              className="min-h-11"
            >
              <Link
                to={`${profilePath}?action=archive`}
              >
                <Archive className="size-4" />

                {archiveEligible
                  ? 'Archive Borrower'
                  : 'Archive Unavailable'}
              </Link>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
