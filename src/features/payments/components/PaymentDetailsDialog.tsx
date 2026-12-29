
import {
  ReceiptText,
  Download,
  UserRound,
  Wallet,
  CalendarDays,
  FileText,
} from 'lucide-react'

import { toast } from 'sonner'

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

import type {
  PaymentTransaction,
} from '../types/payment.types'

import {
  downloadPaymentReceipt,
} from '../utils/payment-receipt.utils'

interface PaymentDetailsDialogProps {
  payment: PaymentTransaction | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function currency(value: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
  }).format(value)
}

export default function PaymentDetailsDialog({
  payment,
  open,
  onOpenChange,
}: PaymentDetailsDialogProps) {
  if (!payment) {
    return null
  }

  const isRecorded = payment.status === 'Recorded'

  function handleDownload() {
    try {
      downloadPaymentReceipt(payment!)

      toast.success(
        'Payment receipt downloaded successfully.',
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to generate payment receipt.',
      )
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[650px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ReceiptText className="size-5 text-primary" />
            Payment Details
          </DialogTitle>

          <DialogDescription>
            Review transaction information and payment allocations.
          </DialogDescription>
        </DialogHeader>

        {/* Transaction Header */}

        <div className="rounded-lg border bg-muted/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-muted-foreground">
                Payment Reference
              </p>

              <p className="text-lg font-bold">
                {payment.paymentCode}
              </p>
            </div>

            <Badge
              variant={
                isRecorded
                  ? 'secondary'
                  : 'destructive'
              }
            >
              {payment.status}
            </Badge>
          </div>

          <p className="mt-3 text-2xl font-bold tabular-nums text-primary">
            {currency(payment.cashReceived)}
          </p>

          <p className="text-xs text-muted-foreground">
            Total Cash Received
          </p>
        </div>

        {/* Borrower */}

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <UserRound className="size-4 text-primary" />
            Borrower Information
          </h3>

          <div className="grid grid-cols-2 gap-4 rounded-lg border p-4">
            <div>
              <p className="text-xs text-muted-foreground">
                Borrower Name
              </p>

              <p className="text-sm font-medium">
                {payment.borrowerName}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Borrower Reference
              </p>

              <p className="text-sm font-medium">
                {payment.borrowerCode}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Loan Reference
              </p>

              <p className="text-sm font-medium">
                {payment.loanCode}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Payment Date
              </p>

              <p className="text-sm font-medium">
                {payment.paymentDate}
              </p>
            </div>
          </div>
        </section>

        {/* Payment Breakdown */}

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <Wallet className="size-4 text-primary" />
            Payment Breakdown
          </h3>

          <div className="space-y-3 rounded-lg border p-4">
            {[
              {
                label: 'Installment Allocation',
                value: payment.regularAmount,
              },
              {
                label: 'Advance Credit',
                value: payment.advanceAmount,
              },
              {
                label: 'Settlement',
                value: payment.settlementAmount,
              },
              {
                label: 'Separate Penalty',
                value: payment.penaltyAmount,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex justify-between gap-3 text-sm"
              >
                <span className="text-muted-foreground">
                  {item.label}
                </span>

                <span className="font-medium tabular-nums">
                  {currency(item.value)}
                </span>
              </div>
            ))}

            <div className="flex justify-between border-t pt-3 font-bold">
              <span>Total Received</span>

              <span className="tabular-nums">
                {currency(payment.cashReceived)}
              </span>
            </div>
          </div>
        </section>

        {/* Installment Allocations */}

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <CalendarDays className="size-4 text-primary" />
            Installment Allocations
          </h3>

          <div className="rounded-lg border p-4">
            {payment.allocations.length === 0 ? (
              <p className="py-3 text-center text-sm text-muted-foreground">
                No installment-level allocation was recorded
                for this transaction.
              </p>
            ) : (
              <div className="space-y-3">
                {payment.allocations.map((allocation) => (
                  <div
                    key={allocation.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {allocation.installmentCode}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        Installment {allocation.installmentNumber}
                        {' · '}
                        {allocation.loanCode}
                      </p>
                    </div>

                    <p className="text-sm font-semibold tabular-nums">
                      {currency(allocation.amount)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Other Details */}

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <FileText className="size-4 text-primary" />
            Other Details
          </h3>

          <div className="grid grid-cols-2 gap-4 rounded-lg border p-4">
            <div>
              <p className="text-xs text-muted-foreground">
                Payment Method
              </p>

              <p className="text-sm font-medium">
                {payment.paymentMethod}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Payment Type
              </p>

              <p className="text-sm font-medium">
                {payment.paymentType}
              </p>
            </div>

            <div className="col-span-2">
              <p className="text-xs text-muted-foreground">
                Recorded At
              </p>

              <p className="text-sm font-medium">
                {new Date(payment.recordedAt).toLocaleString(
                  'en-PH',
                  { timeZone: 'Asia/Manila' },
                )}
              </p>
            </div>

            {payment.remarks && (
              <div className="col-span-2">
                <p className="text-xs text-muted-foreground">
                  Remarks
                </p>

                <p className="whitespace-pre-wrap text-sm">
                  {payment.remarks}
                </p>
              </div>
            )}
          </div>
        </section>

        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>

          <Button
            type="button"
            disabled={!isRecorded}
            onClick={handleDownload}
          >
            <Download className="size-4" />
            Download Receipt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
