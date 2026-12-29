
import { Link } from 'react-router-dom'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import {
  formatCurrency,
  formatDate,
  formatNumber,
} from '@/utils/formatters'

import BorrowerStatusBadge from './BorrowerStatusBadge'
import BorrowerRowActions from './BorrowerRowActions'

import {
  getBorrowerLoanStatus,
} from '../utils/borrower.utils'

import type {
  BorrowerDirectoryRecord,
} from '../types/borrower.types'

interface BorrowersTableProps {
  borrowers: BorrowerDirectoryRecord[]
}

export default function BorrowersTable({
  borrowers,
}: BorrowersTableProps) {
  return (
    <div className="w-full overflow-x-auto">
      <Table className="min-w-[900px]">
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead className="min-w-[200px]">
              Borrower Name
            </TableHead>

            <TableHead>
              Contact Number
            </TableHead>

            <TableHead className="text-center">
              Active Loans
            </TableHead>

            <TableHead className="text-right">
              Outstanding Balance
            </TableHead>

            <TableHead>
              Status
            </TableHead>

            <TableHead>
              Date Registered
            </TableHead>

            <TableHead className="w-12 text-right">
              <span className="sr-only">
                Actions
              </span>
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {borrowers.map((borrower) => (
            <TableRow key={borrower.id}>
              {/* Borrower Information */}
              <TableCell className="py-4">
                <div className="space-y-1">
                  <p className="max-w-[240px] whitespace-normal break-words font-medium">
                    <Link
                      to={`/borrowers/${encodeURIComponent(borrower.borrowerCode)}`}
                      className="break-words font-medium transition-colors hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      {borrower.fullName}
                    </Link>
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {borrower.borrowerCode}
                  </p>
                </div>
              </TableCell>

              {/* Contact Number */}
              <TableCell className="text-sm">
                {borrower.contactNumber ?? (
                  <span className="text-muted-foreground">
                    Not provided
                  </span>
                )}
              </TableCell>

              {/* Active Loans */}
              <TableCell className="text-center tabular-nums">
                {formatNumber(
                  borrower.financialSummary
                    .activeLoanAccounts,
                )}
              </TableCell>

              {/* Outstanding Balance */}
              <TableCell className="text-right font-medium tabular-nums">
                {formatCurrency(
                  borrower.financialSummary
                    .outstandingReceivables,
                )}
              </TableCell>

              {/* Borrower Status */}
              <TableCell>
                <BorrowerStatusBadge
                  status={getBorrowerLoanStatus(
                    borrower,
                  )}
                />
              </TableCell>

              {/* Registration Date */}
              <TableCell className="text-sm text-muted-foreground">
                {formatDate(borrower.createdAt)}
              </TableCell>

              {/* Actions */}
              <TableCell className="text-right">
                <BorrowerRowActions
                  borrower={borrower}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
