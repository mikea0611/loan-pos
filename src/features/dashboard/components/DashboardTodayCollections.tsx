import type { DateFormat } from '@/features/settings/types/settings.types'

import {
  CalendarDays,
  CalendarCheck,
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

import {
  formatCurrency,
  formatDate,
} from '@/utils/formatters'

import {
  calculateScheduleTotals,
} from '@/utils/collection-schedule'

import type {
  DashboardCollection,
} from '../types/dashboard.types'

interface DashboardTodayCollectionsProps {
  dateFormat?: DateFormat
  collections: DashboardCollection[]
  asOfDate: string
  creditedLabel?: string
}

const DISPLAY_LIMIT = 5

export default function DashboardTodayCollections({
  collections,
  asOfDate,
  dateFormat,
  creditedLabel = 'Collected Today',
}: DashboardTodayCollectionsProps) {
  const todayCollections = collections.filter(
    (collection) =>
      collection.dueDate === asOfDate &&
      collection.status !== 'Cancelled' &&
      collection.status !== 'Closed by Settlement',
  )

  const totals = calculateScheduleTotals(
    todayCollections,
  )

  const sortedCollections = [
    ...todayCollections,
  ].sort((a, b) => {
    const remainingDifference =
      Number(b.remainingAmount > 0) -
      Number(a.remainingAmount > 0)

    return (
      remainingDifference ||
      a.borrowerName.localeCompare(b.borrowerName)
    )
  })

  const visibleCollections =
    sortedCollections.slice(0, DISPLAY_LIMIT)

  return (
    <section
      aria-labelledby="today-collections-heading"
      className="min-w-0"
    >
      <Card className="h-full shadow-sm">

        {/* Header */}
        <CardHeader>
          <div className="flex items-start justify-between gap-3">

            <div className="space-y-1.5">
              <CardTitle
                id="today-collections-heading"
                className="text-lg font-semibold"
              >
                Today's Collections
              </CardTitle>

              <CardDescription>
                {formatDate(asOfDate, dateFormat)}
              </CardDescription>
            </div>

            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
              <CalendarDays
                className="size-5"
                aria-hidden="true"
              />
            </div>

          </div>
        </CardHeader>

        <CardContent className="space-y-5">

          {/* Daily Collection Summary */}
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">

            <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">
                Expected Today
              </p>

              <p className="break-words text-lg font-semibold tabular-nums">
                {formatCurrency(totals.expected)}
              </p>
            </div>

            <div className="space-y-2 rounded-lg border border-green-200 bg-green-50 p-3">
              <p className="text-xs text-green-700">
                {creditedLabel}
              </p>

              <p className="break-words text-lg font-semibold text-green-700 tabular-nums">
                {formatCurrency(totals.collected)}
              </p>
            </div>

            <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">
                Remaining Today
              </p>

              <p className="break-words text-lg font-semibold tabular-nums">
                {formatCurrency(totals.remaining)}
              </p>
            </div>

          </div>

          {/* Collection List */}
          {todayCollections.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="No payments due today"
              description="There are no scheduled installments for this date."
            />
          ) : (
            <div className="space-y-3">

              {visibleCollections.map(
                (collection) => (
                  <DashboardCollectionItem
                    key={collection.id}
                    collection={collection}
                    asOfDate={asOfDate}
                    dateFormat={dateFormat}
                  />
                ),
              )}

              {todayCollections.length >
                DISPLAY_LIMIT && (
                <p className="text-center text-xs text-muted-foreground">
                  Showing {DISPLAY_LIMIT} of{' '}
                  {todayCollections.length}{' '}
                  scheduled installments.
                </p>
              )}

            </div>
          )}

          <p className="text-xs leading-relaxed text-muted-foreground">
            Collected Today refers to amounts
            credited toward installments due today,
            not all cash received today.
          </p>

          <Separator />

          {/* View Full Schedule */}
          <Link
            to="/collections?tab=today"
            className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            View Collection Schedule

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
