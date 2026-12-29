
import type {
  BorrowerPaymentHistoryRecord,
} from '../types/borrower.types'

export const borrowerPaymentHistoryMockData:
  BorrowerPaymentHistoryRecord[] = [
    {
      id: 'demo-payment-002',
      paymentCode: 'PAY-0002',
      borrowerCode: 'BR-0001',
      loanCode: 'LN-0001',

      paymentDate: '2026-12-15',

      paymentType: 'Regular',
      status: 'Recorded',

      regularAmount: 1084,
      advanceAmount: 16,
      settlementAmount: 0,
      penaltyAmount: 0,
      totalReceived: 1100,

      paymentMethod: null,
      remarks: null,
    },
    {
      id: 'demo-payment-001',
      paymentCode: 'PAY-0001',
      borrowerCode: 'BR-0001',
      loanCode: 'LN-0001',

      paymentDate: '2026-12-08',

      paymentType: 'Regular',
      status: 'Recorded',

      regularAmount: 1084,
      advanceAmount: 16,
      settlementAmount: 0,
      penaltyAmount: 0,
      totalReceived: 1100,

      paymentMethod: null,
      remarks: null,
    },
  ]
