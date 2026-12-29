
export type CollectionStatus =
  | 'Paid'
  | 'Partial'
  | 'Due Today'
  | 'Upcoming'
  | 'Delayed'
  | 'Settled Early'
  | 'Cancelled'

export type CollectionTab =
  | 'today'
  | 'upcoming'
  | 'delayed'
  | 'all'

export type CollectionSort =
  | 'oldest-due'
  | 'newest-due'
  | 'highest-balance'
  | 'borrower-asc'

export interface CollectionScheduleRecord {
  id: string
  installmentCode: string
  borrowerCode: string
  borrowerName: string
  contactNumber: string | null

  loanCode: string

  installmentNumber: number
  totalInstallments: number

  dueDate: string

  scheduledAmount: number
  creditedAmount: number
  remainingAmount: number

  advanceApplied: number

  status: CollectionStatus

  paymentMethod: string | null
}

export interface CollectionSummary {
  dueToday: number
  dueTodayCount: number

  upcoming: number
  upcomingCount: number

  overdue: number
  overdueCount: number

  collectedToday: number
  collectedTodayCount: number

  totalExpected: number
  totalCollected: number
  totalRemaining: number
}

export interface CollectionFilters {
  searchTerm: string
  sort: CollectionSort
  tab: CollectionTab
}

export interface CollectionWeekDay {
  date: string
  label: string
  dayNumber: number
  expectedAmount: number
  installmentCount: number
  isToday: boolean
}
