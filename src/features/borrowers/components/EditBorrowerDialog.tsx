
import { useState } from 'react'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import { AlertTriangle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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

import BorrowerDocumentUpload
  from './BorrowerDocumentUpload'

import {
  borrowerSchema,
} from '../schemas/borrower.schema'

import type {
  BorrowerFormValues,
} from '../schemas/borrower.schema'

import {
  findDuplicateBorrowers,
} from '../utils/borrower-registration.utils'

import type {
  BorrowerDuplicateMatch,
} from '../utils/borrower-registration.utils'

import type {
  BorrowerProfile,
  PendingBorrowerDocument,
} from '../types/borrower.types'

interface EditBorrowerDialogProps {
  borrower: BorrowerProfile
  borrowers: BorrowerProfile[]
  open: boolean

  onOpenChange: (open: boolean) => void

  onSave: (
    values: BorrowerFormValues,
    documents: PendingBorrowerDocument[],
  ) => void
}

export default function EditBorrowerDialog({
  borrower,
  borrowers,
  open,
  onOpenChange,
  onSave,
}: EditBorrowerDialogProps) {
  const [documents, setDocuments] =
    useState<PendingBorrowerDocument[]>(
      () => [...(borrower.demoDocuments ?? [])],
    )

  const [duplicateMatches, setDuplicateMatches] =
    useState<BorrowerDuplicateMatch[]>([])

  const [pendingValues, setPendingValues] =
    useState<BorrowerFormValues | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BorrowerFormValues>({
    resolver: zodResolver(borrowerSchema),

    defaultValues: {
      fullName: borrower.fullName,
      contactNumber: borrower.contactNumber ?? '',
      address: borrower.address ?? '',
      remarks: borrower.remarks ?? '',
    },
  })

  function clearDuplicateWarning() {
    setDuplicateMatches([])
    setPendingValues(null)
  }

  function completeUpdate(
    values: BorrowerFormValues,
  ) {
    onSave(values, documents)
  }

  function onSubmit(
    values: BorrowerFormValues,
  ) {
    const otherBorrowers = borrowers.filter(
      (record) => record.id !== borrower.id,
    )

    const matches = findDuplicateBorrowers(
      otherBorrowers,
      values,
    )

    if (matches.length > 0) {
      setDuplicateMatches(matches)
      setPendingValues(values)
      return
    }

    completeUpdate(values)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>
            Edit Borrower
          </DialogTitle>

          <DialogDescription>
            Update borrower information and
            optional identification documents.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-md bg-muted p-3">
          <p className="text-xs text-muted-foreground">
            Borrower Reference
          </p>

          <p className="text-sm font-semibold">
            {borrower.borrowerCode}
          </p>
        </div>

        <form
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          onChange={clearDuplicateWarning}
          className="space-y-5"
        >
          <div className="space-y-2">
            <Label htmlFor="edit-full-name">
              Full Name *
            </Label>

            <Input
              id="edit-full-name"
              {...register('fullName')}
              aria-invalid={!!errors.fullName}
            />

            {errors.fullName && (
              <p
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.fullName.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-contact-number">
              Contact Number
            </Label>

            <Input
              id="edit-contact-number"
              type="tel"
              {...register('contactNumber')}
              aria-invalid={!!errors.contactNumber}
            />

            {errors.contactNumber && (
              <p
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.contactNumber.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-address">
              Address
            </Label>

            <Textarea
              id="edit-address"
              rows={3}
              {...register('address')}
              aria-invalid={!!errors.address}
            />

            {errors.address && (
              <p
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.address.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-remarks">
              Remarks
            </Label>

            <Textarea
              id="edit-remarks"
              rows={3}
              {...register('remarks')}
              aria-invalid={!!errors.remarks}
            />

            {errors.remarks && (
              <p
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.remarks.message}
              </p>
            )}
          </div>

          <BorrowerDocumentUpload
            documents={documents}
            onDocumentsChange={(nextDocuments) => {
              setDocuments(nextDocuments)
              clearDuplicateWarning()
            }}
          />

          {pendingValues && (
            <div
              role="alert"
              className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4"
            >
              <div className="flex items-center gap-2 text-amber-800">
                <AlertTriangle className="size-5" />

                <p className="text-sm font-semibold">
                  Possible Duplicate Borrower
                </p>
              </div>

              <p className="text-xs text-amber-800">
                Another borrower has matching
                information. Review the records
                before continuing.
              </p>

              {duplicateMatches.map((match) => (
                <div
                  key={match.borrower.id}
                  className="rounded-md border border-amber-200 bg-white p-3"
                >
                  <p className="text-sm font-medium">
                    {match.borrower.fullName}
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {match.borrower.borrowerCode}
                    {' · '}
                    {match.borrower.status}
                  </p>

                  <p className="mt-1 text-xs text-amber-700">
                    {match.reasons.join(', ')}
                  </p>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() =>
                  completeUpdate(pendingValues)
                }
              >
                Confirm and Save Anyway
              </Button>
            </div>
          )}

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
              disabled={!!pendingValues}
            >
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
