
export type CollectionReminderStatus =
  | 'Pending'
  | 'Sent'
  | 'Completed'
  | 'Cancelled'

export type CollectionReminderPriority =
  | 'Low'
  | 'Normal'
  | 'High'
  | 'Urgent'

export type CollectionReminderMethod =
  | 'Call'
  | 'SMS'
  | 'Email'
  | 'In Person'

export interface CollectionReminder {
  id: string
  reminderCode: string

  borrowerCode: string
  borrowerName: string
  contactNumber: string | null

  loanCode: string
  installmentCode: string

  reminderDate: string
  method: CollectionReminderMethod
  priority: CollectionReminderPriority

  status: CollectionReminderStatus

  message: string
  followUpNotes: string[]

  createdAt: string
  updatedAt: string
  completedAt: string | null
}

export interface CollectionReminderFormValues {
  borrowerCode: string
  loanCode: string
  installmentCode: string
  reminderDate: string
  method: CollectionReminderMethod
  priority: CollectionReminderPriority
  message: string
}
