import BorrowerDocumentUpload from './BorrowerDocumentUpload'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'


import {
  UserPlus,
  Info,
  AlertTriangle,
} from 'lucide-react'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

import {
  borrowerSchema,
  borrowerFormDefaults,
} from '../schemas/borrower.schema'

import type {
  BorrowerFormValues,
} from '../schemas/borrower.schema'

import type {
  BorrowerProfile,
  PendingBorrowerDocument,
} from '../types/borrower.types'

import {
  findDuplicateBorrowers,
} from '../utils/borrower-registration.utils'

import type {
  BorrowerDuplicateMatch,
} from '../utils/borrower-registration.utils'

interface AddBorrowerDialogProps {
  open: boolean
  borrowers: BorrowerProfile[]
  onOpenChange: (open: boolean) => void
  onAddBorrower: (
    values: BorrowerFormValues,
    documents: PendingBorrowerDocument[],
  ) => void
}

export default function AddBorrowerDialog({
  open,
  borrowers,
  onOpenChange,
  onAddBorrower,
}: AddBorrowerDialogProps) {
  const [duplicateMatches, setDuplicateMatches] =
    useState<BorrowerDuplicateMatch[]>([])

  const [pendingValues, setPendingValues] =
    useState<BorrowerFormValues | null>(null)

    const [pendingDocuments, setPendingDocuments] =
    useState<PendingBorrowerDocument[]>([])

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BorrowerFormValues>({
    resolver: zodResolver(borrowerSchema),
    defaultValues: borrowerFormDefaults,
    mode: 'onSubmit',
  })

  function clearDuplicateWarning() {
    setDuplicateMatches([])
    setPendingValues(null)
  }

  function handleOpenChange(nextOpen: boolean) {
  if (!nextOpen) {
    reset(borrowerFormDefaults)
    clearDuplicateWarning()
    setPendingDocuments([])
  }

  onOpenChange(nextOpen)
}

  function completeRegistration(
  values: BorrowerFormValues,
) {
  onAddBorrower(
    values,
    pendingDocuments,
  )

  handleOpenChange(false)
}

  function onSubmit(values: BorrowerFormValues) {
    const matches = findDuplicateBorrowers(
      borrowers,
      values,
    )

    if (matches.length > 0) {
      setDuplicateMatches(matches)
      setPendingValues(values)
      return
    }

    completeRegistration(values)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[540px]">

        <DialogHeader>
          <div className="mb-2 flex size-11 items-center justify-center rounded-lg bg-primary-light text-primary">
            <UserPlus
              className="size-5"
              aria-hidden="true"
            />
          </div>

          <DialogTitle>
            Add Borrower
          </DialogTitle>

          <DialogDescription>
            Register a new borrower before
            creating a loan account.
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          onChange={clearDuplicateWarning}
          className="space-y-5"
        >

          {/* Full Name */}
          <div className="space-y-2">
            <Label htmlFor="borrower-full-name">
              Full Name

              <span
                className="text-destructive"
                aria-hidden="true"
              >
                *
              </span>
            </Label>

            <Input
              id="borrower-full-name"
              placeholder="Enter complete borrower name"
              autoComplete="off"
              aria-required="true"
              aria-invalid={!!errors.fullName}
              aria-describedby={
                errors.fullName
                  ? 'borrower-name-error'
                  : 'borrower-name-help'
              }
              className="min-h-11"
              {...register('fullName')}
            />

            {errors.fullName ? (
              <p
                id="borrower-name-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.fullName.message}
              </p>
            ) : (
              <p
                id="borrower-name-help"
                className="text-xs text-muted-foreground"
              >
                Use the borrower's complete name.
              </p>
            )}
          </div>

          {/* Contact Number */}
          <div className="space-y-2">
            <Label htmlFor="borrower-contact">
              Contact Number

              <span className="font-normal text-muted-foreground">
                (Optional)
              </span>
            </Label>

            <Input
              id="borrower-contact"
              type="tel"
              placeholder="e.g. 0912 345 6789"
              autoComplete="off"
              aria-invalid={!!errors.contactNumber}
              aria-describedby={
                errors.contactNumber
                  ? 'borrower-contact-error'
                  : undefined
              }
              className="min-h-11"
              {...register('contactNumber')}
            />

            {errors.contactNumber && (
              <p
                id="borrower-contact-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.contactNumber.message}
              </p>
            )}
          </div>

          {/* Address */}
          <div className="space-y-2">
            <Label htmlFor="borrower-address">
              Address

              <span className="font-normal text-muted-foreground">
                (Optional)
              </span>
            </Label>

            <Textarea
              id="borrower-address"
              placeholder="Enter complete address"
              rows={3}
              aria-invalid={!!errors.address}
              aria-describedby={
                errors.address
                  ? 'borrower-address-error'
                  : undefined
              }
              className="resize-y"
              {...register('address')}
            />

            {errors.address && (
              <p
                id="borrower-address-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.address.message}
              </p>
            )}
          </div>

          {/* Remarks */}
          <div className="space-y-2">
            <Label htmlFor="borrower-remarks">
              Remarks

              <span className="font-normal text-muted-foreground">
                (Optional)
              </span>
            </Label>

            <Textarea
              id="borrower-remarks"
              placeholder="Additional borrower information"
              rows={3}
              aria-invalid={!!errors.remarks}
              aria-describedby={
                errors.remarks
                  ? 'borrower-remarks-error'
                  : undefined
              }
              className="resize-y"
              {...register('remarks')}
            />

            {errors.remarks && (
              <p
                id="borrower-remarks-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.remarks.message}
              </p>
            )}
          </div>

          {/* Legal ID Documents */}
        <BorrowerDocumentUpload
        documents={pendingDocuments}
        onDocumentsChange={(documents) => {
            setPendingDocuments(documents)
            clearDuplicateWarning()
        }}
        />

          {/* Duplicate Warning */}
          {duplicateMatches.length > 0 && (
            <div
              role="alert"
              className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-amber-600"
                  aria-hidden="true"
                />

                <div className="space-y-1">
                  <p className="text-sm font-semibold text-amber-900">
                    Possible duplicate borrower
                  </p>

                  <p className="text-xs leading-relaxed text-amber-800">
                    Similar borrower information
                    already exists. Review these
                    records before proceeding.
                  </p>
                </div>
              </div>

              <div className="max-h-40 space-y-2 overflow-y-auto">
                {duplicateMatches.map(
                  ({ borrower, reasons }) => (
                    <div
                      key={borrower.id}
                      className="space-y-1 rounded-md border border-amber-200 bg-white p-3"
                    >
                      <p className="break-words text-sm font-medium">
                        {borrower.fullName}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        {borrower.borrowerCode}
                        {' · '}
                        {borrower.status}
                      </p>

                      <p className="text-xs text-amber-700">
                        {reasons.join(' and ')}
                      </p>
                    </div>
                  ),
                )}
              </div>

              <p className="text-xs text-amber-800">
                Only proceed if this is a
                different borrower who needs
                a separate record.
              </p>

              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-10 w-full whitespace-normal border-amber-300 bg-white py-2 text-amber-900"
                onClick={() => {
                  if (pendingValues) {
                    completeRegistration(
                      pendingValues,
                    )
                  }
                }}
              >
                Confirm and register anyway
              </Button>
            </div>
          )}

          {/* Reference Information */}
          <div className="flex items-start gap-2 rounded-lg bg-primary-light/60 p-3">
            <Info
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />

            <p className="text-xs leading-relaxed text-primary">
              A unique borrower reference
              will be generated automatically
              upon registration.
            </p>
          </div>

          {/* Form Actions */}
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() =>
                handleOpenChange(false)
              }
            >
              Cancel
            </Button>

            <Button
              type="submit"
              className="min-h-11"
              disabled={pendingValues !== null}
            >
              <UserPlus
                className="size-4"
                aria-hidden="true"
              />

              Add Borrower
            </Button>
          </DialogFooter>

        </form>
      </DialogContent>
    </Dialog>
  )
}
