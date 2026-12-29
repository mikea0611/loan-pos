
import {
  AlertTriangle,
  ReceiptText,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'

import {
  formatCurrency,
  formatDate,
} from '@/utils/formatters'

import {
  isPaymentBreakdownBalanced,
} from '../utils/borrower-history.utils'

import type {
  BorrowerPaymentHistoryRecord,
} from '../types/borrower.types'

interface BorrowerPaymentHistoryCardProps {
  payment: BorrowerPaymentHistoryRecord
}

export default function BorrowerPaymentHistoryCard({
  payment,
}: BorrowerPaymentHistoryCardProps) {
  const isVoided =
    payment.status === 'Voided'

  const isBalanced =
    isPaymentBreakdownBalanced(payment)

  const amounts = [
    {
      label: 'Regular Payment',
      value: payment.regularAmount,
    },
    {
      label: 'Advance Payment',
      value: payment.advanceAmount,
    },
    {
      label: 'Early Settlement Payment',
      value: payment.settlementAmount,
    },
    {
      label: 'Penalty',
      value: payment.penaltyAmount,
    },
  ]

  return (
    <article className="min-w-0 space-y-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="rounded-lg bg-primary/10 p-2">
            <ReceiptText
              className="size-5 text-primary"
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0">
            <h3 className="break-words font-semibold">
              {payment.paymentCode}
            </h3>

            <p className="text-xs text-muted-foreground">
              {formatDate(payment.paymentDate)}
              {' · '}
              {payment.loanCode}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          <Badge
            variant="outline"
            className={
              payment.paymentType === 'Partial'
                ? 'border-blue-200 bg-blue-50 text-blue-700'
                : 'border-green-200 bg-green-50 text-green-700'
            }
          >
            {payment.paymentType}
          </Badge>

          {isVoided && (
            <Badge
              variant="outline"
              className="border-red-200 bg-red-50 text-red-700"
            >
              Voided
            </Badge>
          )}
        </div>
      </div>

      <dl className="space-y-3 border-t pt-4">
        {amounts.map((amount) => (
          <div
            key={amount.label}
            className="flex flex-wrap justify-between gap-2"
          >
            <dt className="text-sm text-muted-foreground">
              {amount.label}
            </dt>

            <dd className="text-sm font-medium tabular-nums">
              {formatCurrency(amount.value)}
            </dd>
          </div>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <dt className="text-sm font-semibold">
            {isVoided
              ? 'Original Recorded Amount'
              : 'Total Received'}
          </dt>

          <dd className="text-lg font-semibold tabular-nums text-primary">
            {formatCurrency(
              payment.totalReceived,
            )}
          </dd>
        </div>
      </dl>

      <div className="space-y-1 text-xs text-muted-foreground">
        <p>
          Payment method:
          {' '}
          {payment.paymentMethod ||
            'Not specified'}
        </p>

        {payment.remarks && (
          <p className="whitespace-pre-wrap break-words">
            Remarks: {payment.remarks}
          </p>
        )}
      </div>

      {isVoided && (
        <div className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
          This transaction is retained for
          historical reference and is excluded
          from effective payment totals.
        </div>
      )}

      {!isBalanced && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          <AlertTriangle className="size-4 shrink-0" />

          Payment components do not match the
          recorded total. This transaction
          requires review.
        </div>
      )}
    </article>
  )
}
