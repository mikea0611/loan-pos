
import { Eye, ReceiptText } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import type {
  PaymentTransaction,
} from '../types/payment.types'

interface PaymentsTableProps {
  transactions: PaymentTransaction[]
  onViewDetails: (payment: PaymentTransaction) => void
}

function currency(value: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
  }).format(value)
}

export default function PaymentsTable({
  transactions,
  onViewDetails,
}: PaymentsTableProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">
            Payment Transactions
          </CardTitle>

          <Badge variant="outline">
            {transactions.length} records
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        {transactions.length === 0 ? (
          <div className="py-12 text-center">
            <ReceiptText className="mx-auto mb-3 size-9 text-muted-foreground" />

            <p className="font-medium">
              No payment transactions found
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Recorded payments will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="min-w-[1050px]">
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Payment Reference</TableHead>
                  <TableHead>Borrower</TableHead>
                  <TableHead>Loan</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Method</TableHead>

                  <TableHead className="text-right">
                    Loan Allocation
                  </TableHead>

                  <TableHead className="text-right">
                    Advance
                  </TableHead>

                  <TableHead className="text-right">
                    Penalty
                  </TableHead>

                  <TableHead className="text-right">
                    Total Received
                  </TableHead>

                  <TableHead>Status</TableHead>

                  <TableHead className="text-right">
                    Details
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {transactions.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell className="font-medium">
                      {payment.paymentCode}
                    </TableCell>

                    <TableCell>
                      <div>
                        <p className="font-medium">
                          {payment.borrowerName}
                        </p>

                        <p className="text-xs text-muted-foreground">
                          {payment.borrowerCode}
                        </p>
                      </div>
                    </TableCell>

                    <TableCell>
                      {payment.loanCode}
                    </TableCell>

                    <TableCell className="whitespace-nowrap">
                      {payment.paymentDate}
                    </TableCell>

                    <TableCell>
                      {payment.paymentMethod}
                    </TableCell>

                    <TableCell className="text-right tabular-nums">
                      {currency(
                        payment.regularAmount +
                        payment.settlementAmount,
                      )}
                    </TableCell>

                    <TableCell className="text-right tabular-nums">
                      {currency(payment.advanceAmount)}
                    </TableCell>

                    <TableCell className="text-right tabular-nums">
                      {currency(payment.penaltyAmount)}
                    </TableCell>

                    <TableCell className="text-right font-semibold tabular-nums">
                      {currency(payment.cashReceived)}
                    </TableCell>

                    <TableCell>
                      <Badge
                        variant={
                          payment.status === 'Recorded'
                            ? 'secondary'
                            : 'destructive'
                        }
                      >
                        {payment.status}
                      </Badge>
                    </TableCell>

                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`View ${payment.paymentCode}`}
                        onClick={() =>
                          onViewDetails(payment)
                        }
                      >
                        <Eye className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
