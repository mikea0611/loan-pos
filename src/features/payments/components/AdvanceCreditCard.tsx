
import { Coins, ArrowRight } from 'lucide-react'

import { Button } from '@/components/ui/button'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

import type {
  AdvanceCredit,
} from '../types/payment.types'

interface AdvanceCreditCardProps {
  credits: AdvanceCredit[]
  onApply: (credit: AdvanceCredit) => void
}

function currency(value: number) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(value)
}

export default function AdvanceCreditCard({
  credits,
  onApply,
}: AdvanceCreditCardProps) {
  const availableCredits = credits.filter(
    (credit) => credit.balance > 0,
  )

  const total = availableCredits.reduce(
    (sum, credit) => sum + credit.balance,
    0,
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Coins className="size-5 text-primary" />
          Advance Credits
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        <div>
          <p className="text-xs text-muted-foreground">
            Total Available Advance
          </p>

          <p className="text-2xl font-bold tabular-nums">
            {currency(total)}
          </p>
        </div>

        {availableCredits.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No available advance credits.
          </p>
        ) : (
          availableCredits.map((credit) => (
            <div
              key={`${credit.borrowerCode}:${credit.loanCode}`}
              className="flex flex-wrap items-center justify-between gap-3 border-t pt-3"
            >
              <div>
                <p className="text-sm font-medium">
                  {credit.borrowerCode}
                </p>

                <p className="text-xs text-muted-foreground">
                  {credit.loanCode}
                </p>

                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {currency(credit.balance)}
                </p>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onApply(credit)}
              >
                Apply Credit
                <ArrowRight className="ml-1 size-4" />
              </Button>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
