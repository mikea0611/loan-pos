
import {
  ReceiptText,
  Wallet,
  TrendingUp,
  Coins,
} from 'lucide-react'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

import type {
  PaymentTransaction,
  PaymentSummary,
} from '../types/payment.types'

interface PaymentsSummaryCardsProps {
  transactions: PaymentTransaction[]
}

function currency(value: number) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(value)
}

export default function PaymentsSummaryCards({
  transactions,
}: PaymentsSummaryCardsProps) {
  const recorded = transactions.filter(
    (payment) => payment.status === 'Recorded',
  )

  const summary: PaymentSummary = {
    totalTransactions: recorded.length,

    totalCashReceived: recorded.reduce(
      (total, payment) =>
        total + payment.cashReceived,
      0,
    ),

    totalLoanPayments: recorded.reduce(
      (total, payment) =>
        total + payment.regularAmount +
        payment.settlementAmount,
      0,
    ),

    totalAdvanceCredits: recorded.reduce(
      (total, payment) =>
        total + payment.advanceAmount,
      0,
    ),

    totalPenalties: recorded.reduce(
      (total, payment) =>
        total + payment.penaltyAmount,
      0,
    ),
  }

  const cards = [
    {
      title: 'Recorded Transactions',
      value: summary.totalTransactions.toString(),
      icon: ReceiptText,
      style: 'text-primary bg-primary/10',
    },
    {
      title: 'Total Cash Received',
      value: currency(summary.totalCashReceived),
      icon: Wallet,
      style: 'text-emerald-600 bg-emerald-500/10',
    },
    {
      title: 'Loan Payments Allocated',
      value: currency(summary.totalLoanPayments),
      icon: TrendingUp,
      style: 'text-blue-600 bg-blue-500/10',
    },
    {
      title: 'Advance Credits',
      value: currency(summary.totalAdvanceCredits),
      icon: Coins,
      style: 'text-amber-600 bg-amber-500/10',
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon

        return (
          <Card key={card.title}>
            <CardContent className="flex items-start justify-between gap-3 p-5">
              <div className="min-w-0 space-y-2">
                <p className="text-sm text-muted-foreground">
                  {card.title}
                </p>

                <p className="break-words text-xl font-bold tabular-nums">
                  {card.value}
                </p>
              </div>

              <div className={`rounded-lg p-3 ${card.style}`}>
                <Icon className="size-5" />
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
