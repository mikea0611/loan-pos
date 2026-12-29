
import { useState } from 'react'

import { toast } from 'sonner'
import { Bell } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import {
  useBorrowers,
} from '../../borrowers/hooks/useBorrowers'

import {
  usePayments,
} from '../../payments/hooks/usePayments'

import type {
  CollectionReminder,
  CollectionReminderFormValues,
} from '../types/collection-reminder.types'

interface CollectionReminderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (reminder: CollectionReminder) => void
}

function today(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())

  const year = parts.find(
    (part) => part.type === 'year',
  )?.value

  const month = parts.find(
    (part) => part.type === 'month',
  )?.value

  const day = parts.find(
    (part) => part.type === 'day',
  )?.value

  return `${year}-${month}-${day}`
}

export default function CollectionReminderDialog({
  open,
  onOpenChange,
  onSave,
}: CollectionReminderDialogProps) {
  const { borrowers } = useBorrowers()
  const { schedules } = usePayments()

  const [values, setValues] =
    useState<CollectionReminderFormValues>({
      borrowerCode: '',
      loanCode: '',
      installmentCode: '',
      reminderDate: today(),
      method: 'Call',
      priority: 'Normal',
      message: '',
    })

  const selectedBorrower = borrowers.find(
    (record) =>
      record.borrowerCode === values.borrowerCode,
  )

  const loans = schedules.filter(
    (record) =>
      record.borrowerCode === values.borrowerCode &&
      record.remainingAmount > 0,
  )

  const selectedLoanSchedules = loans.filter(
    (record) =>
      record.loanCode === values.loanCode,
  )

  function update<K extends keyof CollectionReminderFormValues>(
    key: K,
    value: CollectionReminderFormValues[K],
  ) {
    setValues((current) => ({
      ...current,
      [key]: value,
    }))
  }

  function handleSave() {
    if (
      !values.borrowerCode ||
      !values.loanCode ||
      !values.installmentCode ||
      !values.reminderDate ||
      !values.message.trim()
    ) {
      toast.error('Complete all required reminder fields.')
      return
    }

    const borrower = borrowers.find(
      (record) =>
        record.borrowerCode === values.borrowerCode,
    )

    const installment = schedules.find(
      (record) =>
        record.installmentCode === values.installmentCode &&
        record.loanCode === values.loanCode &&
        record.borrowerCode === values.borrowerCode,
    )

    if (!borrower || !installment) {
      toast.error('Invalid borrower or installment.')
      return
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(values.reminderDate) ||
      Number.isNaN(
        new Date(`${values.reminderDate}T00:00:00Z`).getTime(),
      )
    ) {
      toast.error('Enter a valid reminder date.')
      return
    }

    const now = new Date().toISOString()

    const reminder: CollectionReminder = {
      id: crypto.randomUUID(),

      reminderCode:
        `REM-${Date.now()}`,

      borrowerCode: borrower.borrowerCode,
      borrowerName: borrower.fullName,
      contactNumber: borrower.contactNumber,

      loanCode: values.loanCode,
      installmentCode: values.installmentCode,

      reminderDate: values.reminderDate,
      method: values.method,
      priority: values.priority,

      status: 'Pending',

      message: values.message.trim(),
      followUpNotes: [],

      createdAt: now,
      updatedAt: now,
      completedAt: null,
    }

    onSave(reminder)

    toast.success('Collection reminder created.')

    setValues({
      borrowerCode: '',
      loanCode: '',
      installmentCode: '',
      reminderDate: today(),
      method: 'Call',
      priority: 'Normal',
      message: '',
    })

    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell className="size-5 text-primary" />
            Create Collection Reminder
          </DialogTitle>

          <DialogDescription>
            Schedule a borrower follow-up for an outstanding installment.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Borrower *</Label>

            <Select
              value={values.borrowerCode}
              onValueChange={(value) =>
                setValues((current) => ({
                  ...current,
                  borrowerCode: value,
                  loanCode: '',
                  installmentCode: '',
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select borrower" />
              </SelectTrigger>

              <SelectContent>
                {borrowers
                  .filter((borrower) => borrower.status === 'Active')
                  .map((borrower) => (
                    <SelectItem
                      key={borrower.borrowerCode}
                      value={borrower.borrowerCode}
                    >
                      {borrower.fullName}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Loan Account *</Label>

            <Select
              value={values.loanCode}
              disabled={!values.borrowerCode}
              onValueChange={(value) =>
                setValues((current) => ({
                  ...current,
                  loanCode: value,
                  installmentCode: '',
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select loan" />
              </SelectTrigger>

              <SelectContent>
                {[...new Set(
                  loans.map((record) => record.loanCode),
                )].map((loanCode) => (
                  <SelectItem
                    key={loanCode}
                    value={loanCode}
                  >
                    {loanCode}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Installment *</Label>

            <Select
              value={values.installmentCode}
              disabled={!values.loanCode}
              onValueChange={(value) =>
                update('installmentCode', value)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select installment" />
              </SelectTrigger>

              <SelectContent>
                {selectedLoanSchedules.map((record) => (
                  <SelectItem
                    key={record.installmentCode}
                    value={record.installmentCode}
                  >
                    {record.installmentCode}
                    {' — '}
                    PHP {record.remainingAmount.toFixed(2)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reminder-date">
              Reminder Date *
            </Label>

            <Input
              id="reminder-date"
              type="date"
              value={values.reminderDate}
              onChange={(event) =>
                update('reminderDate', event.target.value)
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Contact Method</Label>

              <Select
                value={values.method}
                onValueChange={(value) =>
                  update(
                    'method',
                    value as CollectionReminderFormValues['method'],
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="Call">Call</SelectItem>
                  <SelectItem value="SMS">SMS</SelectItem>
                  <SelectItem value="Email">Email</SelectItem>
                  <SelectItem value="In Person">
                    In Person
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Priority</Label>

              <Select
                value={values.priority}
                onValueChange={(value) =>
                  update(
                    'priority',
                    value as CollectionReminderFormValues['priority'],
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="Low">Low</SelectItem>
                  <SelectItem value="Normal">Normal</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                  <SelectItem value="Urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reminder-message">
              Reminder Message *
            </Label>

            <Textarea
              id="reminder-message"
              rows={4}
              value={values.message}
              onChange={(event) =>
                update('message', event.target.value)
              }
              placeholder="Enter the reminder message or follow-up instructions..."
              maxLength={1000}
            />
          </div>

          {selectedBorrower && (
            <p className="text-xs text-muted-foreground">
              Contact: {selectedBorrower.contactNumber || 'Not provided'}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>

          <Button
            type="button"
            onClick={handleSave}
          >
            Create Reminder
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
