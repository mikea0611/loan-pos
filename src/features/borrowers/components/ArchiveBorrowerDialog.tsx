
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import {
  Archive,
  CheckCircle2,
  XCircle,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'

import {
  borrowerArchiveSchema,
} from '../schemas/borrower.schema'

import type {
  BorrowerArchiveFormValues,
} from '../schemas/borrower.schema'

import {
  canArchiveBorrower,
} from '../utils/borrower.utils'

import {
  formatCurrency,
} from '@/utils/formatters'

import type {
  BorrowerProfile,
} from '../types/borrower.types'

interface ArchiveBorrowerDialogProps {
  borrower: BorrowerProfile
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (reason: string) => void
}

export default function ArchiveBorrowerDialog({
  borrower,
  open,
  onOpenChange,
  onConfirm,
}: ArchiveBorrowerDialogProps) {
  const eligible =
    canArchiveBorrower(borrower)

  const summary =
    borrower.financialSummary

  const conditions = [
    {
      label: 'Borrower is not archived',
      passed: borrower.status === 'Active',
    },
    {
      label: 'No active loan accounts',
      passed: summary.activeLoanAccounts === 0,
    },
    {
      label: 'No outstanding receivables',
      passed: summary.outstandingReceivables === 0,
    },
  ]

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BorrowerArchiveFormValues>({
    resolver: zodResolver(
      borrowerArchiveSchema,
    ),

    defaultValues: {
      reason: '',
    },
  })

  function onSubmit(
    values: BorrowerArchiveFormValues,
  ) {
    if (!eligible) {
      return
    }

    onConfirm(values.reason)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Archive className="size-5 text-amber-600" />
            Archive Borrower
          </DialogTitle>

          <DialogDescription>
            Archived borrowers are removed from
            the active directory but their
            historical records are retained.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border p-4">
          <p className="break-words font-semibold">
            {borrower.fullName}
          </p>

          <p className="text-xs text-muted-foreground">
            {borrower.borrowerCode}
          </p>

          <div className="mt-3 space-y-2 text-sm">
            <p>
              Active loans:
              {' '}
              {summary.activeLoanAccounts}
            </p>

            <p>
              Outstanding balance:
              {' '}
              {formatCurrency(
                summary.outstandingReceivables,
              )}
            </p>
          </div>
        </div>

        <div className="space-y-3 rounded-lg border p-4">
          <p className="text-sm font-semibold">
            Archive Eligibility
          </p>

          {conditions.map((condition) => {
            const Icon = condition.passed
              ? CheckCircle2
              : XCircle

            return (
              <div
                key={condition.label}
                className="flex items-center gap-2"
              >
                <Icon
                  className={
                    condition.passed
                      ? 'size-4 shrink-0 text-green-600'
                      : 'size-4 shrink-0 text-red-600'
                  }
                />

                <span className="text-sm">
                  {condition.label}
                </span>
              </div>
            )
          })}
        </div>

        {!eligible && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            This borrower cannot be archived
            until all active loan accounts and
            outstanding balances are resolved.
          </div>
        )}

        <form
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="archive-reason">
              Reason for Archiving *
            </Label>

            <Textarea
              id="archive-reason"
              rows={3}
              disabled={!eligible}
              placeholder="Enter the reason for archiving..."
              {...register('reason')}
              aria-invalid={!!errors.reason}
            />

            {errors.reason && (
              <p
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.reason.message}
              </p>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Loan records, payment history and
            identification documents will not
            be deleted.
          </p>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              disabled={!eligible}
            >
              Confirm Archive
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
