import type { DateFormat } from '@/features/settings/types/settings.types'

import {
  ClockAlert,
  CheckCircle2,
  ArrowUpRight,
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

import EmptyState from '@/components/shared/EmptyState'

import DashboardCollectionItem from './DashboardCollectionItem'

import { formatCurrency } from '@/utils/formatters'

import {
  calculateScheduleTotals,
} from '@/utils/collection-schedule'

import type {
  DashboardCollection,
} from '../types/dashboard.types'

interface DashboardOverduePaymentsProps {
  dateFormat?: DateFormat
  collections: DashboardCollection[]
  asOfDate: string
}

const DISPLAY_LIMIT = 5

export default function DashboardOverduePayments({
  collections,
  asOfDate,
  dateFormat,
}: DashboardOverduePaymentsProps) {
  const overdueCollections = collections
    .filter(
      (collection) =>
        collection.dueDate < asOfDate &&
        collection.remainingAmount > 0 &&
        (
          collection.status === 'Delayed' ||
          collection.status === 'Overdue–Partial'
        ),
    )
    .sort(
      (a, b) =>
        a.dueDate.localeCompare(b.dueDate) ||
        a.borrowerName.localeCompare(
          b.borrowerName,
        ),
    )

  const totals = calculateScheduleTotals(
    overdueCollections,
  )

  const visibleCollections =
    overdueCollections.slice(0, DISPLAY_LIMIT)

  const overdueCount = overdueCollections.length

  const hasOverdue = overdueCount > 0

  return (
    <section
      aria-labelledby="overdue-payments-heading"
      className="min-w-0"
    >
      <Card className="h-full shadow-sm">

        {/* Header */}
        <CardHeader>
          <div className="flex items-start justify-between gap-3">

            <div className="space-y-1.5">
              <CardTitle
                id="overdue-payments-heading"
                className="text-lg font-semibold"
              >
                Overdue Payments
              </CardTitle>

              <CardDescription>
                Installments requiring your attention.
              </CardDescription>
            </div>

            <div
              className={
                hasOverdue
                  ? 'flex size-10 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600'
                  : 'flex size-10 shrink-0 items-center justify-center rounded-lg bg-green-100 text-green-700'
              }
            >
              {hasOverdue ? (
                <ClockAlert
                  className="size-5"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="size-5"
                  aria-hidden="true"
                />
              )}
            </div>

          </div>
        </CardHeader>

        <CardContent className="space-y-5">

          {/* Overdue Summary */}
          <div
            className={
              hasOverdue
                ? 'space-y-2 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700'
                : 'space-y-2 rounded-lg border border-green-200 bg-green-50 p-4 text-green-700'
            }
          >
            <p className="text-xs font-medium">
              Total Overdue
            </p>

            <p className="break-words text-2xl font-bold tabular-nums">
              {formatCurrency(totals.remaining)}
            </p>

            <p className="text-xs">
              {overdueCount}{' '}
              overdue{' '}
              {overdueCount === 1
                ? 'installment'
                : 'installments'}
            </p>
          </div>

          {/* Overdue Collection List */}
          {hasOverdue ? (
            <div className="space-y-3">

              {visibleCollections.map(
                (collection) => (
                  <DashboardCollectionItem
                    key={collection.id}
                    collection={collection}
                    asOfDate={asOfDate}
                    dateFormat={dateFormat}
                    showOverdueDays
                  />
                ),
              )}

              {overdueCount > DISPLAY_LIMIT && (
                <p className="text-center text-xs text-muted-foreground">
                  Showing {DISPLAY_LIMIT} of{' '}
                  {overdueCount}{' '}
                  overdue installments.
                </p>
              )}

            </div>
          ) : (
            <EmptyState
              icon={CheckCircle2}
              title="No overdue payments"
              description="There are no outstanding overdue installments."
            />
          )}

          <p className="text-xs leading-relaxed text-muted-foreground">
            Overdue installments are sorted from
            the oldest missed due date.
          </p>

          <Separator />

          {/* View All Overdue Payments */}
          <Link
            to="/collections?tab=delayed"
            className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            View All Overdue Payments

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
