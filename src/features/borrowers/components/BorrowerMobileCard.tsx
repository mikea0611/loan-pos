
import {
  CalendarDays,
  Phone,
  ArrowUpRight,
} from 'lucide-react'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

import { Button } from '@/components/ui/button'

import {
  Separator,
} from '@/components/ui/separator'

import {
  formatCurrency,
  formatDate,
  formatNumber,
} from '@/utils/formatters'

import BorrowerStatusBadge from './BorrowerStatusBadge'
import BorrowerRowActions from './BorrowerRowActions'

import {
  getBorrowerLoanStatus,
} from '../utils/borrower.utils'

import type {
  BorrowerDirectoryRecord,
} from '../types/borrower.types'

interface BorrowerMobileCardProps {
  borrower: BorrowerDirectoryRecord
}

export default function BorrowerMobileCard({
  borrower,
}: BorrowerMobileCardProps) {
  const financial = borrower.financialSummary

  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardContent className="space-y-4 p-4">

        {/* Borrower Name and Actions */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="break-words text-base font-semibold">
              {borrower.fullName}
            </h3>

            <p className="text-xs text-muted-foreground">
              {borrower.borrowerCode}
            </p>
          </div>

          <BorrowerRowActions
            borrower={borrower}
          />
        </div>

        {/* Borrower Status */}
        <BorrowerStatusBadge
          status={getBorrowerLoanStatus(
            borrower,
          )}
        />

        <Separator />

        {/* Financial Summary */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">
              Active Loans
            </span>

            <span className="font-medium tabular-nums">
              {formatNumber(
                financial.activeLoanAccounts,
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">
              Outstanding Balance
            </span>

            <span className="break-words font-semibold tabular-nums">
              {formatCurrency(
                financial.outstandingReceivables,
              )}
            </span>
          </div>
        </div>

        <Separator />

        {/* Contact Information */}
        <div className="space-y-2 text-xs text-muted-foreground">
          <div className="flex items-start gap-2">
            <Phone
              className="size-4 shrink-0"
              aria-hidden="true"
            />

            <span className="break-all">
              {borrower.contactNumber ??
                'Contact number not provided'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <CalendarDays
              className="size-4 shrink-0"
              aria-hidden="true"
            />

            <span>
              Registered{' '}
              {formatDate(borrower.createdAt)}
            </span>
          </div>
        </div>

        {/* Profile Action */}
        <Button
          type="button"
          variant="outline"
          className="min-h-10 w-full"
          disabled
        >
          View Profile

          <ArrowUpRight
            className="size-4"
            aria-hidden="true"
          />
        </Button>

      </CardContent>
    </Card>
  )
}
