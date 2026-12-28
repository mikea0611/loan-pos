
import { createContext } from 'react'

import type {
  Dispatch,
  SetStateAction,
} from 'react'

import type {
  BorrowerProfile,
} from '../types/borrower.types'

export interface BorrowersContextValue {
  borrowers: BorrowerProfile[]

  setBorrowers: Dispatch<
    SetStateAction<BorrowerProfile[]>
  >
}

export const BorrowersContext =
  createContext<BorrowersContextValue | null>(
    null,
  )
