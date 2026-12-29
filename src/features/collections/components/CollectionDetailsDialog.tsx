
import {
  UserRound,
  FileText,
  Wallet,
  CalendarDays,
  ReceiptText,
  AlertTriangle,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

import type {
  CollectionScheduleRecord,
} from '../types/collection.types'

import type {
  BorrowerLoanHistoryRecord,
} from '../../borrowers/types/borrower.types'

import type {
  PaymentTransaction,
} from '../../payments/types/payment.types'

import {
  formatCurrency,
  formatDate,
} from '@/utils/formatters'

import {
  formatCollectionDate,
  getCollectionStatus,
} from '../utils/collection-dashboard.utils'

interface CollectionDetailsDialogProps {
  record: CollectionScheduleRecord | null
  loan: BorrowerLoanHistoryRecord | null
  payments: PaymentTransaction[]
  today: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function CollectionDetailsDialog({
  record,
  loan,
  payments,
  today,
  open,
  onOpenChange,
}: CollectionDetailsDialogProps) {
  if (!record) {
    return null
  }

  const status = getCollectionStatus(record, today)

  const loanPayments = payments
    .filter(
      (payment) =>
        payment.borrowerCode === record.borrowerCode &&
        payment.loanCode === record.loanCode,
    )
    .sort(
      (a, b) =>
        b.paymentDate.localeCompare(a.paymentDate),
    )

  const recordedPayments = loanPayments.filter(
    (payment) => payment.status === 'Recorded',
  )

  const totalRecordedCash = recordedPayments.reduce(
    (total, payment) =>
      total + payment.cashReceived,
    0,
  )

  const totalAdvanceApplied = recordedPayments.reduce(
    (total, payment) =>
      total + payment.advanceAmount,
    0,
  )

  const daysOverdue =
    status === 'Delayed'
      ? Math.max(
          0,
          Math.round(
            (
              new Date(`${today}T00:00:00Z`).getTime() -
              new Date(`${record.dueDate}T00:00:00Z`).getTime()
            ) / 86400000,
          ),
        )
      : 0

  function getStatusVariant() {
    if (status === 'Delayed') {
      return 'destructive' as const
    }

    if (status === 'Due Today') {
      return 'default' as const
    }

    if (
      status === 'Paid' ||
      status === 'Settled Early'
    ) {
      return 'secondary' as const
    }

    return 'outline' as const
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[720px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="size-5 text-primary" />
            Collection Details
          </DialogTitle>

          <DialogDescription>
            Review the installment, borrower,
            associated loan and recorded transactions.
          </DialogDescription>
        </DialogHeader>

        {/* Installment Header */}

        <div className="rounded-lg border bg-muted/30 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-muted-foreground">
                Installment Reference
              </p>

              <p className="text-lg font-semibold">
                {record.installmentCode}
              </p>

              <p className="text-xs text-muted-foreground">
                {record.loanCode}
              </p>
            </div>

            <Badge variant={getStatusVariant()}>
              {status}
            </Badge>
          </div>

          {status === 'Delayed' && (
            <div className="mt-3 flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              <AlertTriangle className="size-4 shrink-0" />

              Overdue by {daysOverdue} day
              {daysOverdue === 1 ? '' : 's'}.
            </div>
          )}
        </div>

        {/* Borrower Information */}

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <UserRound className="size-4 text-primary" />
            Borrower Information
          </h3>

          <div className="grid grid-cols-1 gap-4 rounded-lg border p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">
                Borrower Name
              </p>

              <p className="text-sm font-medium">
                {record.borrowerName}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Borrower Reference
              </p>

              <p className="text-sm font-medium">
                {record.borrowerCode}
              </p>
            </div>

            <div className="sm:col-span-2">
              <p className="text-xs text-muted-foreground">
                Contact Number
              </p>

              <p className="text-sm font-medium">
                {record.contactNumber || 'Not provided'}
              </p>
            </div>
          </div>
        </section>

        {/* Installment Information */}

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <CalendarDays className="size-4 text-primary" />
            Installment Information
          </h3>

          <div className="grid grid-cols-2 gap-3 rounded-lg border p-4">
            <div>
              <p className="text-xs text-muted-foreground">
                Installment Number
              </p>

              <p className="text-sm font-medium">
                {record.installmentNumber} / {record.totalInstallments}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Due Date
              </p>

              <p className="text-sm font-medium">
                {formatCollectionDate(record.dueDate)}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Scheduled Amount
              </p>

              <p className="text-sm font-medium tabular-nums">
                {formatCurrency(record.scheduledAmount)}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Credited Amount
              </p>

              <p className="text-sm font-medium tabular-nums text-emerald-600">
                {formatCurrency(record.creditedAmount)}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Advance Applied
              </p>

              <p className="text-sm font-medium tabular-nums">
                {formatCurrency(record.advanceApplied)}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Remaining Balance
              </p>

              <p className="text-sm font-bold tabular-nums text-primary">
                {formatCurrency(record.remainingAmount)}
              </p>
            </div>
          </div>
        </section>

        {/* Loan Information */}

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <Wallet className="size-4 text-primary" />
            Associated Loan Account
          </h3>

          {loan ? (
            <Card>
              <CardContent className="grid grid-cols-2 gap-4 p-4">
                {[
                  ['Loan Reference', loan.loanCode],
                  ['Loan Status', loan.status],
                  ['Principal', formatCurrency(loan.principal)],
                  ['Interest', formatCurrency(loan.agreedInterest)],
                  ['Agreed Payable', formatCurrency(loan.agreedPayable)],
                  ['Outstanding', formatCurrency(loan.outstandingReceivables)],
                  ['Release Date', formatDate(loan.releaseDate)],
                  ['Maturity Date', formatDate(loan.maturityDate)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-xs text-muted-foreground">
                      {label}
                    </p>

                    <p className="text-sm font-medium">
                      {value}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : (
            <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
              No matching loan history record found.
            </div>
          )}
        </section>

        {/* Payment History */}

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <ReceiptText className="size-4 text-primary" />
            Loan Payment History
          </h3>

          <div className="rounded-lg border p-4">
            <div className="mb-4 grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">
                  Recorded Transactions
                </p>

                <p className="text-lg font-semibold">
                  {recordedPayments.length}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">
                  Cash Received
                </p>

                <p className="text-lg font-semibold tabular-nums">
                  {formatCurrency(totalRecordedCash)}
                </p>
              </div>

              <div className="col-span-2">
                <p className="text-xs text-muted-foreground">
                  Advance Credits Recorded
                </p>

                <p className="text-sm font-medium tabular-nums">
                  {formatCurrency(totalAdvanceApplied)}
                </p>
              </div>
            </div>

            {loanPayments.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                No payment transactions recorded.
              </p>
            ) : (
              <div className="space-y-3">
                {loanPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="space-y-2 rounded-md border p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">
                          {payment.paymentCode}
                        </p>

                        <p className="text-xs text-muted-foreground">
                          {formatDate(payment.paymentDate)}
                        </p>
                      </div>

                      <Badge
                        variant={
                          payment.status === 'Recorded'
                            ? 'secondary'
                            : 'destructive'
                        }
                      >
                        {payment.status}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <p className="text-muted-foreground">
                          Payment Method
                        </p>

                        <p className="font-medium">
                          {payment.paymentMethod}
                        </p>
                      </div>

                      <div>
                        <p className="text-muted-foreground">
                          Payment Type
                        </p>

                        <p className="font-medium">
                          {payment.paymentType}
                        </p>
                      </div>

                      <div>
                        <p className="text-muted-foreground">
                          Installment Allocation
                        </p>

                        <p className="font-medium tabular-nums">
                          {formatCurrency(payment.regularAmount)}
                        </p>
                      </div>

                      <div>
                        <p className="text-muted-foreground">
                          Advance
                        </p>

                        <p className="font-medium tabular-nums">
                          {formatCurrency(payment.advanceAmount)}
                        </p>
                      </div>

                      <div>
                        <p className="text-muted-foreground">
                          Settlement
                        </p>

                        <p className="font-medium tabular-nums">
                          {formatCurrency(payment.settlementAmount)}
                        </p>
                      </div>

                      <div>
                        <p className="text-muted-foreground">
                          Penalty
                        </p>

                        <p className="font-medium tabular-nums">
                          {formatCurrency(payment.penaltyAmount)}
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-between border-t pt-2">
                      <p className="text-xs font-medium">
                        Total Cash Received
                      </p>

                      <p className="text-sm font-bold tabular-nums">
                        {formatCurrency(payment.cashReceived)}
                      </p>
                    </div>

                    {payment.remarks && (
                      <p className="text-xs text-muted-foreground">
                        Remarks: {payment.remarks}
                      </p>
                    )}

                    {payment.allocations.length > 0 && (
                      <div className="border-t pt-2">
                        <p className="mb-1 text-xs font-medium">
                          Installment Allocations
                        </p>

                        {payment.allocations.map((allocation) => (
                          <div
                            key={allocation.id}
                            className="flex justify-between text-xs"
                          >
                            <span>
                              {allocation.installmentCode}
                            </span>

                            <span className="tabular-nums">
                              {formatCurrency(allocation.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Historical transactions without allocation
            records are displayed at the loan-account
            level, not attributed to a specific installment.
          </p>
        </section>

        {/* Payment Action */}

        <div className="rounded-lg border border-dashed p-4">
          <p className="text-sm font-medium">
            Payment recording
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            Use the Payments module to record new transactions.
          </p>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
