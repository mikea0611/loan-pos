
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

import { cn } from '@/lib/utils'

interface StatCardProps {
  title: string
  value: string
  description?: string
  icon: LucideIcon
  variant?: 'default' | 'success' | 'warning' | 'danger'
  href?: string
}

const iconVariants = {
  default: 'bg-primary-light text-primary',
  success: 'bg-green-100 text-green-700',
  warning: 'bg-amber-100 text-amber-700',
  danger: 'bg-red-100 text-red-700',
}

export default function StatCard({
  title,
  value,
  description,
  icon: Icon,
  variant = 'default',
  href,
}: StatCardProps) {
  const content = (
    <Card
      className={cn(
        'h-full gap-0 py-0 shadow-sm transition-colors',
        href && 'hover:border-primary/50',
      )}
    >
      <CardContent className="flex h-full flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">
            {title}
          </p>

          <div
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-lg',
              iconVariants[variant],
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
          </div>
        </div>

        <div className="space-y-2">
          <p
            className={cn(
              'break-words text-2xl font-bold tracking-tight tabular-nums',
              variant === 'success' && 'text-green-700',
              variant === 'warning' && 'text-amber-700',
              variant === 'danger' && 'text-red-700',
            )}
          >
            {value}
          </p>

          {description && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          )}
        </div>

        {href && (
          <div className="mt-auto flex items-center gap-1 text-xs font-medium text-primary">
            View details
            <ArrowUpRight className="size-3" />
          </div>
        )}
      </CardContent>
    </Card>
  )

  if (href) {
    return (
      <Link
        to={href}
        className="block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
        aria-label={`View details for ${title}`}
      >
        {content}
      </Link>
    )
  }

  return content
}
