
import {
  FileText,
  Activity,
  Wallet,
  Banknote,
  ReceiptText,
  Landmark,
} from 'lucide-react'

import StatCard from '@/components/shared/StatCard'

import {
  formatCurrency,
  formatNumber,
} from '@/utils/formatters'

import type {
  BorrowerProfile,
} from '../types/borrower.types'

interface BorrowerProfileSummaryProps {
  borrower: BorrowerProfile
}

export default function BorrowerProfileSummary({
  borrower,
}: BorrowerProfileSummaryProps) {
  const summary = borrower.financialSummary

  return (
    <section
      aria-label="Borrower financial summary"
      className="space-y-3"
    >
      <div>
        <h2 className="text-lg font-semibold">
          Financial Overview
        </h2>

        <p className="text-sm text-muted-foreground">
          All-time borrower loan information.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Total Loan Accounts"
          value={formatNumber(
            summary.totalLoanAccounts,
          )}
          description="All recorded loan accounts"
          icon={FileText}
        />

        <StatCard
          title="Active Loans"
          value={formatNumber(
            summary.activeLoanAccounts,
          )}
          description="Currently active loan accounts"
          icon={Activity}
        />

        <StatCard
          title="Total Principal Released"
          value={formatCurrency(
            summary.totalPrincipalReleased,
          )}
          description="Original loan principal"
          icon={Wallet}
        />

        <StatCard
          title="Total Agreed Payable"
          value={formatCurrency(
            summary.totalAgreedPayable,
          )}
          description="Agreed principal and interest"
          icon={Banknote}
        />

        <StatCard
          title="Total Loan Payments"
          value={formatCurrency(
            summary.totalLoanPayments,
          )}
          description="Loan payments excluding penalties"
          icon={ReceiptText}
        />

        <StatCard
          title="Outstanding Receivables"
          value={formatCurrency(
            summary.outstandingReceivables,
          )}
          description="Remaining collectible loan balance"
          icon={Landmark}
          variant={
            summary.outstandingReceivables > 0
              ? 'default'
              : 'success'
          }
        />
      </div>
    </section>
  )
}
