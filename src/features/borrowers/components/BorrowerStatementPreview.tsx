
import {
  FileText,
  UserRound,
  Wallet,
  ReceiptText,
  CalendarDays,
  FileCheck,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

import EmptyState
  from '@/components/shared/EmptyState'

import {
  formatCurrency,
  formatDate,
} from '@/utils/formatters'

import type {
  BorrowerStatementData,
} from '../types/borrower-statement.types'

interface BorrowerStatementPreviewProps {
  statement: BorrowerStatementData
}

export default function BorrowerStatementPreview({
  statement,
}: BorrowerStatementPreviewProps) {
  const { borrower, accountSummary, paymentSummary } =
    statement

  const isArchived =
    borrower.status === 'Archived'

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardContent className="space-y-6 p-4 sm:p-6">
        {/* Statement Header */}

        <div className="flex flex-col gap-3 border-b-2 border-primary pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-primary">
              LOAN POS
            </h2>

            <p className="text-xs text-muted-foreground">
              Loan Management System
            </p>
          </div>

          <div className="flex items-center gap-2">
            <FileCheck
              className="size-8 text-primary"
              aria-hidden="true"
            />

            <div>
              <p className="font-semibold">
                Statement of Account
              </p>

              <p className="text-xs text-muted-foreground">
                Borrower Financial Statement
              </p>
            </div>
          </div>
        </div>

        {/* Statement Metadata */}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">
              Borrower Information
            </h3>

            <Badge variant="outline">
              {isArchived
                ? 'Archived'
                : 'Active Record'}
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg bg-muted/40 p-4 sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <UserRound className="mt-0.5 size-4 text-primary" />

              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  Borrower Name
                </p>

                <p className="break-words text-sm font-medium">
                  {borrower.fullName}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Borrower Reference
              </p>

              <p className="text-sm font-medium">
                {borrower.borrowerCode}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Contact Number
              </p>

              <p className="break-words text-sm">
                {borrower.contactNumber ||
                  'Not provided'}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Address
              </p>

              <p className="break-words text-sm">
                {borrower.address ||
                  'Not provided'}
              </p>
            </div>
          </div>
        </div>

        {/* Statement Period */}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" />

            <div>
              <p className="text-xs text-muted-foreground">
                Statement Period
              </p>

              <p className="text-sm font-medium">
                {statement.period.label}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs text-muted-foreground">
              Generated At
            </p>

            <p className="text-sm font-medium">
              {formatDate(statement.generatedAt)}
            </p>
          </div>
        </div>

        {/* Current Outstanding Balance */}

        <div className="rounded-lg bg-primary/10 p-4">
          <p className="text-sm font-medium text-primary">
            Current Outstanding Receivables
          </p>

          <p className="mt-1 text-2xl font-bold tabular-nums text-primary sm:text-3xl">
            {formatCurrency(
              accountSummary.outstandingReceivables,
            )}
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            Current recorded loan balances,
            independent of the selected payment period.
          </p>
        </div>

        {/* Current Account Summary */}

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <Wallet className="size-4 text-primary" />
            Current Loan Account Summary
          </h3>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[320px] text-sm">
              <tbody className="divide-y">
                {[
                  [
                    'Total Loan Accounts',
                    String(
                      accountSummary.totalLoanAccounts,
                    ),
                  ],
                  [
                    'Active Loan Accounts',
                    String(
                      accountSummary.activeLoanAccounts,
                    ),
                  ],
                  [
                    'Total Principal Released',
                    formatCurrency(
                      accountSummary.totalPrincipalReleased,
                    ),
                  ],
                  [
                    'Total Agreed Interest',
                    formatCurrency(
                      accountSummary.totalAgreedInterest,
                    ),
                  ],
                  [
                    'Total Agreed Payable',
                    formatCurrency(
                      accountSummary.totalAgreedPayable,
                    ),
                  ],
                  [
                    'Lifetime Loan Payments',
                    formatCurrency(
                      accountSummary.totalLoanPayments,
                    ),
                  ],
                ].map(([label, value]) => (
                  <tr key={label}>
                    <td className="px-3 py-3 text-muted-foreground">
                      {label}
                    </td>

                    <td className="px-3 py-3 text-right font-medium tabular-nums">
                      {value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Individual Loan Accounts */}

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <FileText className="size-4 text-primary" />
            Loan Account Details
          </h3>

          {statement.loans.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No loan accounts"
              description="This borrower has no loan accounts for the selected statement."
            />
          ) : (
            statement.loans.map((loan) => (
              <div
                key={loan.loanCode}
                className="space-y-3 rounded-lg border p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    {loan.loanCode}
                  </p>

                  <Badge variant="outline">
                    {loan.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Release Date
                    </p>

                    <p className="text-sm font-medium">
                      {formatDate(loan.releaseDate)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Loan Term
                    </p>

                    <p className="text-sm font-medium">
                      {loan.termLabel}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Principal
                    </p>

                    <p className="text-sm font-medium tabular-nums">
                      {formatCurrency(loan.principal)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Agreed Interest
                    </p>

                    <p className="text-sm font-medium tabular-nums">
                      {formatCurrency(
                        loan.agreedInterest,
                      )}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Agreed Payable
                    </p>

                    <p className="text-sm font-medium tabular-nums">
                      {formatCurrency(
                        loan.agreedPayable,
                      )}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">
                      Outstanding Balance
                    </p>

                    <p className="text-sm font-semibold tabular-nums text-primary">
                      {formatCurrency(
                        loan.outstandingReceivables,
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </section>

        {/* Selected-Period Payment Summary */}

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <ReceiptText className="size-4 text-primary" />
            Selected-Period Payment Summary
          </h3>

          <div className="rounded-lg border p-4">
            {[
              [
                'Recorded Payments',
                String(paymentSummary.paymentCount),
              ],
              [
                'Regular Payments',
                formatCurrency(
                  paymentSummary.regularPayments,
                ),
              ],
              [
                'Advance Payments',
                formatCurrency(
                  paymentSummary.advancePayments,
                ),
              ],
              [
                'Early Settlement Payments',
                formatCurrency(
                  paymentSummary.settlementPayments,
                ),
              ],
              [
                'Penalties Paid',
                formatCurrency(
                  paymentSummary.penaltiesPaid,
                ),
              ],
              [
                'Total Loan Payments',
                formatCurrency(
                  paymentSummary.totalLoanPayments,
                ),
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex flex-wrap justify-between gap-2 border-b py-2 last:border-0"
              >
                <p className="text-sm text-muted-foreground">
                  {label}
                </p>

                <p className="text-sm font-medium tabular-nums">
                  {value}
                </p>
              </div>
            ))}

            <div className="mt-3 flex flex-wrap justify-between gap-2 rounded-md bg-muted/50 p-3">
              <p className="font-semibold">
                Total Cash Received
              </p>

              <p className="font-bold tabular-nums text-primary">
                {formatCurrency(
                  paymentSummary.totalCashReceived,
                )}
              </p>
            </div>
          </div>
        </section>

        {/* Payment History */}

        <section className="space-y-3">
          <h3 className="font-semibold">
            Payment Transaction History
          </h3>

          {statement.payments.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="No recorded payments"
              description="No payment transactions match the selected statement period."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[720px] text-xs">
                <thead className="bg-muted/60">
                  <tr>
                    {[
                      'Payment Reference',
                      'Date',
                      'Loan',
                      'Type',
                      'Regular',
                      'Advance',
                      'Penalty',
                      'Total Received',
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="whitespace-nowrap px-3 py-3 text-left font-semibold"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {statement.payments.map(
                    (payment) => (
                      <tr key={payment.paymentCode}>
                        <td className="px-3 py-3 font-medium">
                          {payment.paymentCode}
                        </td>

                        <td className="whitespace-nowrap px-3 py-3">
                          {formatDate(
                            payment.paymentDate,
                          )}
                        </td>

                        <td className="px-3 py-3">
                          {payment.loanCode}
                        </td>

                        <td className="px-3 py-3">
                          {payment.paymentType}
                        </td>

                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          {formatCurrency(
                            payment.regularAmount,
                          )}
                        </td>

                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          {formatCurrency(
                            payment.advanceAmount,
                          )}
                        </td>

                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          {formatCurrency(
                            payment.penaltyAmount,
                          )}
                        </td>

                        <td className="whitespace-nowrap px-3 py-3 text-right font-semibold">
                          {formatCurrency(
                            payment.totalReceived,
                          )}
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Statement Disclaimer */}

        <div className="space-y-2 border-t pt-5 text-center">
          <p className="text-xs text-muted-foreground">
            This statement reflects the selected
            borrower accounts and recorded payment
            transactions.
          </p>

          {statement.isDemoData && (
            <Badge
              variant="outline"
              className="border-amber-200 bg-amber-50 text-amber-700"
            >
              Demonstration Data — Not an Official Record
            </Badge>
          )}

          <p className="text-xs text-muted-foreground">
            Generated by Loan POS
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
