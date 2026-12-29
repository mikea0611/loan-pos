
import {
  History,
  Pencil,
  Archive,
  ArchiveRestore,
} from 'lucide-react'

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card'

import EmptyState
  from '@/components/shared/EmptyState'

import {
  formatDateTime,
} from '@/utils/formatters'

import type {
  BorrowerProfile,
} from '../types/borrower.types'

interface BorrowerManagementHistoryProps {
  borrower: BorrowerProfile
}

export default function BorrowerManagementHistory({
  borrower,
}: BorrowerManagementHistoryProps) {
  const history =
    borrower.managementHistory ?? []

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="size-5 text-primary" />
          Borrower Activity History
        </CardTitle>
      </CardHeader>

      <CardContent>
        {history.length === 0 ? (
          <EmptyState
            icon={History}
            title="No management activity"
            description="Borrower edits, archive actions and restorations will appear here."
          />
        ) : (
          <div className="divide-y">
            {history.map((event) => {
              const Icon =
                event.action === 'Archived'
                  ? Archive
                  : event.action === 'Restored'
                    ? ArchiveRestore
                    : Pencil

              return (
                <div
                  key={event.id}
                  className="flex items-start gap-3 py-4 first:pt-0 last:pb-0"
                >
                  <div className="rounded-md bg-primary/10 p-2">
                    <Icon className="size-4 text-primary" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-medium">
                      Borrower {event.action.toLowerCase()}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(event.occurredAt)}
                    </p>

                    {event.reason && (
                      <p className="whitespace-pre-wrap break-words text-sm">
                        Reason: {event.reason}
                      </p>
                    )}

                    {event.action === 'Edited' && (
                      <p className="text-xs text-muted-foreground">
                        Personal information or
                        document attachments updated.
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
