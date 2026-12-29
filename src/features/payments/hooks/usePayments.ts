
import { useContext } from 'react'

import {
  PaymentsContext,
} from '../context/payments.context'

export function usePayments() {
  const context = useContext(PaymentsContext)

  if (!context) {
    throw new Error(
      'usePayments must be used within PaymentsProvider.',
    )
  }

  return context
}
