import type { DateFormat } from '@/features/settings/types/settings.types'

import {
  History,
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

import DashboardActivityItem from './DashboardActivityItem'

import type {
  DashboardActivity,
} from '../types/dashboard.types'

interface DashboardRecentActivityProps {
  dateFormat?: DateFormat
  activities: DashboardActivity[]
}

const DISPLAY_LIMIT = 5

export default function DashboardRecentActivity({
  activities,
  dateFormat,
}: DashboardRecentActivityProps) {
  const sortedActivities = [...activities].sort(
    (a, b) =>
      new Date(b.timestamp).getTime() -
      new Date(a.timestamp).getTime(),
  )

  const recentActivities =
    sortedActivities.slice(0, DISPLAY_LIMIT)

  return (
    <section
      aria-labelledby="recent-activity-heading"
      className="min-w-0"
    >
      <Card className="shadow-sm">

        {/* Section Header */}
        <CardHeader>
          <div className="flex items-start justify-between gap-3">

            <div className="space-y-1.5">
              <CardTitle
                id="recent-activity-heading"
                className="text-lg font-semibold"
              >
                Recent Activity
              </CardTitle>

              <CardDescription>
                Latest business transactions
                and updates.
              </CardDescription>
            </div>

            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
              <History
                className="size-5"
                aria-hidden="true"
              />
            </div>

          </div>
        </CardHeader>

        <CardContent className="space-y-4">

          {/* Activity List */}
          {recentActivities.length > 0 ? (
            <ul className="divide-y divide-border">
              {recentActivities.map((activity) => (
                <DashboardActivityItem
                  key={activity.id}
                  activity={activity}
                  dateFormat={dateFormat}
                />
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={History}
              title="No recent activity"
              description="Business transactions and system updates will appear here."
            />
          )}

          {activities.length > DISPLAY_LIMIT && (
            <p className="text-center text-xs text-muted-foreground">
              Showing the {DISPLAY_LIMIT} most
              recent activities.
            </p>
          )}

          <Separator />

          {/* Activity History Navigation */}
          <Link
            to="/settings?tab=activity-history"
            className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            View Activity History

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
