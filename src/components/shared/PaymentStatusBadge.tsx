
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export type PaymentStatus =
  | 'Paid'
  | 'Upcoming'
  | 'Due Today'
  | 'Partial'
  | 'Delayed'
  | 'Overdue–Partial'
  | 'Closed by Settlement'
  | 'Cancelled'

interface PaymentStatusBadgeProps {
  status: PaymentStatus
  className?: string
}

const statusStyles: Record<PaymentStatus, string> = {
  Paid: 'border-green-200 bg-green-100 text-green-700',

  Upcoming:
    'border-slate-200 bg-slate-100 text-slate-600',

  'Due Today':
    'border-amber-200 bg-amber-100 text-amber-700',

  Partial:
    'border-blue-200 bg-blue-100 text-blue-700',

  Delayed:
    'border-red-200 bg-red-100 text-red-700',

  'Overdue–Partial':
    'border-red-200 bg-red-100 text-red-700',

  'Closed by Settlement':
    'border-green-200 bg-green-100 text-green-700',

  Cancelled:
    'border-slate-200 bg-slate-100 text-slate-600',
}

export default function PaymentStatusBadge({
  status,
  className,
}: PaymentStatusBadgeProps) {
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
