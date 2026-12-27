
import {
  Landmark,
  ArrowUpRight,
  Info,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'

import { Link } from 'react-router-dom'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'

import { Separator } from '@/components/ui/separator'

import RecoveryProgress from '@/components/shared/RecoveryProgress'

import { formatCurrency } from '@/utils/formatters'

import {
  calculateCapitalRecovery,
} from '@/utils/capital-recovery'

import { cn } from '@/lib/utils'

import type {
  CapitalRecoverySummary,
} from '../types/dashboard.types'

interface DashboardCapitalRecoveryProps {
  capitalRecovery: CapitalRecoverySummary
}

export default function DashboardCapitalRecovery({
  capitalRecovery,
}: DashboardCapitalRecoveryProps) {
  const {
    totalInvestedCapital,
    netContributedCapital,
    availableFunds,
    principalRecovered,
  } = capitalRecovery

  const {
    cashRecoveryPercentage,
    principalRecoveryPercentage,
    remainingToBreakEven,
    hasReachedBreakEven,
  } = calculateCapitalRecovery(capitalRecovery)

  const capitalMetrics = [
    {
      label: 'Total Invested Capital',
      value: formatCurrency(totalInvestedCapital),
      negative: totalInvestedCapital < 0,
    },
    {
      label: 'Net Contributed Capital',
      value: formatCurrency(netContributedCapital),
      negative: netContributedCapital < 0,
    },
    {
      label: 'Available Funds',
      value: formatCurrency(availableFunds),
      negative: availableFunds < 0,
    },
    {
      label: 'Remaining to Break Even',
      value:
        remainingToBreakEven === null
          ? 'N/A'
          : formatCurrency(remainingToBreakEven),
      negative: false,
    },
  ]

  return (
    <section aria-labelledby="capital-recovery-heading">
      <Card className="h-full shadow-sm">

        {/* Card Header */}
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <CardTitle
                id="capital-recovery-heading"
                className="text-lg font-semibold"
              >
                Capital Recovery
              </CardTitle>

              <CardDescription>
                Monitor your invested capital and
                recovery progress.
              </CardDescription>
            </div>

            <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
              <Landmark
                className="size-5"
                aria-hidden="true"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">

          {/* Capital Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {capitalMetrics.map((metric) => (
              <div
                key={metric.label}
                className="min-w-0 space-y-2 rounded-lg border bg-muted/40 p-4"
              >
                <p className="text-xs font-medium text-muted-foreground">
                  {metric.label}
                </p>

                <p
                  className={cn(
                    'break-words text-xl font-semibold tracking-tight tabular-nums',
                    metric.negative &&
                      'text-destructive',
                  )}
                >
                  {metric.value}
                </p>
              </div>
            ))}
          </div>

          <Separator />

          {/* Cash-on-Hand Recovery */}
          <RecoveryProgress
            label="Cash-on-Hand Break-Even"
            amount={availableFunds}
            target={totalInvestedCapital}
            percentage={cashRecoveryPercentage}
            amountLabel="Available cash"
            description="Measures current available cash against lifetime invested capital."
          />

          <Separator />

          {/* Principal Recovery */}
          <RecoveryProgress
            label="Cumulative Principal Recovery"
            amount={principalRecovered}
            target={totalInvestedCapital}
            percentage={principalRecoveryPercentage}
            amountLabel="Principal recovered"
            description="Measures cumulative principal repayments against lifetime invested capital."
          />

          {/* Negative Cash Warning */}
          {availableFunds < 0 && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-red-600"
                aria-hidden="true"
              />

              <div className="space-y-1">
                <p className="text-sm font-medium text-red-700">
                  Negative available funds
                </p>

                <p className="text-xs text-red-600">
                  Review your cash flow and financial
                  transactions.
                </p>
              </div>
            </div>
          )}

          {/* Break-Even Success Message */}
          {hasReachedBreakEven && (
            <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-3">
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0 text-green-600"
                aria-hidden="true"
              />

              <div className="space-y-1">
                <p className="text-sm font-medium text-green-700">
                  Cash-on-hand break-even reached
                </p>

                <p className="text-xs text-green-700">
                  Available cash has reached or exceeded
                  lifetime invested capital.
                </p>
              </div>
            </div>
          )}

          {/* Financial Explanation */}
          <div className="flex items-start gap-3 rounded-lg bg-primary-light p-3">
            <Info
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />

            <p className="text-xs leading-relaxed text-primary-dark">
              Principal recovery measures cumulative
              principal repayments, while cash-on-hand
              recovery measures funds currently available
              to the business.
            </p>
          </div>

          <Separator />

          {/* View Details */}
          <Link
            to="/capital-cash-flow?tab=capital-recovery"
            className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            View Capital & Cash Flow

            <ArrowUpRight
              className="size-4"
              aria-hidden="true"
            />
          </Link>

        </CardContent>
      </Card>
    </section>
  )
}
