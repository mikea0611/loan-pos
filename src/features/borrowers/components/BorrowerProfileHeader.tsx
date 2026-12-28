
import {
  Plus,
  Wallet,
  Pencil,
  Download,
} from 'lucide-react'

import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

import { formatDate } from '@/utils/formatters'

import type {
  BorrowerProfile,
} from '../types/borrower.types'

interface BorrowerProfileHeaderProps {
  borrower: BorrowerProfile
}

export default function BorrowerProfileHeader({
  borrower,
}: BorrowerProfileHeaderProps) {
  const isArchived =
    borrower.status === 'Archived'

  const hasActiveLoans =
    borrower.financialSummary.activeLoanAccounts > 0

  const encodedCode =
    encodeURIComponent(borrower.borrowerCode)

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

            <Badge
              variant="outline"
              className={
                isArchived
                  ? 'border-slate-200 bg-slate-100 text-slate-700'
                  : hasActiveLoans
                    ? 'border-green-200 bg-green-50 text-green-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
              }
            >
              {isArchived
                ? 'Archived'
                : hasActiveLoans
                  ? 'With Active Loans'
                  : 'No Active Loans'}
            </Badge>
          </div>

          <Button
            variant="outline"
            disabled
            className="min-h-11"
          >
            <Pencil className="size-4" />
            Edit Profile
          </Button>
        </div>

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
            variant="outline"
            disabled
            className="min-h-11"
          >
            <Download className="size-4" />
            Statement
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
