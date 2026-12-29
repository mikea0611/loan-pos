
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import EditBorrowerDialog
  from './EditBorrowerDialog'

import ArchiveBorrowerDialog
  from './ArchiveBorrowerDialog'

import RestoreBorrowerDialog
  from './RestoreBorrowerDialog'

import {
  useBorrowers,
} from '../hooks/useBorrowers'

import {
  updateDemoBorrower,
  archiveDemoBorrower,
  restoreDemoBorrower,
} from '../utils/borrower-management.utils'

import type {
  BorrowerProfile,
  PendingBorrowerDocument,
} from '../types/borrower.types'

import type {
  BorrowerFormValues,
} from '../schemas/borrower.schema'

interface BorrowerManagementDialogsProps {
  borrower: BorrowerProfile
}

export default function BorrowerManagementDialogs({
  borrower,
}: BorrowerManagementDialogsProps) {
  const [searchParams, setSearchParams] =
    useSearchParams()

  const {
    borrowers,
    setBorrowers,
  } = useBorrowers()

  const action = searchParams.get('action')

  function closeDialog() {
    const nextParams =
      new URLSearchParams(searchParams)

    nextParams.delete('action')

    setSearchParams(nextParams, {
      replace: true,
    })
  }

  function saveBorrower(
    updatedBorrower: BorrowerProfile,
    message: string,
  ) {
    setBorrowers((current) =>
      current.map((record) =>
        record.id === updatedBorrower.id
          ? updatedBorrower
          : record,
      ),
    )

    closeDialog()

    toast.success(message, {
      description: updatedBorrower.fullName,
    })
  }

  function handleError(error: unknown) {
    toast.error(
      error instanceof Error
        ? error.message
        : 'Unable to update borrower.',
    )
  }

  function handleEdit(
    values: BorrowerFormValues,
    documents: PendingBorrowerDocument[],
  ) {
    try {
      const updatedBorrower =
        updateDemoBorrower(
          borrower,
          values,
          documents,
        )

      saveBorrower(
        updatedBorrower,
        'Borrower updated successfully',
      )
    } catch (error) {
      handleError(error)
    }
  }

  function handleArchive(reason: string) {
    try {
      const updatedBorrower =
        archiveDemoBorrower(
          borrower,
          reason,
        )

      saveBorrower(
        updatedBorrower,
        'Borrower archived successfully',
      )
    } catch (error) {
      handleError(error)
    }
  }

  function handleRestore() {
    try {
      const updatedBorrower =
        restoreDemoBorrower(borrower)

      saveBorrower(
        updatedBorrower,
        'Borrower restored successfully',
      )
    } catch (error) {
      handleError(error)
    }
  }

  if (
    action === 'edit' &&
    borrower.status !== 'Archived'
  ) {
    return (
      <EditBorrowerDialog
        key={borrower.id}
        borrower={borrower}
        borrowers={borrowers}
        open
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
        onSave={handleEdit}
      />
    )
  }

  if (action === 'archive') {
    return (
      <ArchiveBorrowerDialog
        key={borrower.id}
        borrower={borrower}
        open
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
        onConfirm={handleArchive}
      />
    )
  }

  if (
    action === 'restore' &&
    borrower.status === 'Archived'
  ) {
    return (
      <RestoreBorrowerDialog
        key={borrower.id}
        borrower={borrower}
        open
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
        onConfirm={handleRestore}
      />
    )
  }

  return null
}
