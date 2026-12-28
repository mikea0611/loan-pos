
import { UserRound } from 'lucide-react'

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card'

import { formatDate } from '@/utils/formatters'

import type {
  BorrowerProfile,
} from '../types/borrower.types'

interface BorrowerPersonalInformationProps {
  borrower: BorrowerProfile
}

export default function BorrowerPersonalInformation({
  borrower,
}: BorrowerPersonalInformationProps) {
  const information = [
    {
      label: 'Full Name',
      value: borrower.fullName,
    },
    {
      label: 'Borrower Reference',
      value: borrower.borrowerCode,
    },
    {
      label: 'Contact Number',
      value: borrower.contactNumber || 'Not provided',
    },
    {
      label: 'Address',
      value: borrower.address || 'Not provided',
    },
    {
      label: 'Registration Date',
      value: formatDate(borrower.createdAt),
    },
    {
      label: 'Last Updated',
      value: formatDate(borrower.updatedAt),
    },
    {
      label: 'Record Status',
      value: borrower.status,
    },
    {
      label: 'Remarks',
      value: borrower.remarks || 'No remarks',
    },
  ]

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserRound
            className="size-5 text-primary"
            aria-hidden="true"
          />

          Personal Information
        </CardTitle>
      </CardHeader>

      <CardContent>
        <dl className="divide-y">
          {information.map((item) => (
            <div
              key={item.label}
              className="grid grid-cols-1 gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4"
            >
              <dt className="text-sm text-muted-foreground">
                {item.label}
              </dt>

              <dd className="min-w-0 whitespace-pre-wrap break-words text-sm font-medium">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}
