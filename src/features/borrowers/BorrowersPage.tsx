
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { Plus } from 'lucide-react'
import { toast } from 'sonner'

import PageHeader from '@/components/shared/PageHeader'
import DemoDataNotice from '@/components/shared/DemoDataNotice'

import { Button } from '@/components/ui/button'

import BorrowersSummaryCards from './components/BorrowersSummaryCards'
import BorrowersDirectory from './components/BorrowersDirectory'
import AddBorrowerDialog from './components/AddBorrowerDialog'

import {
  useBorrowers,
} from './hooks/useBorrowers'

import {
  calculateBorrowersSummary,
} from './utils/borrower.utils'

import {
  createDemoBorrower,
} from './utils/borrower-registration.utils'

import type {
  PendingBorrowerDocument,
} from './types/borrower.types'

import type {
  BorrowerFormValues,
} from './schemas/borrower.schema'

export default function BorrowersPage() {
  const {
    borrowers,
    setBorrowers,
  } = useBorrowers()

  const [searchParams, setSearchParams] =
    useSearchParams()

  const [directoryVersion, setDirectoryVersion] =
    useState(0)

  const isAddDialogOpen =
    searchParams.get('action') === 'add'

  const summary =
    calculateBorrowersSummary(borrowers)

  function handleAddDialogChange(
    open: boolean,
  ) {
    const nextParams =
      new URLSearchParams(searchParams)

    if (open) {
      nextParams.set('action', 'add')
    } else {
      nextParams.delete('action')
    }

    setSearchParams(nextParams, {
      replace: true,
    })
  }

  function handleAddBorrower(
    values: BorrowerFormValues,
    documents: PendingBorrowerDocument[],
  ) {
    const newBorrower = createDemoBorrower(
      values,
      borrowers,
      documents,
    )

    setBorrowers((current) => [
      newBorrower,
      ...current,
    ])

    setDirectoryVersion(
      (current) => current + 1,
    )

    const documentMessage =
      documents.length > 0
        ? ` · ${documents.length} temporary attachment${documents.length === 1 ? '' : 's'}`
        : ''

    toast.success(
      'Borrower registered successfully',
      {
        description:
          `${newBorrower.fullName} — ${newBorrower.borrowerCode}${documentMessage}`,
      },
    )
  }

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Borrowers"
        description="Manage borrower information and loan accounts."
        actions={
          <Button
            type="button"
            className="min-h-11 w-full sm:w-auto"
            onClick={() =>
              handleAddDialogChange(true)
            }
          >
            <Plus
              className="size-4"
              aria-hidden="true"
            />

            Add Borrower
          </Button>
        }
      />

      <DemoDataNotice />

      <BorrowersSummaryCards
        summary={summary}
      />

      <BorrowersDirectory
        key={directoryVersion}
        borrowers={borrowers}
      />

      {isAddDialogOpen && (
        <AddBorrowerDialog
          open={isAddDialogOpen}
          borrowers={borrowers}
          onOpenChange={handleAddDialogChange}
          onAddBorrower={handleAddBorrower}
        />
      )}
    </div>
  )
}
