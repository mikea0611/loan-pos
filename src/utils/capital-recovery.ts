
import Decimal from 'decimal.js'

export interface CapitalRecoveryInput {
  totalInvestedCapital: number
  availableFunds: number
  principalRecovered: number
}

export interface CapitalRecoveryResult {
  cashRecoveryPercentage: number | null
  principalRecoveryPercentage: number | null
  remainingToBreakEven: number | null
  hasReachedBreakEven: boolean
}

export function calculateCapitalRecovery({
  totalInvestedCapital,
  availableFunds,
  principalRecovered,
}: CapitalRecoveryInput): CapitalRecoveryResult {
  const invested = new Decimal(totalInvestedCapital)
  const available = new Decimal(availableFunds)
  const recovered = new Decimal(principalRecovered)

  if (invested.lte(0)) {
    return {
      cashRecoveryPercentage: null,
      principalRecoveryPercentage: null,
      remainingToBreakEven: null,
      hasReachedBreakEven: false,
    }
  }

  const cashRecoveryPercentage = available
    .div(invested)
    .mul(100)
    .toNumber()

  const principalRecoveryPercentage = recovered
    .div(invested)
    .mul(100)
    .toNumber()

  const remainingToBreakEven = Decimal.max(
    invested.minus(available),
    0,
  ).toNumber()

  return {
    cashRecoveryPercentage,
    principalRecoveryPercentage,
    remainingToBreakEven,
    hasReachedBreakEven: available.gte(invested),
  }
}

export function clampProgress(
  percentage: number | null,
): number {
  if (percentage === null) {
    return 0
  }

  return Math.min(100, Math.max(0, percentage))
}
