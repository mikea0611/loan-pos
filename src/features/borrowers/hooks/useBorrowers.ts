
import { useContext } from 'react'

import {
  BorrowersContext,
} from '../context/borrowers.context'

export function useBorrowers() {
  const context = useContext(
    BorrowersContext,
  )

  if (!context) {
    throw new Error(
      'useBorrowers must be used within BorrowersProvider.',
    )
  }

  return context
}
