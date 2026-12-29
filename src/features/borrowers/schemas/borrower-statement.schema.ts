
import { z } from 'zod'

import type {
  BorrowerStatementFilters,
} from '../types/borrower-statement.types'

// ========================================
// Date Validation
// ========================================

export function isValidStatementDate(
  value: string,
): boolean {
  const datePattern = /^\d{4}-\d{2}-\d{2}$/

  if (!datePattern.test(value)) {
    return false
  }

  const date = new Date(
    `${value}T00:00:00.000Z`,
  )

  if (Number.isNaN(date.getTime())) {
    return false
  }

  return (
    date.toISOString().slice(0, 10) === value
  )
}

// ========================================
// Statement Validation Schema
// ========================================

export const borrowerStatementSchema = z
  .object({
    loanCode: z
      .string()
      .trim()
      .min(
        1,
        'Please select a loan account.',
      ),

    dateRange: z.enum([
      'all',
      'month',
      'year',
      'custom',
    ]),

    startDate: z.string(),

    endDate: z.string(),
  })
  .superRefine((values, context) => {
    // Date inputs are only required
    // when using a custom date range.

    if (values.dateRange !== 'custom') {
      return
    }

    const hasStartDate =
      values.startDate.trim().length > 0

    const hasEndDate =
      values.endDate.trim().length > 0

    const validStartDate =
      isValidStatementDate(values.startDate)

    const validEndDate =
      isValidStatementDate(values.endDate)

    // Validate start date.

    if (!hasStartDate) {
      context.addIssue({
        code: 'custom',
        path: ['startDate'],
        message: 'Please select a start date.',
      })
    } else if (!validStartDate) {
      context.addIssue({
        code: 'custom',
        path: ['startDate'],
        message: 'Please enter a valid start date.',
      })
    }

    // Validate end date.

    if (!hasEndDate) {
      context.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'Please select an end date.',
      })
    } else if (!validEndDate) {
      context.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'Please enter a valid end date.',
      })
    }

    // Validate chronological order.

    if (
      validStartDate &&
      validEndDate &&
      values.endDate < values.startDate
    ) {
      context.addIssue({
        code: 'custom',
        path: ['endDate'],
        message:
          'End date must not be earlier than start date.',
      })
    }
  })

// ========================================
// Statement Form Values
// ========================================

export type BorrowerStatementFormValues =
  z.infer<typeof borrowerStatementSchema>

// ========================================
// Default Statement Filters
// ========================================

export const borrowerStatementDefaults:
  BorrowerStatementFilters = {
    loanCode: 'all',
    dateRange: 'all',
    startDate: '',
    endDate: '',
  }
