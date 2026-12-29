
import {
  CalendarDays,
  Check,
  Send,
  X,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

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
  CollectionReminder,
} from '../types/collection-reminder.types'

interface CollectionRemindersTableProps {
  reminders: CollectionReminder[]
  onStatusChange: (
    id: string,
    status: CollectionReminder['status'],
  ) => void
  onAddNote: (reminder: CollectionReminder) => void
}

export default function CollectionRemindersTable({
  reminders,
  onStatusChange,
  onAddNote,
}: CollectionRemindersTableProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">
            Collection Reminders
          </CardTitle>

          <Badge variant="outline">
            {reminders.length} records
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        {reminders.length === 0 ? (
          <div className="py-12 text-center">
            <CalendarDays className="mx-auto mb-3 size-9 text-muted-foreground" />

            <p className="font-medium">
              No reminders found
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Create a reminder to begin tracking borrower follow-ups.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="min-w-[950px]">
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Borrower</TableHead>
                  <TableHead>Loan</TableHead>
                  <TableHead>Installment</TableHead>
                  <TableHead>Reminder Date</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {reminders.map((reminder) => (
                  <TableRow key={reminder.id}>
                    <TableCell>
                      <p className="font-medium">
                        {reminder.borrowerName}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        {reminder.borrowerCode}
                      </p>
                    </TableCell>

                    <TableCell>
                      {reminder.loanCode}
                    </TableCell>

                    <TableCell>
                      {reminder.installmentCode}
                    </TableCell>

                    <TableCell>
                      {reminder.reminderDate}
                    </TableCell>

                    <TableCell>
                      {reminder.method}
                    </TableCell>

                    <TableCell>
                      <Badge
                        variant={
                          reminder.priority === 'Urgent'
                            ? 'destructive'
                            : reminder.priority === 'High'
                              ? 'secondary'
                              : 'outline'
                        }
                      >
                        {reminder.priority}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      <Badge
                        variant={
                          reminder.status === 'Completed'
                            ? 'secondary'
                            : reminder.status === 'Cancelled'
                              ? 'outline'
                              : reminder.status === 'Pending'
                                ? 'default'
                                : 'secondary'
                        }
                      >
                        {reminder.status}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-1">
                        {reminder.status === 'Pending' && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Mark as sent"
                            onClick={() =>
                              onStatusChange(
                                reminder.id,
                                'Sent',
                              )
                            }
                          >
                            <Send className="size-4" />
                          </Button>
                        )}

                        {(reminder.status === 'Sent' ||
                          reminder.status === 'Pending') && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Complete reminder"
                            onClick={() =>
                              onStatusChange(
                                reminder.id,
                                'Completed',
                              )
                            }
                          >
                            <Check className="size-4" />
                          </Button>
                        )}

                        {reminder.status !== 'Completed' &&
                          reminder.status !== 'Cancelled' && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              title="Add follow-up note"
                              onClick={() =>
                                onAddNote(reminder)
                              }
                            >
                              <CalendarDays className="size-4" />
                            </Button>
                          )}

                        {reminder.status !== 'Completed' &&
                          reminder.status !== 'Cancelled' && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              title="Cancel reminder"
                              onClick={() =>
                                onStatusChange(
                                  reminder.id,
                                  'Cancelled',
                                )
                              }
                            >
                              <X className="size-4" />
                            </Button>
                          )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
