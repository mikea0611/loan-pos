
import {
  UserPlus,
  Plus,
  Wallet,
  ArrowLeftRight,
} from 'lucide-react'

import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'

const quickActions = [
  {
    label: 'Add Borrower',
    icon: UserPlus,
    path: '/borrowers?action=add',
    primary: false,
  },
  {
    label: 'Create Loan',
    icon: Plus,
    path: '/loans?action=create',
    primary: true,
  },
  {
    label: 'Record Payment',
    icon: Wallet,
    path: '/payments?action=record',
    primary: false,
  },
  {
    label: 'Record Financial Transaction',
    icon: ArrowLeftRight,
    path: '/capital-cash-flow?action=record',
    primary: false,
  },
]

export default function DashboardQuickActions() {
  const navigate = useNavigate()

  return (
    <section
      aria-labelledby="quick-actions-heading"
      className="space-y-3"
    >
      <h2
        id="quick-actions-heading"
        className="text-sm font-semibold text-foreground"
      >
        Quick Actions
      </h2>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {quickActions.map((action) => {
          const Icon = action.icon

          return (
            <Button
              key={action.label}
              type="button"
              variant={
                action.primary ? 'default' : 'outline'
              }
              className="h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center"
              onClick={() => navigate(action.path)}
            >
              <Icon
                className="size-4 shrink-0"
                aria-hidden="true"
              />

              <span>{action.label}</span>
            </Button>
          )
        })}
      </div>
    </section>
  )
}
