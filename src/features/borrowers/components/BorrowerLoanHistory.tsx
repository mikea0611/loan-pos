
import { useState } from 'react'

import {
  FileText,
  Activity,
  Wallet,
  Landmark,
} from 'lucide-react'

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import StatCard from '@/components/shared/StatCard'
import EmptyState from '@/components/shared/EmptyState'

import {
  formatCurrency,
  formatNumber,
} from '@/utils/formatters'

import BorrowerLoanHistoryCard
  from './BorrowerLoanHistoryCard'

import type {
  BorrowerProfile,
  BorrowerLoanHistoryRecord,
  BorrowerLoanHistoryStatus,
} from '../types/borrower.types'

interface BorrowerLoanHistoryProps {
  borrower: BorrowerProfile
  loans: BorrowerLoanHistoryRecord[]
}

type LoanFilter =
  | 'all'
  | BorrowerLoanHistoryStatus

export default function BorrowerLoanHistory({
  borrower,
  loans,
}: BorrowerLoanHistoryProps) {
  const [statusFilter, setStatusFilter] =
    useState<LoanFilter>('all')

  const summary = borrower.financialSummary

  const filteredLoans =
    statusFilter === 'all'
      ? loans
      : loans.filter(
          (loan) =>
            loan.status === statusFilter,
        )

  return (
    <section className="min-w-0 space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard
          title="Total Loan Accounts"
          value={formatNumber(
            summary.totalLoanAccounts,
          )}
          description="All recorded accounts"
          icon={FileText}
        />

        <StatCard
          title="Active Loan Accounts"
          value={formatNumber(
            summary.activeLoanAccounts,
          )}
          description="Including overdue accounts"
          icon={Activity}
        />

        <StatCard
          title="Total Principal Released"
          value={formatCurrency(
            summary.totalPrincipalReleased,
          )}
          description="All-time released principal"
          icon={Wallet}
        />

        <StatCard
          title="Outstanding Receivables"
          value={formatCurrency(
            summary.outstandingReceivables,
          )}
          description="Remaining collectible balance"
          icon={Landmark}
        />
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>
            Loan History
          </CardTitle>

          <CardDescription>
            Review all loan accounts associated
            with this borrower.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <label
                htmlFor="loan-history-status"
                className="text-sm font-medium"
              >
                Loan Status
              </label>

              <Select
                value={statusFilter}
                onValueChange={(value) =>
                  setStatusFilter(
                    value as LoanFilter,
                  )
                }
              >
                <SelectTrigger
                  id="loan-history-status"
                  className="w-full sm:w-[200px]"
                >
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="all">
                    All Loans
                  </SelectItem>

                  <SelectItem value="Active">
                    Active
                  </SelectItem>

                  <SelectItem value="Overdue">
                    Overdue
                  </SelectItem>

                  <SelectItem value="Completed">
                    Completed
                  </SelectItem>

                  <SelectItem value="Settled Early">
                    Settled Early
                  </SelectItem>

                  <SelectItem value="Cancelled">
                    Cancelled
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <p className="text-sm text-muted-foreground">
              Showing {filteredLoans.length}
              {' of '}
              {loans.length}
              {' loan accounts'}
            </p>
          </div>

          {filteredLoans.length === 0 ? (
            <EmptyState
              icon={FileText}
              title={
                loans.length === 0
                  ? 'No loan history'
                  : 'No matching loan accounts'
              }
              description={
                loans.length === 0
                  ? 'This borrower has no recorded loan accounts.'
                  : 'Try selecting a different loan status.'
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
              {filteredLoans.map((loan) => (
                <BorrowerLoanHistoryCard
                  key={loan.loanCode}
                  loan={loan}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
