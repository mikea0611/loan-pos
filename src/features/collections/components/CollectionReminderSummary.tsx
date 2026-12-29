
import {
  Bell,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

import type {
  CollectionReminder,
} from '../types/collection-reminder.types'

import {
  getReminderSummary,
} from '../utils/collection-reminder.utils'

interface CollectionReminderSummaryProps {
  reminders: CollectionReminder[]
  today: string
}

export default function CollectionReminderSummary({
  reminders,
  today,
}: CollectionReminderSummaryProps) {
  const summary = getReminderSummary(
    reminders,
    today,
  )

  const cards = [
    {
      title: 'Total Reminders',
      value: summary.total,
      icon: Bell,
      style: 'text-primary bg-primary/10',
    },
    {
      title: 'Pending',
      value: summary.pending,
      icon: Clock,
      style: 'text-blue-600 bg-blue-500/10',
    },
    {
      title: 'Completed',
      value: summary.completed,
      icon: CheckCircle2,
      style: 'text-emerald-600 bg-emerald-500/10',
    },
    {
      title: 'Overdue Follow-ups',
      value: summary.overdue,
      icon: AlertTriangle,
      style: 'text-destructive bg-destructive/10',
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon

        return (
          <Card key={card.title}>
            <CardContent className="flex items-center justify-between gap-3 p-5">
              <div>
                <p className="text-sm text-muted-foreground">
                  {card.title}
                </p>

                <p className="mt-2 text-2xl font-bold tabular-nums">
                  {card.value}
                </p>
              </div>

              <div className={`rounded-lg p-3 ${card.style}`}>
                <Icon className="size-5" />
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
