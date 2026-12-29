
import { CalendarDays, Eye } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

import type {
  CollectionScheduleRecord,
} from '../types/collection.types'

import {
  formatCollectionCurrency,
  formatCollectionDate,
  getCollectionStatus,
} from '../utils/collection-dashboard.utils'

interface CollectionMobileCardProps {
  record: CollectionScheduleRecord
  today: string
  onViewDetails: (record: CollectionScheduleRecord) => void
}

export default function CollectionMobileCard({
  record,
  today,
  onViewDetails,
}: CollectionMobileCardProps) {
  const status = getCollectionStatus(
    record,
    today,
  )

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="break-words font-semibold">
              {record.borrowerName}
            </p>

            <p className="text-xs text-muted-foreground">
              {record.borrowerCode}
            </p>
          </div>

          <Badge
            variant={
              status === 'Delayed'
                ? 'destructive'
                : status === 'Due Today'
                  ? 'default'
                  : 'secondary'
            }
          >
            {status}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-muted-foreground">
              Loan Reference
            </p>

            <p className="text-sm font-medium">
              {record.loanCode}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">
              Installment
            </p>

            <p className="text-sm font-medium">
              {record.installmentNumber}
              {' / '}
              {record.totalInstallments}
            </p>
          </div>

          <div>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarDays className="size-3" />
              Due Date
            </p>

            <p className="text-sm font-medium">
              {formatCollectionDate(record.dueDate)}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">
              Credited
            </p>

            <p className="text-sm font-medium tabular-nums">
              {formatCollectionCurrency(
                record.creditedAmount,
              )}
            </p>
          </div>
        </div>

        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground">
            Remaining Balance
          </p>

          <p className="text-xl font-bold tabular-nums">
            {formatCollectionCurrency(
              record.remainingAmount,
            )}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() =>
            onViewDetails(record)
          }
        >
          <Eye className="mr-2 size-4" />
          View Details
        </Button>
      </CardContent>
    </Card>
  )
}
