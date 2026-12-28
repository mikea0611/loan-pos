
import type {
  BorrowerActiveLoan,
} from '../types/borrower.types'

export const borrowerActiveLoansMockData:
  BorrowerActiveLoan[] = [
    {
      borrowerCode: 'BR-0001',
      loanCode: 'LN-0001',

      principal: 10000,
      agreedPayable: 13000,
      outstandingReceivables: 10800,

      totalInstallments: 12,
      paidInstallments: 2,

      releaseDate: '2026-12-01',
      nextUnpaidDueDate: '2026-12-22',

      status: 'Overdue',
    },
    {
      borrowerCode: 'BR-0002',
      loanCode: 'LN-0002',

      principal: 10000,
      agreedPayable: 13000,
      outstandingReceivables: 13000,

      totalInstallments: 12,
      paidInstallments: 0,

      releaseDate: '2026-12-23',
      nextUnpaidDueDate: '2026-12-30',

      status: 'Active',
    },
  ]
