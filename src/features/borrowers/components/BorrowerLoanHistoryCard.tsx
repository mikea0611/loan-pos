
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'

import {
  formatCurrency,
  formatDate,
  formatPercentage,
} from '@/utils/formatters'

import BorrowerLoanHistoryStatusBadge
  from './BorrowerLoanHistoryStatusBadge'

import {
  calculateInstallmentProgress,
} from '../utils/borrower-profile.utils'

import type {
  BorrowerLoanHistoryRecord,
} from '../types/borrower.types'

interface BorrowerLoanHistoryCardProps {
  loan: BorrowerLoanHistoryRecord
}

export default function BorrowerLoanHistoryCard({
  loan,
}: BorrowerLoanHistoryCardProps) {
  const progress =
    calculateInstallmentProgress(
      loan.paidInstallments,
      loan.totalInstallments,
    )

  const information = [
    {
      label: 'Loan Term',
      value: loan.termLabel,
    },
    {
      label: 'Monthly Interest Rate',
      value:
        loan.monthlyInterestRate === null
          ? 'Custom interest'
          : formatPercentage(
              loan.monthlyInterestRate,
            ),
    },
    {
      label: 'Principal Released',
      value: formatCurrency(loan.principal),
    },
    {
      label: 'Agreed Interest',
      value: formatCurrency(
        loan.agreedInterest,
      ),
    },
    {
      label: 'Agreed Payable',
      value: formatCurrency(
        loan.agreedPayable,
      ),
    },
    {
      label: 'Total Loan Payments',
      value: formatCurrency(
        loan.totalLoanPayments,
      ),
    },
    {
      label: 'Outstanding Balance',
      value: formatCurrency(
        loan.outstandingReceivables,
      ),
    },
    {
      label: 'First Due Date',
      value: formatDate(loan.firstDueDate),
    },
    {
      label: 'Scheduled Maturity',
      value: formatDate(loan.maturityDate),
    },
  ]

  return (
    <article className="min-w-0 space-y-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">
            {loan.loanCode}
          </h3>

          <p className="text-xs text-muted-foreground">
            Released {formatDate(loan.releaseDate)}
          </p>
        </div>

        <BorrowerLoanHistoryStatusBadge
          status={loan.status}
        />
      </div>

      <dl className="grid grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-2">
        {information.map((item) => (
          <div
            key={item.label}
            className="min-w-0 space-y-1"
          >
            <dt className="text-xs text-muted-foreground">
              {item.label}
            </dt>

            <dd className="break-words text-sm font-medium tabular-nums">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>

      {loan.status !== 'Cancelled' && (
        <div className="space-y-2 border-t pt-4">
          <div className="flex flex-wrap justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              Fully paid installments
            </span>

            <span className="font-medium">
              {loan.paidInstallments}
              {' / '}
              {loan.totalInstallments}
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
            {' of installments fully paid'}
          </p>

          {loan.status === 'Settled Early' && (
            <p className="text-xs text-muted-foreground">
              Remaining installments may have
              been closed through settlement.
            </p>
          )}
        </div>
      )}

      {loan.closedAt && (
        <p className="text-xs text-muted-foreground">
          Closed on {formatDate(loan.closedAt)}
        </p>
      )}

      <Button
        asChild
        variant="outline"
        className="w-full"
      >
        <Link
          to={`/loans?loan=${encodeURIComponent(loan.loanCode)}`}
        >
          View Loan Details

          <ArrowUpRight className="size-4" />
        </Link>
      </Button>
    </article>
  )
}
