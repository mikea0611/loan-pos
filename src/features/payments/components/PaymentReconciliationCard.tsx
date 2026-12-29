
import { useMemo } from 'react'

import {
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  AlertTriangle,
  Info,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'

import {
  usePayments,
} from '../hooks/usePayments'

import {
  reconcilePayments,
} from '../utils/payment-reconciliation.utils'

function currency(value: number) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(value)
}

export default function PaymentReconciliationCard() {
  const {
    transactions,
    schedules,
    advanceCredits,
    advanceApplications,
  } = usePayments()

  const result = useMemo(
    () =>
      reconcilePayments(
        transactions,
        schedules,
        advanceCredits,
        advanceApplications,
      ),
    [
      transactions,
      schedules,
      advanceCredits,
      advanceApplications,
    ],
  )

  const { summary, issues } = result

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              {summary.isBalanced ? (
                <ShieldCheck className="size-5 text-emerald-600" />
              ) : (
                <ShieldAlert className="size-5 text-destructive" />
              )}

              Payment Reconciliation
            </CardTitle>

            <CardDescription>
              Read-only validation of payment transactions,
              installment balances and advance credits.
            </CardDescription>
          </div>

          <Badge
            variant={
              summary.isBalanced
                ? 'secondary'
                : 'destructive'
            }
          >
            {summary.isBalanced
              ? 'No detected errors'
              : 'Errors detected'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Reconciliation Totals */}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              label: 'Recorded Cash',
              value: summary.totalCashReceived,
            },
            {
              label: 'Loan Allocations',
              value: summary.totalLoanAllocated,
            },
            {
              label: 'Advance Credits Recorded',
              value: summary.totalAdvanceRecorded,
            },
            {
              label: 'Separate Penalties',
              value: summary.totalPenalties,
            },
            {
              label: 'Outstanding Installments',
              value: summary.totalOutstandingInstallments,
            },
            {
              label: 'Available Advance',
              value: summary.totalAvailableAdvance,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg bg-muted/50 p-3"
            >
              <p className="text-xs text-muted-foreground">
                {item.label}
              </p>

              <p className="mt-1 break-words text-lg font-semibold tabular-nums">
                {currency(item.value)}
              </p>
            </div>
          ))}
        </div>

        {/* Transaction Counts */}

        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">
            {summary.totalTransactions} total transactions
          </Badge>

          <Badge variant="outline">
            {summary.recordedTransactions} recorded
          </Badge>

          <Badge variant="outline">
            {summary.voidedTransactions} voided
          </Badge>

          <Badge variant="outline">
            {summary.verifiedTransactions} verified
          </Badge>

          <Badge variant="outline">
            {summary.unverifiedHistoricalTransactions} unverified historical
          </Badge>
        </div>

        {/* Issue Counts */}

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">
              Errors
            </p>

            <p className="text-xl font-bold text-destructive">
              {summary.errorCount}
            </p>
          </div>

          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">
              Warnings
            </p>

            <p className="text-xl font-bold text-amber-600">
              {summary.warningCount}
            </p>
          </div>

          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">
              Information
            </p>

            <p className="text-xl font-bold">
              {summary.infoCount}
            </p>
          </div>
        </div>

        {/* Reconciliation Issues */}

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">
              Reconciliation Findings
            </h3>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.location.reload()}
            >
              <RefreshCw className="mr-1 size-3" />
              Refresh
            </Button>
          </div>

          {issues.length === 0 ? (
            <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
              <ShieldCheck className="size-5 shrink-0" />

              <div>
                <p className="text-sm font-semibold">
                  No reconciliation errors detected
                </p>

                <p className="text-xs">
                  All checked financial relationships are consistent.
                </p>
              </div>
            </div>
          ) : (
            <div className="max-h-[400px] space-y-2 overflow-y-auto">
              {issues.map((issue) => (
                <div
                  key={issue.id}
                  className="flex items-start gap-3 rounded-lg border p-3"
                >
                  {issue.severity === 'error' ? (
                    <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
                  ) : issue.severity === 'warning' ? (
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  ) : (
                    <Info className="mt-0.5 size-4 shrink-0 text-blue-600" />
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          issue.severity === 'error'
                            ? 'destructive'
                            : 'outline'
                        }
                      >
                        {issue.severity}
                      </Badge>

                      <span className="break-all text-xs font-medium">
                        {issue.reference}
                      </span>
                    </div>

                    <p className="text-sm">
                      {issue.message}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      {issue.category}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          Generated: {new Date(result.generatedAt).toLocaleString(
            'en-PH',
            { timeZone: 'Asia/Manila' },
          )}
        </p>

        <p className="text-xs text-muted-foreground">
          This report checks internal consistency only.
          It does not independently verify bank deposits,
          actual cash received or external accounting records.
        </p>
      </CardContent>
    </Card>
  )
}
