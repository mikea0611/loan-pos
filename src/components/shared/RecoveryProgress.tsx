
import { cn } from '@/lib/utils'

import {
  formatCurrency,
  formatPercentage,
} from '@/utils/formatters'

import { clampProgress } from '@/utils/capital-recovery'

interface RecoveryProgressProps {
  label: string
  amount: number
  target: number
  percentage: number | null
  amountLabel?: string
  description?: string
}

export default function RecoveryProgress({
  label,
  amount,
  target,
  percentage,
  amountLabel = 'Recovered',
  description,
}: RecoveryProgressProps) {
  const progress = clampProgress(percentage)

  const isNegative =
    percentage !== null && percentage < 0

  return (
    <div className="space-y-3">
      {/* Label and Percentage */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {label}
        </p>

        <span
          className={cn(
            'text-sm font-semibold tabular-nums',
            percentage === null
              ? 'text-muted-foreground'
              : isNegative
                ? 'text-destructive'
                : 'text-primary',
          )}
        >
          {percentage === null
            ? 'N/A'
            : formatPercentage(percentage)}
        </span>
      </div>

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={
          percentage === null
            ? undefined
            : progress
        }
        aria-valuetext={
          percentage === null
            ? 'Not applicable'
            : formatPercentage(percentage)
        }
        className="h-2.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-300',
            isNegative
              ? 'bg-destructive'
              : 'bg-primary',
          )}
          style={{
            width: `${progress}%`,
          }}
        />
      </div>

      {/* Amount and Target */}
      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {amountLabel}: {formatCurrency(amount)}
        </span>

        <span>
          Target: {formatCurrency(target)}
        </span>
      </div>

      {/* Optional Explanation */}
      {description && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  )
}
