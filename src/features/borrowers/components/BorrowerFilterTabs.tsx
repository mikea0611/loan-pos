
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import type {
  BorrowerFilter,
  BorrowersSummary,
} from '../types/borrower.types'

interface BorrowerFilterTabsProps {
  filter: BorrowerFilter
  summary: BorrowersSummary
  onFilterChange: (filter: BorrowerFilter) => void
}

export default function BorrowerFilterTabs({
  filter,
  summary,
  onFilterChange,
}: BorrowerFilterTabsProps) {
  const tabs: {
    value: BorrowerFilter
    label: string
    count: number
  }[] = [
    {
      value: 'all',
      label: 'All Borrowers',
      count: summary.totalBorrowers,
    },
    {
      value: 'with-active-loans',
      label: 'With Active Loans',
      count: summary.withActiveLoans,
    },
    {
      value: 'no-active-loans',
      label: 'No Active Loans',
      count: summary.noActiveLoans,
    },
    {
      value: 'archived',
      label: 'Archived',
      count: summary.archivedBorrowers,
    },
  ]

  return (
    <div
      role="group"
      aria-label="Filter borrowers by status"
      className="flex flex-wrap gap-2 border-b pb-3"
    >
      {tabs.map((tab) => {
        const isActive = filter === tab.value

        return (
          <Button
            key={tab.value}
            type="button"
            variant="ghost"
            aria-pressed={isActive}
            onClick={() =>
              onFilterChange(tab.value)
            }
            className={cn(
              'h-auto min-h-10 gap-2 whitespace-normal px-3 py-2 text-sm',
              isActive
                ? 'bg-primary-light text-primary hover:bg-primary-light hover:text-primary'
                : 'text-muted-foreground',
            )}
          >
            {tab.label}

            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs tabular-nums',
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'bg-muted text-muted-foreground',
              )}
            >
              {tab.count}
            </span>
          </Button>
        )
      })}
    </div>
  )
}
