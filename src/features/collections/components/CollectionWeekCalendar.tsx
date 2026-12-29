
import { CalendarDays } from 'lucide-react'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

import {
  formatCollectionCurrency,
} from '../utils/collection-dashboard.utils'

import type {
  CollectionWeekDay,
} from '../types/collection.types'

interface CollectionWeekCalendarProps {
  days: CollectionWeekDay[]
  selectedDate: string
  onDateSelect: (date: string) => void
}

export default function CollectionWeekCalendar({
  days,
  selectedDate,
  onDateSelect,
}: CollectionWeekCalendarProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CalendarDays className="size-5 text-primary" />

          <div>
            <CardTitle className="text-base">
              Weekly Collection Calendar
            </CardTitle>

            <CardDescription>
              View expected collections by day.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {days.map((day) => {
            const selected =
              selectedDate === day.date

            return (
              <button
                key={day.date}
                type="button"
                onClick={() =>
                  onDateSelect(
                    selected ? '' : day.date,
                  )
                }
                aria-pressed={selected}
                className={[
                  'min-w-0 rounded-lg border p-3 text-left transition-colors',
                  'hover:border-primary hover:bg-primary/5',
                  selected
                    ? 'border-primary bg-primary/10 ring-1 ring-primary'
                    : 'border-border',
                  day.isToday
                    ? 'border-primary/50'
                    : '',
                ].join(' ')}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-muted-foreground">
                    {day.label}
                  </span>

                  {day.isToday && (
                    <span className="text-[10px] font-semibold text-primary">
                      TODAY
                    </span>
                  )}
                </div>

                <p className="mt-2 text-xl font-bold tabular-nums">
                  {day.dayNumber}
                </p>

                <p className="mt-2 break-words text-xs font-semibold tabular-nums">
                  {formatCollectionCurrency(
                    day.expectedAmount,
                  )}
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  {day.installmentCount} due
                </p>
              </button>
            )
          })}
        </div>

        {selectedDate && (
          <p className="mt-3 text-xs text-muted-foreground">
            Calendar filter active. Select the
            highlighted date again to clear it.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
