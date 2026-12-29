
import { ArchiveRestore } from 'lucide-react'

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
  formatDateTime,
} from '@/utils/formatters'

import type {
  BorrowerProfile,
} from '../types/borrower.types'

interface RestoreBorrowerDialogProps {
  borrower: BorrowerProfile
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export default function RestoreBorrowerDialog({
  borrower,
  open,
  onOpenChange,
  onConfirm,
}: RestoreBorrowerDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArchiveRestore className="size-5 text-primary" />

            Restore Borrower
          </DialogTitle>

          <DialogDescription>
            Return this borrower to the
            active borrower directory.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 rounded-lg border p-4">
          <div>
            <p className="break-words font-semibold">
              {borrower.fullName}
            </p>

            <p className="text-xs text-muted-foreground">
              {borrower.borrowerCode}
            </p>
          </div>

          <div className="border-t pt-3">
            <p className="text-xs text-muted-foreground">
              Archived On
            </p>

            <p className="text-sm">
              {borrower.archivedAt
                ? formatDateTime(borrower.archivedAt)
                : 'Not available'}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">
              Previous Archive Reason
            </p>

            <p className="whitespace-pre-wrap break-words text-sm">
              {borrower.archiveReason ||
                'Not specified'}
            </p>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">
          Restoring this borrower will not
          create a loan, record a payment,
          or modify existing financial balances.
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
            type="button"
            disabled={borrower.status !== 'Archived'}
            onClick={onConfirm}
          >
            Confirm Restore
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
