
import DashboardHeader from './components/DashboardHeader'
import DashboardQuickActions from './components/DashboardQuickActions'
import DashboardSummaryCards from './components/DashboardSummaryCards'
import DashboardCapitalRecovery from './components/DashboardCapitalRecovery'
import DashboardCollectionsChart from './components/DashboardCollectionsChart'
import DashboardTodayCollections from './components/DashboardTodayCollections'
import DashboardOverduePayments from './components/DashboardOverduePayments'
import DashboardFinancialWarnings from './components/DashboardFinancialWarnings'
import DashboardRecentActivity from './components/DashboardRecentActivity'

import DemoDataNotice from '@/components/shared/DemoDataNotice'

import { dashboardMockData } from './data/dashboard.mock'

export default function DashboardPage() {
  return (
    <div className="space-y-6">

      {/* Dashboard Header */}
      <DashboardHeader
        asOfDate={dashboardMockData.asOfDate}
      />

      {/* Development Notice */}
      <DemoDataNotice />

      {/* Financial Warnings */}
      <DashboardFinancialWarnings
        warnings={dashboardMockData.warnings}
      />

      {/* Quick Actions */}
      <DashboardQuickActions />

      {/* Financial Summary Cards */}
      <DashboardSummaryCards
        summary={dashboardMockData.summary}
      />

      {/* Capital Recovery and Collections Chart */}
      <div className="grid grid-cols-1 items-start gap-6 2xl:grid-cols-2">

        <DashboardCapitalRecovery
          capitalRecovery={
            dashboardMockData.capitalRecovery
          }
        />

        <DashboardCollectionsChart
          data={dashboardMockData.collectionChart}
        />

      </div>

      {/* Today's Collections and Overdue Payments */}
      <div className="grid grid-cols-1 items-start gap-6 2xl:grid-cols-2">

        <DashboardTodayCollections
          collections={
            dashboardMockData.todayCollections
          }
          asOfDate={dashboardMockData.asOfDate}
        />

        <DashboardOverduePayments
          collections={
            dashboardMockData.overdueCollections
          }
          asOfDate={dashboardMockData.asOfDate}
        />

      </div>

      {/* Recent Activity */}
      <DashboardRecentActivity
        activities={dashboardMockData.recentActivity}
      />

    </div>
  )
}
