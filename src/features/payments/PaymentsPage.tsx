
import { useMemo, useState } from 'react'

import {
  Wallet,
  Plus,
  Search,
  X,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import PageHeader from '@/components/shared/PageHeader'
import DemoDataNotice from '@/components/shared/DemoDataNotice'

import PaymentsSummaryCards
  from './components/PaymentsSummaryCards'

import PaymentsTable
  from './components/PaymentsTable'

import RecordPaymentDialog
  from './components/RecordPaymentDialog'

import PaymentDetailsDialog
  from './components/PaymentDetailsDialog'

import AdvanceCreditCard
  from './components/AdvanceCreditCard'

import ApplyAdvanceDialog
  from './components/ApplyAdvanceDialog'

import PaymentReconciliationCard
  from './components/PaymentReconciliationCard'

import {
  usePayments,
} from './hooks/usePayments'

import type {
  PaymentTransaction,
  AdvanceCredit,
} from './types/payment.types'

export default function PaymentsPage() {
  const {
    transactions,
    advanceCredits,
  } = usePayments()

  const [dialogOpen, setDialogOpen] =
    useState(false)

  const [selectedPayment, setSelectedPayment] =
    useState<PaymentTransaction | null>(null)

  const [detailsOpen, setDetailsOpen] =
    useState(false)

  const [selectedCredit, setSelectedCredit] =
    useState<AdvanceCredit | null>(null)

  const [advanceDialogOpen, setAdvanceDialogOpen] =
    useState(false)

  const [searchTerm, setSearchTerm] =
    useState('')

  const [statusFilter, setStatusFilter] =
    useState('all')

  const filteredTransactions = useMemo(() => {
    const query = searchTerm
      .trim()
      .toLocaleLowerCase('en-PH')

    return transactions.filter((payment) => {
      const matchesSearch = [
        payment.paymentCode,
        payment.borrowerName,
        payment.borrowerCode,
        payment.loanCode,
      ].some((value) =>
        value.toLocaleLowerCase('en-PH').includes(query),
      )

      const matchesStatus =
        statusFilter === 'all' ||
        payment.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [
    transactions,
    searchTerm,
    statusFilter,
  ])

  function handleViewDetails(
    payment: PaymentTransaction,
  ) {
    setSelectedPayment(payment)
    setDetailsOpen(true)
  }

  function handleDetailsOpenChange(open: boolean) {
    setDetailsOpen(open)

    if (!open) {
      setSelectedPayment(null)
    }
  }

  function handleApplyAdvance(
    credit: AdvanceCredit,
  ) {
    setSelectedCredit(credit)
    setAdvanceDialogOpen(true)
  }

  function handleAdvanceDialogChange(open: boolean) {
    setAdvanceDialogOpen(open)

    if (!open) {
      setSelectedCredit(null)
    }
  }

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Payments"
        description="Record, monitor and review borrower payment transactions."
        actions={
          <Button
            type="button"
            className="min-h-11 w-full sm:w-auto"
            onClick={() => setDialogOpen(true)}
          >
            <Plus className="size-4" />
            Record Payment
          </Button>
        }
      />

      <DemoDataNotice />

      <PaymentsSummaryCards
        transactions={transactions}
      />

      <AdvanceCreditCard
        credits={advanceCredits}
        onApply={handleApplyAdvance}
      />

      <ApplyAdvanceDialog
        credit={selectedCredit}
        open={advanceDialogOpen}
        onOpenChange={handleAdvanceDialogChange}
      />

      <PaymentReconciliationCard />

      <section className="min-w-0 space-y-4">
        <div>
          <h2 className="text-lg font-semibold">
            Payment Transactions
          </h2>

          <p className="text-sm text-muted-foreground">
            Review recorded payments and their allocation breakdowns.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

            <Input
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
              placeholder="Search payment, borrower or loan..."
              className="h-11 pl-9 pr-10"
              aria-label="Search payment transactions"
            />

            {searchTerm && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 size-8 -translate-y-1/2"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
              >
                <X className="size-4" />
              </Button>
            )}
          </div>

          <Select
            value={statusFilter}
            onValueChange={setStatusFilter}
          >
            <SelectTrigger className="min-h-11 w-full sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="all">
                All Transactions
              </SelectItem>

              <SelectItem value="Recorded">
                Recorded
              </SelectItem>

              <SelectItem value="Voided">
                Voided
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {(searchTerm || statusFilter !== 'all') && (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchTerm('')
                setStatusFilter('all')
              }}
            >
              Clear Filters
            </Button>
          </div>
        )}

        {filteredTransactions.length === 0 ? (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <Wallet className="mx-auto mb-3 size-9 text-muted-foreground" />

            <p className="font-semibold">
              No payment transactions found
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Try another search or record a new payment.
            </p>
          </div>
        ) : (
          <PaymentsTable
            transactions={filteredTransactions}
            onViewDetails={handleViewDetails}
          />
        )}
      </section>

      <RecordPaymentDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />

      <PaymentDetailsDialog
        payment={selectedPayment}
        open={detailsOpen}
        onOpenChange={handleDetailsOpenChange}
      />
    </div>
  )
}
