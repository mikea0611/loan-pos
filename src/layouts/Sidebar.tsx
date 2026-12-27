
import { NavLink } from 'react-router-dom'
import { Wallet } from 'lucide-react'

import { navigationItems } from '@/routes/navigation'
import { cn } from '@/lib/utils'

interface SidebarProps {
  onNavigate?: () => void
}

export default function Sidebar({
  onNavigate,
}: SidebarProps) {
  return (
    <div className="flex h-full flex-col bg-sidebar">

      {/* Application Branding */}
      <div className="flex h-20 shrink-0 items-center gap-3 border-b px-5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Wallet className="size-5" />
        </div>

        <div>
          <h1 className="text-lg font-bold tracking-tight text-primary-dark">
            Loan POS
          </h1>

          <p className="text-xs text-muted-foreground">
            Loan Management
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Main navigation"
        className="flex-1 overflow-y-auto px-3 py-6"
      >
        <p className="mb-3 px-3 text-xs font-semibold tracking-wider text-muted-foreground">
          WORKSPACE
        </p>

        <div className="space-y-1">
          {navigationItems.map((item) => {
            const Icon = item.icon

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'relative flex items-center gap-3 rounded-md px-3 py-3 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-primary" />
                    )}

                    <Icon className="size-5 shrink-0" />

                    <span>{item.title}</span>
                  </>
                )}
              </NavLink>
            )
          })}
        </div>
      </nav>

      {/* Sidebar Footer */}
      <div className="border-t px-5 py-4">
        <p className="text-xs font-medium text-muted-foreground">
          Loan POS v0.1.0
        </p>

        <p className="mt-1 text-xs text-muted-foreground">
          Development Environment
        </p>
      </div>

    </div>
  )
}
