
import type {
  PaymentTransaction,
} from '../types/payment.types'

import {
  borrowerPaymentHistoryMockData,
} from '../../borrowers/data/borrower-payments.mock'

import {
  borrowersMockData,
} from '../../borrowers/data/borrowers.mock'

export const paymentsMockData: PaymentTransaction[] =
  borrowerPaymentHistoryMockData.map((payment) => {
    const borrower = borrowersMockData.find(
      (record) =>
        record.borrowerCode === payment.borrowerCode,
    )

    return {
      id: payment.id,
      paymentCode: payment.paymentCode,

      borrowerCode: payment.borrowerCode,
      borrowerName:
        borrower?.fullName ?? 'Unknown Borrower',

      loanCode: payment.loanCode,

      paymentDate: payment.paymentDate,
      paymentMethod: payment.paymentMethod ?? 'Not specified',

      paymentType: payment.paymentType,
      status: payment.status,

      cashReceived: payment.totalReceived,

      regularAmount: payment.regularAmount,
      advanceAmount: payment.advanceAmount,
      settlementAmount: payment.settlementAmount,
      penaltyAmount: payment.penaltyAmount,

      allocations: [],

      remarks: payment.remarks,

      recordedAt: `${payment.paymentDate}T12:00:00+08:00`,
    }
  })
