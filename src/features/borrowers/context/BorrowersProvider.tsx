
import { useState } from 'react'

import type { ReactNode } from 'react'

import {
  BorrowersContext,
} from './borrowers.context'

import {
  borrowersMockData,
} from '../data/borrowers.mock'

import type {
  BorrowerProfile,
} from '../types/borrower.types'

interface BorrowersProviderProps {
  children: ReactNode
}

export default function BorrowersProvider({
  children,
}: BorrowersProviderProps) {
  const [borrowers, setBorrowers] =
    useState<BorrowerProfile[]>(
      () => [...borrowersMockData],
    )

  return (
    <BorrowersContext.Provider
      value={{
        borrowers,
        setBorrowers,
      }}
    >
      {children}
    </BorrowersContext.Provider>
  )
}
