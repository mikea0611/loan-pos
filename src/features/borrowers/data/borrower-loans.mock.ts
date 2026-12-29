
import type {
  BorrowerActiveLoan,
  BorrowerLoanHistoryRecord,
} from '../types/borrower.types'

export const borrowerLoanHistoryMockData:
  BorrowerLoanHistoryRecord[] = [
    {
      borrowerCode: 'BR-0001',
      loanCode: 'LN-0001',

      principal: 10000,
      agreedInterest: 3000,
      agreedPayable: 13000,
      totalLoanPayments: 2200,
      outstandingReceivables: 10800,

      termLabel: '3 months · 12 weeks',
      monthlyInterestRate: 10,

      totalInstallments: 12,
      paidInstallments: 2,

      releaseDate: '2026-12-01',
      firstDueDate: '2026-12-08',
      nextUnpaidDueDate: '2026-12-22',
      maturityDate: '2027-02-23',
      closedAt: null,

      status: 'Overdue',
    },
    {
      borrowerCode: 'BR-0002',
      loanCode: 'LN-0002',

      principal: 10000,
      agreedInterest: 3000,
      agreedPayable: 13000,
      totalLoanPayments: 0,
      outstandingReceivables: 13000,

      termLabel: '3 months · 12 weeks',
      monthlyInterestRate: 10,

      totalInstallments: 12,
      paidInstallments: 0,

      releaseDate: '2026-12-23',
      firstDueDate: '2026-12-30',
      nextUnpaidDueDate: '2026-12-30',
      maturityDate: '2027-03-17',
      closedAt: null,

      status: 'Active',
    },
  ]

export const borrowerActiveLoansMockData:
  BorrowerActiveLoan[] =
    borrowerLoanHistoryMockData.flatMap(
      (loan): BorrowerActiveLoan[] => {
        if (
          loan.status !== 'Active' &&
          loan.status !== 'Overdue'
        ) {
          return []
        }

        return [
          {
            ...loan,
            status: loan.status,
          },
        ]
      },
    )
