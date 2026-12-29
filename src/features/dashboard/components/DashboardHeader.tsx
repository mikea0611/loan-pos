import type { DateFormat } from '@/features/settings/types/settings.types'

import { CalendarDays } from 'lucide-react'

import PageHeader from '@/components/shared/PageHeader'
import { formatDate } from '@/utils/formatters'

interface DashboardHeaderProps {
  dateFormat?: DateFormat
  asOfDate: string
}

export default function DashboardHeader({
  asOfDate,
  dateFormat,
}: DashboardHeaderProps) {
  return (
    <PageHeader
      title="Dashboard"
      description="Monitor your lending business and financial performance."
      actions={
        <div className="inline-flex items-center gap-2 rounded-lg border bg-card px-4 py-2.5 text-sm text-muted-foreground">
          <CalendarDays
            className="size-4"
            aria-hidden="true"
          />

          <span>{formatDate(asOfDate, dateFormat)}</span>
        </div>
      }
    />
  )
}
