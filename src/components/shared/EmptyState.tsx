
import type {
  LucideIcon,
} from 'lucide-react'

import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
}

export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-5 py-8 text-center">

      <div className="flex size-12 items-center justify-center rounded-full bg-primary-light text-primary">
        <Icon
          className="size-6"
          aria-hidden="true"
        />
      </div>

      <p className="text-sm font-semibold">
        {title}
      </p>

      {description && (
        <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}

      {action && (
        <div className="mt-2">
          {action}
        </div>
      )}

    </div>
  )
}
