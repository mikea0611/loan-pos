
import {
  Link,
  useParams,
} from 'react-router-dom'

import {
  ArrowLeft,
  UserRound,
  FileText,
  ReceiptText,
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

import {
  useBorrowers,
} from './hooks/useBorrowers'

import {
  borrowerActiveLoansMockData,
} from './data/borrower-loans.mock'

import {
  findBorrowerByCode,
  getBorrowerActiveLoans,
} from './utils/borrower-profile.utils'

export default function BorrowerProfilePage() {
  const { borrowerCode } = useParams()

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
            isArchived={borrower.status === 'Archived'}
          />
        </TabsContent>

        <TabsContent value="loans">
          <Card>
            <CardContent className="py-8">
              <EmptyState
                icon={FileText}
                title="Loan History"
                description="The complete loan history interface will be implemented in Phase 6.2.7."
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments">
          <Card>
            <CardContent className="py-8">
              <EmptyState
                icon={ReceiptText}
                title="Payment History"
                description="The complete borrower payment history will be implemented in Phase 6.2.7."
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
