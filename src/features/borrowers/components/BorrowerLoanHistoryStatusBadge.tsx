
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

import type {
  BorrowerLoanHistoryStatus,
} from '../types/borrower.types'

interface BorrowerLoanHistoryStatusBadgeProps {
  status: BorrowerLoanHistoryStatus
}

const statusStyles: Record<
  BorrowerLoanHistoryStatus,
  string
> = {
  Active:
    'border-green-200 bg-green-50 text-green-700',

  Overdue:
    'border-red-200 bg-red-50 text-red-700',

  Completed:
    'border-green-200 bg-green-50 text-green-700',

  'Settled Early':
    'border-blue-200 bg-blue-50 text-blue-700',

  Cancelled:
    'border-slate-200 bg-slate-100 text-slate-600',
}

export default function BorrowerLoanHistoryStatusBadge({
  status,
}: BorrowerLoanHistoryStatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'whitespace-nowrap px-2.5 py-1 text-xs font-medium',
        statusStyles[status],
      )}
    >
      {status}
    </Badge>
  )
}
