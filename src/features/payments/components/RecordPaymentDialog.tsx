
import { useMemo, useState } from 'react'

import {
  useForm,
  useWatch,
} from 'react-hook-form'

import { zodResolver } from '@hookform/resolvers/zod'

import {
  Wallet,
  AlertTriangle,
  Calculator,
} from 'lucide-react'

import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import {
  paymentSchema,
} from '../schemas/payment.schema'

import type {
  PaymentFormSchemaValues,
} from '../schemas/payment.schema'

import {
  usePayments,
} from '../hooks/usePayments'

import {
  useBorrowers,
} from '../../borrowers/hooks/useBorrowers'

import {
  borrowerLoanHistoryMockData,
} from '../../borrowers/data/borrower-loans.mock'

import {
  allocatePayment,
} from '../utils/payment-allocation.utils'

import {
  formatCollectionCurrency,
} from '../../collections/utils/collection-dashboard.utils'

interface RecordPaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function getToday(): string {
  const parts = new Intl.DateTimeFormat(
    'en-CA',
    {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    },
  ).formatToParts(new Date())

  const year = parts.find(
    (part) => part.type === 'year',
  )?.value

  const month = parts.find(
    (part) => part.type === 'month',
  )?.value

  const day = parts.find(
    (part) => part.type === 'day',
  )?.value

  return `${year}-${month}-${day}`
}

export default function RecordPaymentDialog({
  open,
  onOpenChange,
}: RecordPaymentDialogProps) {
  const { borrowers } = useBorrowers()

  const {
    schedules,
    advanceCredits,
    recordPayment,
  } = usePayments()

  const [acceptAdvance, setAcceptAdvance] =
    useState(false)

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PaymentFormSchemaValues>({
    resolver: zodResolver(paymentSchema),

    defaultValues: {
      borrowerCode: '',
      loanCode: '',
      paymentDate: getToday(),
      paymentMethod: 'Cash',
      cashReceived: 0,
      penaltyAmount: 0,
      acceptAdvance: false,
      remarks: '',
    },
  })

  const [
    borrowerCode,
    loanCode,
    cashReceived,
    penaltyAmount,
    paymentMethod,
  ] = useWatch({
    control,
    name: [
      'borrowerCode',
      'loanCode',
      'cashReceived',
      'penaltyAmount',
      'paymentMethod',
    ],
  })

  const borrower = borrowers.find(
    (record) =>
      record.borrowerCode === borrowerCode,
  )

  const availableLoans =
    borrowerLoanHistoryMockData.filter(
      (loan) =>
        loan.borrowerCode === borrowerCode &&
        (
          loan.status === 'Active' ||
          loan.status === 'Overdue'
        ),
    )

  const selectedLoan = availableLoans.find(
    (loan) => loan.loanCode === loanCode,
  )

  const existingAdvance =
    advanceCredits.find(
      (credit) =>
        credit.borrowerCode === borrowerCode &&
        credit.loanCode === loanCode,
    )?.balance ?? 0

  const preview = useMemo(() => {
    if (
      !borrowerCode ||
      !loanCode ||
      cashReceived <= 0 ||
      penaltyAmount < 0 ||
      penaltyAmount > cashReceived
    ) {
      return null
    }

    try {
      return allocatePayment(
        schedules,
        borrowerCode,
        loanCode,
        cashReceived,
        penaltyAmount,
        true,
      )
    } catch {
      return null
    }
  }, [
    schedules,
    borrowerCode,
    loanCode,
    cashReceived,
    penaltyAmount,
  ])

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      reset()
      setAcceptAdvance(false)
    }

    onOpenChange(nextOpen)
  }

  function onSubmit(values: PaymentFormSchemaValues) {
    try {
      recordPayment(values)

      toast.success(
        'Payment recorded successfully.',
        {
          description:
            `Payment for ${borrower?.fullName ?? values.borrowerCode} has been recorded.`,
        },
      )

      reset()
      setAcceptAdvance(false)
      onOpenChange(false)
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to record payment.',
      )
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleClose}
    >
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wallet className="size-5 text-primary" />
            Record Loan Payment
          </DialogTitle>

          <DialogDescription>
            Record a payment and allocate it to the
            oldest outstanding installments first.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-5"
          noValidate
        >
          <div className="space-y-2">
            <Label>Borrower *</Label>

            <Select
              value={borrowerCode}
              onValueChange={(value) => {
                setValue('borrowerCode', value)
                setValue('loanCode', '')
                setAcceptAdvance(false)
                setValue('acceptAdvance', false)
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select borrower" />
              </SelectTrigger>

              <SelectContent>
                {borrowers
                  .filter(
                    (record) =>
                      record.status === 'Active',
                  )
                  .map((record) => (
                    <SelectItem
                      key={record.borrowerCode}
                      value={record.borrowerCode}
                    >
                      {record.fullName}
                      {' — '}
                      {record.borrowerCode}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>

            {errors.borrowerCode && (
              <p className="text-xs text-destructive">
                {errors.borrowerCode.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Loan Account *</Label>

            <Select
              value={loanCode}
              disabled={!borrowerCode}
              onValueChange={(value) =>
                setValue('loanCode', value)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select loan account" />
              </SelectTrigger>

              <SelectContent>
                {availableLoans.map((loan) => (
                  <SelectItem
                    key={loan.loanCode}
                    value={loan.loanCode}
                  >
                    {loan.loanCode}
                    {' — '}
                    {formatCollectionCurrency(
                      loan.outstandingReceivables,
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedLoan && (
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-4">
              <div>
                <p className="text-xs text-muted-foreground">
                  Agreed Payable
                </p>

                <p className="font-semibold tabular-nums">
                  {formatCollectionCurrency(
                    selectedLoan.agreedPayable,
                  )}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">
                  Outstanding Balance
                </p>

                <p className="font-semibold tabular-nums text-primary">
                  {formatCollectionCurrency(
                    selectedLoan.outstandingReceivables,
                  )}
                </p>
              </div>

              <div className="col-span-2">
                <p className="text-xs text-muted-foreground">
                  Existing Advance Credit
                </p>

                <p className="font-medium tabular-nums">
                  {formatCollectionCurrency(existingAdvance)}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="payment-date">
              Payment Date *
            </Label>

            <Input
              id="payment-date"
              type="date"
              max={getToday()}
              {...register('paymentDate')}
              aria-invalid={!!errors.paymentDate}
            />

            {errors.paymentDate && (
              <p className="text-xs text-destructive">
                {errors.paymentDate.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Payment Method *</Label>

            <Select
              value={paymentMethod}
              onValueChange={(value) =>
                setValue(
                  'paymentMethod',
                  value as PaymentFormSchemaValues['paymentMethod'],
                )
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="Cash">Cash</SelectItem>
                <SelectItem value="GCash">GCash</SelectItem>
                <SelectItem value="Bank Transfer">
                  Bank Transfer
                </SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="cash-received">
              Total Cash Received (PHP) *
            </Label>

            <Input
              id="cash-received"
              type="number"
              min="0.01"
              step="0.01"
              {...register('cashReceived', {
                valueAsNumber: true,
              })}
              aria-invalid={!!errors.cashReceived}
              placeholder="Enter payment amount"
            />

            {errors.cashReceived && (
              <p className="text-xs text-destructive">
                {errors.cashReceived.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="penalty-amount">
              Penalty Payment (PHP)
            </Label>

            <Input
              id="penalty-amount"
              type="number"
              min="0"
              step="0.01"
              {...register('penaltyAmount', {
                valueAsNumber: true,
              })}
            />

            {errors.penaltyAmount && (
              <p className="text-xs text-destructive">
                {errors.penaltyAmount.message}
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              Penalties are recorded separately and
              are not allocated to loan installments.
            </p>
          </div>

          {preview && (
            <div className="space-y-3 rounded-lg border p-4">
              <h3 className="flex items-center gap-2 font-semibold">
                <Calculator className="size-4 text-primary" />
                Payment Allocation Preview
              </h3>

              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  Installment allocation
                </span>

                <strong>
                  {formatCollectionCurrency(
                    preview.regularAmount,
                  )}
                </strong>
              </div>

              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  New advance credit
                </span>

                <strong>
                  {formatCollectionCurrency(
                    preview.advanceAmount,
                  )}
                </strong>
              </div>

              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  Separate penalty
                </span>

                <strong>
                  {formatCollectionCurrency(
                    preview.penaltyAmount,
                  )}
                </strong>
              </div>

              <div className="flex justify-between border-t pt-3 font-semibold">
                <span>Total Received</span>

                <span>
                  {formatCollectionCurrency(
                    preview.cashReceived,
                  )}
                </span>
              </div>

              {preview.advanceAmount > 0 && (
                <div className="space-y-3 rounded-md bg-amber-50 p-3">
                  <div className="flex items-start gap-2 text-amber-800">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />

                    <p className="text-xs">
                      This payment includes an advance
                      credit of{' '}
                      {formatCollectionCurrency(
                        preview.advanceAmount,
                      )}
                      .
                    </p>
                  </div>

                  <div className="flex items-start gap-2">
                    <Checkbox
                      id="accept-advance"
                      checked={acceptAdvance}
                      onCheckedChange={(checked) => {
                        const accepted = checked === true

                        setAcceptAdvance(accepted)

                        setValue(
                          'acceptAdvance',
                          accepted,
                        )
                      }}
                    />

                    <Label
                      htmlFor="accept-advance"
                      className="text-xs leading-relaxed"
                    >
                      I confirm that the borrower accepts
                      the excess as advance credit.
                    </Label>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="payment-remarks">
              Remarks
            </Label>

            <Textarea
              id="payment-remarks"
              rows={3}
              {...register('remarks')}
              placeholder="Optional payment notes..."
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              disabled={
                isSubmitting ||
                !borrowerCode ||
                !loanCode ||
                !preview ||
                (
                  preview.advanceAmount > 0 &&
                  !acceptAdvance
                )
              }
            >
              <Wallet className="size-4" />
              Confirm Payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
