
import { useState } from 'react'

import {
  Wallet,
  ReceiptText,
  CalendarClock,
  Banknote,
  AlertTriangle,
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
} from '@/utils/formatters'

import BorrowerPaymentHistoryCard
  from './BorrowerPaymentHistoryCard'

import {
  filterPaymentsByLoan,
  calculatePaymentHistorySummary,
  isPaymentBreakdownBalanced,
} from '../utils/borrower-history.utils'

import type {
  BorrowerLoanHistoryRecord,
  BorrowerPaymentHistoryRecord,
} from '../types/borrower.types'

interface BorrowerPaymentHistoryProps {
  loans: BorrowerLoanHistoryRecord[]
  payments: BorrowerPaymentHistoryRecord[]
}

export default function BorrowerPaymentHistory({
  loans,
  payments,
}: BorrowerPaymentHistoryProps) {
  const [loanFilter, setLoanFilter] =
    useState('all')

  const filteredPayments =
    filterPaymentsByLoan(
      payments,
      loanFilter,
    )

  const summary =
    calculatePaymentHistorySummary(
      filteredPayments,
    )

  const hasDiscrepancy =
    filteredPayments.some(
      (payment) =>
        payment.status === 'Recorded' &&
        !isPaymentBreakdownBalanced(payment),
    )

  const loanCodes = Array.from(
    new Set([
      ...loans.map((loan) => loan.loanCode),
      ...payments.map(
        (payment) => payment.loanCode,
      ),
    ]),
  ).sort()

  return (
    <section className="min-w-0 space-y-6">
      <Card>
        <CardContent className="space-y-2 pt-6">
          <label
            htmlFor="payment-history-loan"
            className="text-sm font-medium"
          >
            Filter by Loan
          </label>

          <Select
            value={loanFilter}
            onValueChange={setLoanFilter}
          >
            <SelectTrigger
              id="payment-history-loan"
              className="w-full sm:w-[240px]"
            >
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="all">
                All Loans
              </SelectItem>

              {loanCodes.map((loanCode) => (
                <SelectItem
                  key={loanCode}
                  value={loanCode}
                >
                  {loanCode}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <p className="text-xs text-muted-foreground">
            Payment summaries and transaction
            records reflect the selected loan.
          </p>
        </CardContent>
      </Card>

      {hasDiscrepancy && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700"
        >
          <AlertTriangle className="size-5 shrink-0" />

          <div>
            <p className="text-sm font-semibold">
              Payment discrepancy detected
            </p>

            <p className="text-xs">
              At least one recorded payment
              requires review. The displayed
              totals should not be treated as
              verified financial amounts.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard
          title="Total Cash Received"
          value={formatCurrency(
            summary.totalCashReceived,
          )}
          description="Including penalties paid"
          icon={Wallet}
        />

        <StatCard
          title="Regular Payments"
          value={formatCurrency(
            summary.regularPayments,
          )}
          description="Regular and partial installments"
          icon={ReceiptText}
        />

        <StatCard
          title="Advance Payments"
          value={formatCurrency(
            summary.advancePayments,
          )}
          description="Advance cash received"
          icon={CalendarClock}
        />

        <StatCard
          title="Penalties Paid"
          value={formatCurrency(
            summary.penaltiesPaid,
          )}
          description="Separate from loan payments"
          icon={Banknote}
        />
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              Early Settlement Payments
            </p>

            <p className="text-lg font-semibold tabular-nums">
              {formatCurrency(
                summary.settlementPayments,
              )}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              Total Loan Payments
            </p>

            <p className="text-lg font-semibold tabular-nums text-primary">
              {formatCurrency(
                summary.totalLoanPayments,
              )}
            </p>

            <p className="text-xs text-muted-foreground">
              Excludes penalties
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>
            Payment History
          </CardTitle>

          <CardDescription>
            {filteredPayments.length}
            {' transaction records · '}
            {summary.paymentCount}
            {' effective payments'}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {filteredPayments.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title={
                payments.length === 0
                  ? 'No payment history'
                  : 'No matching payments'
              }
              description={
                payments.length === 0
                  ? 'Recorded payments will appear here.'
                  : 'No payments have been recorded for the selected loan.'
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
              {filteredPayments.map(
                (payment) => (
                  <BorrowerPaymentHistoryCard
                    key={payment.id}
                    payment={payment}
                  />
                ),
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
