
import { Badge } from '@/components/ui/badge'

import { cn } from '@/lib/utils'

import type {
  BorrowerLoanStatus,
} from '../types/borrower.types'

interface BorrowerStatusBadgeProps {
  status: BorrowerLoanStatus
  className?: string
}

const statusStyles: Record<
  BorrowerLoanStatus,
  string
> = {
  'With Active Loans':
    'border-green-200 bg-green-50 text-green-700',

  'No Active Loans':
    'border-slate-200 bg-slate-50 text-slate-600',

  Archived:
    'border-amber-200 bg-amber-50 text-amber-700',
}

export default function BorrowerStatusBadge({
  status,
  className,
}: BorrowerStatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'whitespace-nowrap px-2.5 py-1 text-xs font-medium',
        statusStyles[status],
        className,
      )}
    >
      {status}
    </Badge>
  )
}
