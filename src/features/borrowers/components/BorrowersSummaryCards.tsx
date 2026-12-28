
import {
  Users,
  FileText,
  UserRound,
  Archive,
} from 'lucide-react'

import StatCard from '@/components/shared/StatCard'

import {
  formatNumber,
} from '@/utils/formatters'

import type {
  BorrowersSummary,
} from '../types/borrower.types'

interface BorrowersSummaryCardsProps {
  summary: BorrowersSummary
}

export default function BorrowersSummaryCards({
  summary,
}: BorrowersSummaryCardsProps) {
  return (
    <section
      aria-label="Borrowers overview"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4"
    >
      <StatCard
        title="Total Borrowers"
        value={formatNumber(
          summary.totalBorrowers,
        )}
        description="Registered, non-archived borrowers"
        icon={Users}
      />

      <StatCard
        title="With Active Loans"
        value={formatNumber(
          summary.withActiveLoans,
        )}
        description="Borrowers with ongoing loans"
        icon={FileText}
      />

      <StatCard
        title="No Active Loans"
        value={formatNumber(
          summary.noActiveLoans,
        )}
        description="Borrowers without ongoing loans"
        icon={UserRound}
      />

      <StatCard
        title="Archived Borrowers"
        value={formatNumber(
          summary.archivedBorrowers,
        )}
        description="Retained historical borrower records"
        icon={Archive}
      />
    </section>
  )
}
