
import { useState } from 'react'

import { toast } from 'sonner'

import { Coins } from 'lucide-react'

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
  AdvanceCredit,
} from '../types/payment.types'

import {
  usePayments,
} from '../hooks/usePayments'

import {
  formatCollectionCurrency,
} from '../../collections/utils/collection-dashboard.utils'

interface ApplyAdvanceDialogProps {
  credit: AdvanceCredit | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function ApplyAdvanceDialog({
  credit,
  open,
  onOpenChange,
}: ApplyAdvanceDialogProps) {
  const {
    applyExistingAdvance,
    schedules,
  } = usePayments()

  const [loading, setLoading] = useState(false)

  const eligibleSchedules = credit
    ? schedules.filter(
        (record) =>
          record.borrowerCode === credit.borrowerCode &&
          record.loanCode === credit.loanCode &&
          record.remainingAmount > 0,
      )
    : []

  function handleApply() {
    if (!credit) {
      return
    }

    setLoading(true)

    try {
      const applications = applyExistingAdvance(
        credit.borrowerCode,
        credit.loanCode,
      )

      const total = applications.reduce(
        (sum, application) =>
          sum + application.amount,
        0,
      )

      toast.success('Advance credit applied.', {
        description:
          `${formatCollectionCurrency(total)} applied across ${applications.length} installment(s).`,
      })

      onOpenChange(false)
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to apply advance credit.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Coins className="size-5 text-primary" />
            Apply Advance Credit
          </DialogTitle>

          <DialogDescription>
            Apply available advance credit to the
            oldest unpaid installments first.
          </DialogDescription>
        </DialogHeader>

        {credit && (
          <div className="space-y-4">
            <div className="rounded-lg bg-muted/50 p-4">
              <p className="text-xs text-muted-foreground">
                Available Advance
              </p>

              <p className="text-2xl font-bold">
                {formatCollectionCurrency(credit.balance)}
              </p>

              <p className="mt-2 text-xs text-muted-foreground">
                {credit.borrowerCode} · {credit.loanCode}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold">
                Eligible Installments
              </p>

              {eligibleSchedules.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No unpaid installments available.
                </p>
              ) : (
                eligibleSchedules
                  .sort(
                    (a, b) =>
                      a.dueDate.localeCompare(b.dueDate),
                  )
                  .map((record) => (
                    <div
                      key={record.id}
                      className="flex justify-between gap-3 border-b py-2 text-sm"
                    >
                      <span>
                        {record.installmentCode}
                        {' · '}
                        {record.dueDate}
                      </span>

                      <strong>
                        {formatCollectionCurrency(
                          record.remainingAmount,
                        )}
                      </strong>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>

          <Button
            type="button"
            disabled={
              loading ||
              !credit ||
              eligibleSchedules.length === 0 ||
              credit.balance <= 0
            }
            onClick={handleApply}
          >
            Apply Advance Credit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
