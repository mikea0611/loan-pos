
import DashboardHeader from '../../dashboard/components/DashboardHeader'
import DashboardQuickActions from '../../dashboard/components/DashboardQuickActions'
import DashboardSummaryCards from '../../dashboard/components/DashboardSummaryCards'
import DashboardCapitalRecovery from '../../dashboard/components/DashboardCapitalRecovery'
import DashboardCollectionsChart from '../../dashboard/components/DashboardCollectionsChart'
import DashboardTodayCollections from '../../dashboard/components/DashboardTodayCollections'
import DashboardOverduePayments from '../../dashboard/components/DashboardOverduePayments'
import DashboardFinancialWarnings from '../../dashboard/components/DashboardFinancialWarnings'
import DashboardRecentActivity from '../../dashboard/components/DashboardRecentActivity'

import { dashboardData, snapshotDateFormat } from './live-model'
import type { Snapshot } from '../live/live-api'

export default function IntegratedDashboard({ snapshot }: { snapshot: Snapshot }) {
  const data = dashboardData(snapshot)
  const dateFormat = snapshotDateFormat(snapshot)
  return (
    <div className="space-y-6">

      {/* Dashboard Header */}
      <DashboardHeader
          dateFormat={dateFormat}
        asOfDate={data.asOfDate}
      />


      {/* Financial Warnings */}
      <DashboardFinancialWarnings
        warnings={data.warnings}
      />

      {/* Quick Actions */}
      <DashboardQuickActions />

      {/* Financial Summary Cards */}
      <DashboardSummaryCards
        summary={data.summary}
      />

      {/* Capital Recovery and Collections Chart */}
      <div className="grid grid-cols-1 items-start gap-6 2xl:grid-cols-2">

        <DashboardCapitalRecovery
          capitalRecovery={
            data.capitalRecovery
          }
        />

        <DashboardCollectionsChart
          data={data.collectionChart}
        />

      </div>

      <p className="text-xs text-muted-foreground">Chart groups by installment due date, using current credited amounts and net scheduled balances after waivers. Cash receipts are shown separately in Payments.</p>

      {/* Today's Collections and Overdue Payments */}
      <div className="grid grid-cols-1 items-start gap-6 2xl:grid-cols-2">

        <DashboardTodayCollections
          dateFormat={dateFormat}
          collections={
            data.todayCollections
          }
          creditedLabel="Credited to today’s installments"
          asOfDate={data.asOfDate}
        />

        <DashboardOverduePayments
          dateFormat={dateFormat}
          collections={
            data.overdueCollections
          }
          asOfDate={data.asOfDate}
        />

      </div>

      {/* Recent Activity */}
      <DashboardRecentActivity
          dateFormat={dateFormat}
        activities={data.recentActivity}
      />

    </div>
  )
}
