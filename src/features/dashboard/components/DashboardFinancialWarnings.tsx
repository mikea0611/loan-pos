
import {
  AlertTriangle,
  AlertCircle,
  Info,
  ArrowUpRight,
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import { Link } from 'react-router-dom'

import { cn } from '@/lib/utils'

import type {
  DashboardWarning,
} from '../types/dashboard.types'

interface DashboardFinancialWarningsProps {
  warnings: DashboardWarning[]
}

interface WarningStyle {
  icon: LucideIcon
  container: string
  iconColor: string
  title: string
  description: string
  link: string
}

const warningStyles: Record<
  DashboardWarning['severity'],
  WarningStyle
> = {
  warning: {
    icon: AlertTriangle,
    container: 'border-amber-200 bg-amber-50',
    iconColor: 'text-amber-600',
    title: 'text-amber-900',
    description: 'text-amber-800',
    link: 'text-amber-800',
  },

  error: {
    icon: AlertCircle,
    container: 'border-red-200 bg-red-50',
    iconColor: 'text-red-600',
    title: 'text-red-900',
    description: 'text-red-800',
    link: 'text-red-800',
  },

  info: {
    icon: Info,
    container: 'border-blue-200 bg-blue-50',
    iconColor: 'text-blue-600',
    title: 'text-blue-900',
    description: 'text-blue-800',
    link: 'text-blue-800',
  },
}

const severityPriority: Record<
  DashboardWarning['severity'],
  number
> = {
  error: 0,
  warning: 1,
  info: 2,
}

function getActionLabel(path: string): string {
  const pathname = path.split('?')[0]

  switch (pathname) {
    case '/collections':
      return 'View Collections'

    case '/capital-cash-flow':
      return 'View Capital & Cash Flow'

    case '/loans':
      return 'View Loans'

    case '/payments':
      return 'View Payments'

    case '/reports':
      return 'View Reports'

    case '/settings':
      return 'View Settings'

    default:
      return 'View Details'
  }
}

export default function DashboardFinancialWarnings({
  warnings,
}: DashboardFinancialWarningsProps) {
  if (warnings.length === 0) {
    return null
  }

  const sortedWarnings = [...warnings].sort(
    (a, b) =>
      severityPriority[a.severity] -
      severityPriority[b.severity],
  )

  return (
    <section
      aria-label="Financial warnings"
      className="space-y-3"
    >
      {sortedWarnings.map((warning) => {
        const style =
          warningStyles[warning.severity]

        const Icon = style.icon

        return (
          <div
            key={warning.id}
            className={cn(
              'flex items-start gap-3 rounded-lg border p-4',
              style.container,
            )}
          >
            <Icon
              className={cn(
                'mt-0.5 size-5 shrink-0',
                style.iconColor,
              )}
              aria-hidden="true"
            />

            <div className="min-w-0 flex-1 space-y-2">

              <h2
                className={cn(
                  'break-words text-sm font-semibold',
                  style.title,
                )}
              >
                {warning.title}
              </h2>

              <p
                className={cn(
                  'break-words text-sm leading-relaxed',
                  style.description,
                )}
              >
                {warning.description}
              </p>

              {warning.actionPath && (
                <Link
                  to={warning.actionPath}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-sm text-xs font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2',
                    style.link,
                  )}
                >
                  {getActionLabel(
                    warning.actionPath,
                  )}

                  <ArrowUpRight
                    className="size-3.5"
                    aria-hidden="true"
                  />
                </Link>
              )}

            </div>
          </div>
        )
      })}
    </section>
  )
}
