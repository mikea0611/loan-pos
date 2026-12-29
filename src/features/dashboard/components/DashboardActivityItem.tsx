import type { DateFormat } from '@/features/settings/types/settings.types'

import {
  UserRoundPlus,
  FileText,
  Wallet,
  ReceiptText,
  Settings,
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

import {
  formatDateTime,
} from '@/utils/formatters'

import type {
  ActivityType,
  DashboardActivity,
} from '../types/dashboard.types'

interface DashboardActivityItemProps {
  dateFormat?: DateFormat
  activity: DashboardActivity
}

interface ActivityStyle {
  icon: LucideIcon
  className: string
}

const activityStyles: Record<
  ActivityType,
  ActivityStyle
> = {
  Borrower: {
    icon: UserRoundPlus,
    className: 'bg-blue-100 text-blue-700',
  },

  Loan: {
    icon: FileText,
    className: 'bg-green-100 text-green-700',
  },

  Payment: {
    icon: Wallet,
    className: 'bg-green-100 text-green-700',
  },

  Financial: {
    icon: ReceiptText,
    className: 'bg-amber-100 text-amber-700',
  },

  System: {
    icon: Settings,
    className: 'bg-slate-100 text-slate-600',
  },
}

export default function DashboardActivityItem({
  activity,
  dateFormat,
}: DashboardActivityItemProps) {
  const style = activityStyles[activity.type]

  const Icon = style.icon

  return (
    <li className="flex items-start gap-3 py-4">

      {/* Activity Icon */}
      <div
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-lg',
          style.className,
        )}
      >
        <Icon
          className="size-5"
          aria-hidden="true"
        />
      </div>

      {/* Activity Details */}
      <div className="min-w-0 flex-1 space-y-1.5">

        <div className="flex flex-wrap items-center justify-between gap-2">

          <p className="break-words text-sm font-semibold">
            {activity.title}
          </p>

          <span className="rounded-md bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground">
            {activity.type}
          </span>

        </div>

        <p className="break-words text-sm leading-relaxed text-muted-foreground">
          {activity.description}
        </p>

        <time
          dateTime={activity.timestamp}
          className="block text-xs text-muted-foreground"
        >
          {formatDateTime(activity.timestamp, dateFormat)}
        </time>

      </div>

    </li>
  )
}
