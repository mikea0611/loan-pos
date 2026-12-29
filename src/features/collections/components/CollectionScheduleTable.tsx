
import {
  CalendarClock,
  Eye,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import type {
  CollectionScheduleRecord,
} from '../types/collection.types'

import {
  formatCollectionCurrency,
  formatCollectionDate,
  getCollectionStatus,
} from '../utils/collection-dashboard.utils'

interface CollectionScheduleTableProps {
  records: CollectionScheduleRecord[]
  today: string
  onViewDetails: (record: CollectionScheduleRecord) => void
}

function getStatusVariant(
  status: CollectionScheduleRecord['status'],
) {
  switch (status) {
    case 'Paid':
    case 'Settled Early':
      return 'success'

    case 'Delayed':
      return 'destructive'

    case 'Due Today':
      return 'default'

    case 'Upcoming':
    case 'Partial':
      return 'secondary'

    case 'Cancelled':
      return 'outline'
  }
}

export default function CollectionScheduleTable({
  records,
  today,
  onViewDetails,
}: CollectionScheduleTableProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">
            Installment Collection Schedule
          </CardTitle>

          <Badge variant="outline">
            {records.length} records
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        {records.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <CalendarClock className="size-9 text-muted-foreground" />

            <p className="font-medium">
              No collection schedules found
            </p>

            <p className="text-sm text-muted-foreground">
              Try changing the selected tab,
              calendar date or search term.
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <Table className="min-w-[950px]">
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Borrower</TableHead>
                  <TableHead>Loan Reference</TableHead>
                  <TableHead>Installment</TableHead>
                  <TableHead>Due Date</TableHead>

                  <TableHead className="text-right">
                    Scheduled
                  </TableHead>

                  <TableHead className="text-right">
                    Credited
                  </TableHead>

                  <TableHead className="text-right">
                    Remaining
                  </TableHead>

                  <TableHead>Status</TableHead>

                  <TableHead className="text-right">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {records.map((record) => {
                  const status = getCollectionStatus(
                    record,
                    today,
                  )

                  return (
                    <TableRow key={record.id}>
                      <TableCell>
                        <div className="space-y-1">
                          <p className="font-medium">
                            {record.borrowerName}
                          </p>

                          <p className="text-xs text-muted-foreground">
                            {record.borrowerCode}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell>
                        {record.loanCode}
                      </TableCell>

                      <TableCell>
                        {record.installmentNumber}
                        {' / '}
                        {record.totalInstallments}
                      </TableCell>

                      <TableCell className="whitespace-nowrap">
                        {formatCollectionDate(
                          record.dueDate,
                        )}
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        {formatCollectionCurrency(
                          record.scheduledAmount,
                        )}
                      </TableCell>

                      <TableCell className="text-right tabular-nums">
                        {formatCollectionCurrency(
                          record.creditedAmount,
                        )}
                      </TableCell>

                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatCollectionCurrency(
                          record.remainingAmount,
                        )}
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant={
                            getStatusVariant(status) as
                              | 'default'
                              | 'secondary'
                              | 'destructive'
                              | 'outline'
                          }
                        >
                          {status}
                        </Badge>
                      </TableCell>

                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            onViewDetails(record)
                          }
                        >
                          <Eye className="mr-1 size-4" />
                          Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
