
import {
  FileText,
  ArrowUpRight,
} from 'lucide-react'

import { Link } from 'react-router-dom'

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

import EmptyState from '@/components/shared/EmptyState'

import {
  formatCurrency,
  formatDate,
  formatPercentage,
} from '@/utils/formatters'

import {
  calculateInstallmentProgress,
} from '../utils/borrower-profile.utils'

import type {
  BorrowerActiveLoan,
} from '../types/borrower.types'

interface BorrowerActiveLoansProps {
  loans: BorrowerActiveLoan[]
  borrowerCode: string
  isArchived: boolean
}

export default function BorrowerActiveLoans({
  loans,
  borrowerCode,
  isArchived,
}: BorrowerActiveLoansProps) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText
            className="size-5 text-primary"
            aria-hidden="true"
          />

          Active Loan Accounts
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {loans.length === 0 ? (
          <div className="space-y-4">
            <EmptyState
              icon={FileText}
              title="No active loan accounts"
              description="This borrower currently has no active loans."
            />

            {!isArchived && (
              <div className="flex justify-center">
                <Button
                  asChild
                  variant="outline"
                >
                  <Link
                    to={`/loans?action=create&borrower=${encodeURIComponent(borrowerCode)}`}
                  >
                    Create Loan
                  </Link>
                </Button>
              </div>
            )}
          </div>
        ) : (
          loans.map((loan) => {
            const progress =
              calculateInstallmentProgress(
                loan.paidInstallments,
                loan.totalInstallments,
              )

            const amounts = [
              {
                label: 'Principal Released',
                value: loan.principal,
              },
              {
                label: 'Agreed Payable',
                value: loan.agreedPayable,
              },
              {
                label: 'Outstanding Balance',
                value: loan.outstandingReceivables,
              },
            ]

            return (
              <div
                key={loan.loanCode}
                className="space-y-4 rounded-lg border p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {loan.loanCode}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      Released {formatDate(loan.releaseDate)}
                    </p>
                  </div>

                  <Badge
                    variant="outline"
                    className={
                      loan.status === 'Overdue'
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-green-200 bg-green-50 text-green-700'
                    }
                  >
                    {loan.status}
                  </Badge>
                </div>

                <dl className="space-y-3">
                  {amounts.map((amount) => (
                    <div
                      key={amount.label}
                      className="flex flex-wrap items-center justify-between gap-1"
                    >
                      <dt className="text-sm text-muted-foreground">
                        {amount.label}
                      </dt>

                      <dd className="text-sm font-semibold tabular-nums">
                        {formatCurrency(amount.value)}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="space-y-2 border-t pt-4">
                  <div className="flex flex-wrap justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">
                      Installment progress
                    </span>

                    <span className="font-medium">
                      {loan.paidInstallments}
                      {' / '}
                      {loan.totalInstallments}
                      {' paid'}
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-label={`${loan.loanCode} installment progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress}
                    className="h-2 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{
                        width: `${progress}%`,
                      }}
                    />
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {formatPercentage(progress)}
                    {' completed'}
                  </p>

                  <p className="text-xs text-muted-foreground">
                    Next unpaid installment:
                    {' '}
                    {loan.nextUnpaidDueDate
                      ? formatDate(loan.nextUnpaidDueDate)
                      : 'None'}
                  </p>
                </div>

                <Button
                  asChild
                  variant="outline"
                  className="w-full"
                >
                  <Link
                    to={`/loans?loan=${encodeURIComponent(loan.loanCode)}`}
                  >
                    View Loan
                    <ArrowUpRight className="size-4" />
                  </Link>
                </Button>
              </div>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}
