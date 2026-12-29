
import type {
  CollectionReminder,
  CollectionReminderStatus,
} from '../types/collection-reminder.types'

export function filterReminders(
  reminders: CollectionReminder[],
  status: CollectionReminderStatus | 'all',
  searchTerm: string,
): CollectionReminder[] {
  const query = searchTerm
    .trim()
    .toLocaleLowerCase('en-PH')

  return reminders.filter((reminder) => {
    const matchesStatus =
      status === 'all' ||
      reminder.status === status

    const matchesSearch = [
      reminder.reminderCode,
      reminder.borrowerName,
      reminder.borrowerCode,
      reminder.loanCode,
      reminder.installmentCode,
    ].some((value) =>
      value.toLocaleLowerCase('en-PH').includes(query),
    )

    return matchesStatus && matchesSearch
  })
}

export function sortReminders(
  reminders: CollectionReminder[],
): CollectionReminder[] {
  const priorityOrder = {
    Urgent: 0,
    High: 1,
    Normal: 2,
    Low: 3,
  }

  return [...reminders].sort((a, b) => {
    const priorityDifference =
      priorityOrder[a.priority] -
      priorityOrder[b.priority]

    if (priorityDifference !== 0) {
      return priorityDifference
    }

    return a.reminderDate.localeCompare(b.reminderDate)
  })
}

export function getReminderSummary(
  reminders: CollectionReminder[],
  today: string,
) {
  const pending = reminders.filter(
    (reminder) => reminder.status === 'Pending',
  )

  const sent = reminders.filter(
    (reminder) => reminder.status === 'Sent',
  )

  const completed = reminders.filter(
    (reminder) => reminder.status === 'Completed',
  )

  const overdue = pending.filter(
    (reminder) => reminder.reminderDate < today,
  )

  return {
    total: reminders.length,
    pending: pending.length,
    sent: sent.length,
    completed: completed.length,
    overdue: overdue.length,
    cancelled: reminders.filter(
      (reminder) => reminder.status === 'Cancelled',
    ).length,
  }
}

export function validateReminderDate(
  value: string,
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const date = new Date(`${value}T00:00:00Z`)

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  )
}

export function getReminderToday(): string {
  const parts = new Intl.DateTimeFormat(
    'en-CA',
    {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    },
  ).formatToParts(new Date())

  const year = parts.find(
    (part) => part.type === 'year',
  )?.value

  const month = parts.find(
    (part) => part.type === 'month',
  )?.value

  const day = parts.find(
    (part) => part.type === 'day',
  )?.value

  if (!year || !month || !day) {
    throw new Error('Unable to determine Philippine date.')
  }

  return `${year}-${month}-${day}`
}
