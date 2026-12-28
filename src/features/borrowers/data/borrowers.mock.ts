
import type {
  BorrowerProfile,
} from '../types/borrower.types'

export const borrowersMockData: BorrowerProfile[] = [
  {
    id: 'demo-borrower-001',
    borrowerCode: 'BR-0001',
    fullName: 'Maria Santos Dela Cruz',

    contactNumber: null,
    address: null,
    remarks: null,

    status: 'Active',

    createdAt: '2026-12-01T09:00:00+08:00',
    updatedAt: '2026-12-01T09:00:00+08:00',

    archivedAt: null,
    archiveReason: null,

    financialSummary: {
      totalLoanAccounts: 1,
      activeLoanAccounts: 1,

      totalPrincipalReleased: 10000,
      totalAgreedPayable: 13000,
      totalLoanPayments: 2200,
      outstandingReceivables: 10800,
    },

    documents: [],
  },

  {
    id: 'demo-borrower-002',
    borrowerCode: 'BR-0002',
    fullName: 'Juan Reyes Garcia',

    contactNumber: null,
    address: null,
    remarks: null,

    status: 'Active',

    createdAt: '2026-12-23T09:00:00+08:00',
    updatedAt: '2026-12-23T09:00:00+08:00',

    archivedAt: null,
    archiveReason: null,

    financialSummary: {
      totalLoanAccounts: 1,
      activeLoanAccounts: 1,

      totalPrincipalReleased: 10000,
      totalAgreedPayable: 13000,
      totalLoanPayments: 0,
      outstandingReceivables: 13000,
    },

    documents: [],
  },
]
