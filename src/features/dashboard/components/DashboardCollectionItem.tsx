import type { DateFormat } from '@/features/settings/types/settings.types'

import { Wallet } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'

import PaymentStatusBadge from '@/components/shared/PaymentStatusBadge'

import {
  formatCurrency,
  formatDate,
} from '@/utils/formatters'

import {
  calculateDaysOverdue,
} from '@/utils/collection-schedule'

import type {
  DashboardCollection,
} from '../types/dashboard.types'

interface DashboardCollectionItemProps {
  dateFormat?: DateFormat
  collection: DashboardCollection
  asOfDate: string
  showOverdueDays?: boolean
}

export default function DashboardCollectionItem({
  collection,
  asOfDate,
  dateFormat,
  showOverdueDays = false,
}: DashboardCollectionItemProps) {
  const navigate = useNavigate()

  const daysOverdue = calculateDaysOverdue(
    collection.dueDate,
    asOfDate,
  )

  const canRecordPayment =
    collection.remainingAmount > 0 &&
    collection.status !== 'Paid' &&
    collection.status !== 'Cancelled' &&
    collection.status !== 'Closed by Settlement'

  function handleRecordPayment() {
    const params = new URLSearchParams({
      action: 'record',
      loan: collection.loanCode,
      installment: collection.id,
    })

    navigate(`/payments?${params.toString()}`)
  }

  return (
    <div className="space-y-4 rounded-lg border p-4">

      {/* Borrower and Loan Information */}
      <div className="flex flex-wrap items-start justify-between gap-3">

        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="break-words text-sm font-semibold">
            {collection.borrowerName}
          </p>

          <p className="text-xs text-muted-foreground">
            {collection.loanCode}
            {' · '}
            {formatDate(collection.dueDate, dateFormat)}
          </p>
        </div>

        <PaymentStatusBadge
          status={collection.status}
        />

      </div>

      {/* Payment Amounts */}
      <div className="grid grid-cols-1 gap-3 rounded-md bg-muted/40 p-3 min-[420px]:grid-cols-3">

        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            Scheduled
          </p>

          <p className="break-words text-sm font-medium tabular-nums">
            {formatCurrency(
              collection.scheduledAmount,
            )}
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            Credited
          </p>

          <p className="break-words text-sm font-medium text-primary tabular-nums">
            {formatCurrency(
              collection.creditedAmount,
            )}
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            Remaining
          </p>

          <p className="break-words text-sm font-semibold tabular-nums">
            {formatCurrency(
              collection.remainingAmount,
            )}
          </p>
        </div>

      </div>

      {/* Overdue Information and Action */}
      {(showOverdueDays || canRecordPayment) && (
        <div className="flex flex-wrap items-center justify-between gap-3">

          {showOverdueDays && daysOverdue > 0 && (
            <p className="text-xs font-medium text-destructive">
              {daysOverdue}
              {daysOverdue === 1 ? ' day' : ' days'}
              {' overdue'}
            </p>
          )}

          {canRecordPayment && (
            <Button
              type="button"
              size="sm"
              className="ml-auto"
              onClick={handleRecordPayment}
            >
              <Wallet
                className="size-4"
                aria-hidden="true"
              />

              Record Payment
            </Button>
          )}

        </div>
      )}

    </div>
  )
}
