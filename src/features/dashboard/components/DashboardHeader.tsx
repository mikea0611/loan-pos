
import { CalendarDays } from 'lucide-react'

import PageHeader from '@/components/shared/PageHeader'
import { formatDate } from '@/utils/formatters'

interface DashboardHeaderProps {
  asOfDate: string
}

export default function DashboardHeader({
  asOfDate,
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

          <span>{formatDate(asOfDate)}</span>
        </div>
      }
    />
  )
}
