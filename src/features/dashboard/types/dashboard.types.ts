import type { PaymentStatus } from '@/components/shared/PaymentStatusBadge'

export type { PaymentStatus }

export type DashboardPeriod =
  | 'This Week'
  | 'This Month'
  | 'This Year'
  | 'All Time'

export interface DashboardSummary {
  availableFunds: number
  activeLoans: number
  outstandingReceivables: number
  totalCollections: number
  actualNetProfit: number
  projectedNetProfit: number
}

export interface CapitalRecoverySummary {
  totalInvestedCapital: number
  netContributedCapital: number
  availableFunds: number
  principalRecovered: number
}

export interface CollectionChartPoint {
  label: string
  expected: number
  actual: number
}

export interface DashboardCollection {
  id: string
  borrowerName: string
  loanCode: string
  dueDate: string
  scheduledAmount: number
  creditedAmount: number
  remainingAmount: number
  status: PaymentStatus
}

export type ActivityType =
  | 'Borrower'
  | 'Loan'
  | 'Payment'
  | 'Financial'
  | 'System'

export interface DashboardActivity {
  id: string
  type: ActivityType
  title: string
  description: string
  timestamp: string
}

export interface DashboardWarning {
  id: string
  severity: 'warning' | 'error' | 'info'
  title: string
  description: string
  actionPath?: string
}

export interface DashboardData {
  asOfDate: string
  summary: DashboardSummary
  capitalRecovery: CapitalRecoverySummary
  collectionChart: Record<
    DashboardPeriod,
    CollectionChartPoint[]
  >
  todayCollections: DashboardCollection[]
  overdueCollections: DashboardCollection[]
  recentActivity: DashboardActivity[]
  warnings: DashboardWarning[]
}
