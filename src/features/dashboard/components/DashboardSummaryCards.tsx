
import {
  Wallet,
  FileText,
  Landmark,
  Banknote,
  TrendingUp,
  ChartNoAxesCombined,
} from 'lucide-react'

import StatCard from '@/components/shared/StatCard'

import {
  formatCurrency,
  formatNumber,
} from '@/utils/formatters'

import type {
  DashboardSummary,
} from '../types/dashboard.types'

interface DashboardSummaryCardsProps {
  summary: DashboardSummary
}

export default function DashboardSummaryCards({
  summary,
}: DashboardSummaryCardsProps) {
  return (
    <section
      aria-labelledby="financial-overview-heading"
      className="space-y-4"
    >
      {/* Section Heading */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="financial-overview-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Financial Overview
        </h2>

        <span className="text-xs text-muted-foreground">
          All-time totals
        </span>
      </div>

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

        {/* Available Funds */}
        <StatCard
          title="Available Funds"
          value={formatCurrency(summary.availableFunds)}
          description="Current available business cash"
          icon={Wallet}
          variant={
            summary.availableFunds < 0
              ? 'danger'
              : 'default'
          }
          href="/capital-cash-flow"
        />

        {/* Active Loans */}
        <StatCard
          title="Active Loans"
          value={formatNumber(summary.activeLoans)}
          description="Currently active loan accounts"
          icon={FileText}
          href="/loans?status=active"
        />

        {/* Outstanding Receivables */}
        <StatCard
          title="Outstanding Receivables"
          value={formatCurrency(
            summary.outstandingReceivables,
          )}
          description="Remaining collectible loan balances"
          icon={Landmark}
          href="/loans"
        />

        {/* Total Collections */}
        <StatCard
          title="Total Collections"
          value={formatCurrency(summary.totalCollections)}
          description="Total cash received from borrowers"
          icon={Banknote}
          href="/payments"
        />

        {/* Actual Net Profit */}
        <StatCard
          title="Actual Net Profit"
          value={formatCurrency(summary.actualNetProfit)}
          description="Recognized profit after expenses and losses"
          icon={TrendingUp}
          variant={
            summary.actualNetProfit < 0
              ? 'danger'
              : summary.actualNetProfit > 0
                ? 'success'
                : 'default'
          }
          href="/reports?tab=interest-profit"
        />

        {/* Projected Net Profit */}
        <StatCard
          title="Projected Net Profit"
          value={formatCurrency(
            summary.projectedNetProfit,
          )}
          description="Estimated profit including remaining interest"
          icon={ChartNoAxesCombined}
          variant={
            summary.projectedNetProfit < 0
              ? 'danger'
              : 'default'
          }
          href="/reports?tab=interest-profit"
        />

      </div>
    </section>
  )
}
