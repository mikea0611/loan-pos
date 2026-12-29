
import {
  CalendarCheck,
  CalendarClock,
  AlertTriangle,
  Wallet,
} from 'lucide-react'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

import {
  formatCollectionCurrency,
} from '../utils/collection-dashboard.utils'

import type {
  CollectionSummary,
} from '../types/collection.types'

interface CollectionSummaryCardsProps {
  summary: CollectionSummary
}

export default function CollectionSummaryCards({
  summary,
}: CollectionSummaryCardsProps) {
  const cards = [
    {
      title: 'Due Today',
      amount: summary.dueToday,
      count: summary.dueTodayCount,
      icon: CalendarCheck,
      color: 'text-primary',
      background: 'bg-primary/10',
    },
    {
      title: 'Upcoming Collections',
      amount: summary.upcoming,
      count: summary.upcomingCount,
      icon: CalendarClock,
      color: 'text-blue-600',
      background: 'bg-blue-500/10',
    },
    {
      title: 'Overdue Collections',
      amount: summary.overdue,
      count: summary.overdueCount,
      icon: AlertTriangle,
      color: 'text-destructive',
      background: 'bg-destructive/10',
    },
    {
      title: 'Collected Today',
      amount: summary.collectedToday,
      count: summary.collectedTodayCount,
      icon: Wallet,
      color: 'text-emerald-600',
      background: 'bg-emerald-500/10',
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon

        return (
          <Card key={card.title}>
            <CardContent className="flex items-start justify-between gap-3 p-5">
              <div className="min-w-0 space-y-2">
                <p className="text-sm text-muted-foreground">
                  {card.title}
                </p>

                <p className="break-words text-xl font-bold tabular-nums sm:text-2xl">
                  {formatCollectionCurrency(card.amount)}
                </p>

                <p className="text-xs text-muted-foreground">
                  {card.count} installment
                  {card.count === 1 ? '' : 's'}
                </p>
              </div>

              <div className={`rounded-lg p-3 ${card.background}`}>
                <Icon
                  className={`size-5 ${card.color}`}
                  aria-hidden="true"
                />
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
