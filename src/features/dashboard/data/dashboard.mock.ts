
import type { DashboardData } from '../types/dashboard.types'

export const dashboardMockData: DashboardData = {
  asOfDate: '2026-12-27',

  summary: {
    availableFunds: 2100,
    activeLoans: 2,
    outstandingReceivables: 23800,
    totalCollections: 2200,
    actualNetProfit: 400,
    projectedNetProfit: 5900,
  },

  capitalRecovery: {
    totalInvestedCapital: 20000,
    netContributedCapital: 20000,
    availableFunds: 2100,
    principalRecovered: 1668,
  },

 
collectionChart: {
  'This Week': [
    { label: 'Mon', expected: 0, actual: 0 },
    { label: 'Tue', expected: 1084, actual: 0 },
    { label: 'Wed', expected: 0, actual: 0 },
    { label: 'Thu', expected: 0, actual: 0 },
    { label: 'Fri', expected: 0, actual: 0 },
    { label: 'Sat', expected: 0, actual: 0 },
    { label: 'Sun', expected: 0, actual: 0 },
  ],

  'This Month': [
    { label: 'Week 1', expected: 0, actual: 0 },
    { label: 'Week 2', expected: 1084, actual: 1084 },
    { label: 'Week 3', expected: 1084, actual: 1084 },
    { label: 'Week 4', expected: 1084, actual: 0 },
    { label: 'Week 5', expected: 2168, actual: 0 },
  ],

  'This Year': [
    { label: 'Jan', expected: 0, actual: 0 },
    { label: 'Feb', expected: 0, actual: 0 },
    { label: 'Mar', expected: 0, actual: 0 },
    { label: 'Apr', expected: 0, actual: 0 },
    { label: 'May', expected: 0, actual: 0 },
    { label: 'Jun', expected: 0, actual: 0 },
    { label: 'Jul', expected: 0, actual: 0 },
    { label: 'Aug', expected: 0, actual: 0 },
    { label: 'Sep', expected: 0, actual: 0 },
    { label: 'Oct', expected: 0, actual: 0 },
    { label: 'Nov', expected: 0, actual: 0 },
    { label: 'Dec', expected: 5420, actual: 2168 },
  ],

  'All Time': [
    { label: 'Dec 2026', expected: 5420, actual: 2168 },
    { label: 'Jan 2027', expected: 8672, actual: 0 },
    { label: 'Feb 2027', expected: 8664, actual: 0 },
    { label: 'Mar 2027', expected: 3244, actual: 0 },
  ],
},

  todayCollections: [],

  overdueCollections: [
    {
      id: 'demo-installment-003',
      borrowerName: 'Maria Santos Dela Cruz',
      loanCode: 'LN-0001',
      dueDate: '2026-12-22',
      scheduledAmount: 1084,
      creditedAmount: 0,
      remainingAmount: 1084,
      status: 'Delayed',
    },
  ],


recentActivity: [
  {
    id: 'demo-activity-005',
    type: 'Loan',
    title: 'New loan released',
    description:
      'LN-0002 — Juan Reyes Garcia — ₱10,000.00',
    timestamp: '2026-12-23T10:00:00+08:00',
  },
  {
    id: 'demo-activity-004',
    type: 'Payment',
    title: 'Payment recorded',
    description:
      'LN-0001 — Maria Santos Dela Cruz — ₱1,100.00',
    timestamp: '2026-12-15T14:30:00+08:00',
  },
  {
    id: 'demo-activity-003',
    type: 'Financial',
    title: 'Business expense recorded',
    description:
      'Transportation expense — ₱100.00',
    timestamp: '2026-12-10T09:00:00+08:00',
  },
  {
    id: 'demo-activity-002',
    type: 'Payment',
    title: 'Payment recorded',
    description:
      'LN-0001 — Maria Santos Dela Cruz — ₱1,100.00',
    timestamp: '2026-12-08T11:00:00+08:00',
  },
  {
    id: 'demo-activity-001',
    type: 'Loan',
    title: 'New loan released',
    description:
      'LN-0001 — Maria Santos Dela Cruz — ₱10,000.00',
    timestamp: '2026-12-01T10:00:00+08:00',
  },
],

warnings: [
  {
    id: 'demo-warning-001',
    severity: 'warning',
    title: 'Overdue installment',
    description:
      'There is 1 overdue installment requiring your attention.',
    actionPath: '/collections?tab=delayed',
  },
],
}
