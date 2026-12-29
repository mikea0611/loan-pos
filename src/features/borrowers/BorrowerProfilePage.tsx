
import { useState } from 'react'

import {
  Link,
  useParams,
} from 'react-router-dom'

import {
  ArrowLeft,
  UserRound,
} from 'lucide-react'

import { Button } from '@/components/ui/button'

import {
  Card,
  CardContent,
} from '@/components/ui/card'

import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@/components/ui/tabs'

import DemoDataNotice
  from '@/components/shared/DemoDataNotice'

import EmptyState
  from '@/components/shared/EmptyState'

import BorrowerProfileHeader
  from './components/BorrowerProfileHeader'

import BorrowerProfileSummary
  from './components/BorrowerProfileSummary'

import BorrowerPersonalInformation
  from './components/BorrowerPersonalInformation'

import BorrowerProfileDocuments
  from './components/BorrowerProfileDocuments'

import BorrowerActiveLoans
  from './components/BorrowerActiveLoans'

import BorrowerLoanHistory
  from './components/BorrowerLoanHistory'

import BorrowerPaymentHistory
  from './components/BorrowerPaymentHistory'

import BorrowerManagementDialogs
  from './components/BorrowerManagementDialogs'

import BorrowerManagementHistory
  from './components/BorrowerManagementHistory'

import BorrowerStatementDialog
  from './components/BorrowerStatementDialog'

import {
  useBorrowers,
} from './hooks/useBorrowers'

import {
  borrowerActiveLoansMockData,
  borrowerLoanHistoryMockData,
} from './data/borrower-loans.mock'

import {
  borrowerPaymentHistoryMockData,
} from './data/borrower-payments.mock'

import {
  findBorrowerByCode,
  getBorrowerActiveLoans,
} from './utils/borrower-profile.utils'

import {
  getBorrowerLoanHistory,
  getBorrowerPaymentHistory,
} from './utils/borrower-history.utils'

export default function BorrowerProfilePage() {
  const { borrowerCode } = useParams()

  const [statementOpen, setStatementOpen] =
    useState(false)

  const { borrowers } = useBorrowers()

  const borrower = findBorrowerByCode(
    borrowers,
    borrowerCode ?? '',
  )

  if (!borrower) {
    return (
      <div className="space-y-6">
        <Button
          asChild
          variant="ghost"
        >
          <Link to="/borrowers">
            <ArrowLeft className="size-4" />
            Back to Borrowers
          </Link>
        </Button>

        <Card>
          <CardContent className="space-y-4 py-10">
            <EmptyState
              icon={UserRound}
              title="Borrower not found"
              description="The requested borrower record does not exist or is no longer available in this development session."
            />

            <div className="flex justify-center">
              <Button asChild>
                <Link to="/borrowers">
                  Return to Borrower Directory
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const activeLoans = getBorrowerActiveLoans(
    borrowerActiveLoansMockData,
    borrower.borrowerCode,
  )

  const loanHistory = getBorrowerLoanHistory(
    borrowerLoanHistoryMockData,
    borrower.borrowerCode,
  )

  const paymentHistory =
    getBorrowerPaymentHistory(
      borrowerPaymentHistoryMockData,
      borrower.borrowerCode,
    )

  return (
    <div
      key={borrower.id}
      className="min-w-0 space-y-6"
    >
      <Button
        asChild
        variant="ghost"
        className="-ml-2 text-muted-foreground"
      >
        <Link to="/borrowers">
          <ArrowLeft className="size-4" />
          Back to Borrowers
        </Link>
      </Button>

      <DemoDataNotice />

      <BorrowerProfileHeader
        borrower={borrower}
        onStatementClick={() =>
          setStatementOpen(true)
        }
      />

      <Tabs
        defaultValue="overview"
        className="min-w-0 space-y-5"
      >
        <TabsList className="grid h-auto w-full grid-cols-3 sm:w-fit">
          <TabsTrigger
            value="overview"
            className="min-h-10 px-2"
          >
            Overview
          </TabsTrigger>

          <TabsTrigger
            value="loans"
            className="min-h-10 px-2"
          >
            Loan History
          </TabsTrigger>

          <TabsTrigger
            value="payments"
            className="min-h-10 px-2"
          >
            Payments
          </TabsTrigger>
        </TabsList>

        <TabsContent
          value="overview"
          className="min-w-0 space-y-6"
        >
          <BorrowerProfileSummary
            borrower={borrower}
          />

          <div className="grid grid-cols-1 items-start gap-6 2xl:grid-cols-2">
            <BorrowerPersonalInformation
              borrower={borrower}
            />

            <BorrowerProfileDocuments
              borrower={borrower}
            />
          </div>

          <BorrowerActiveLoans
            loans={activeLoans}
            borrowerCode={borrower.borrowerCode}
            isArchived={
              borrower.status === 'Archived'
            }
          />

          <BorrowerManagementHistory
            borrower={borrower}
          />
        </TabsContent>

        <TabsContent
          value="loans"
          className="min-w-0"
        >
          <BorrowerLoanHistory
            borrower={borrower}
            loans={loanHistory}
          />
        </TabsContent>

        <TabsContent
          value="payments"
          className="min-w-0"
        >
          <BorrowerPaymentHistory
            loans={loanHistory}
            payments={paymentHistory}
          />
        </TabsContent>
      </Tabs>

      {/* Borrower Management Dialogs */}

      <BorrowerManagementDialogs
        borrower={borrower}
      />

      {/* Borrower Statement Dialog */}

      <BorrowerStatementDialog
        borrower={borrower}
        loans={loanHistory}
        payments={paymentHistory}
        open={statementOpen}
        onOpenChange={setStatementOpen}
      />
    </div>
  )
}
