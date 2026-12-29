
import { z } from 'zod'

export const borrowerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Enter the borrower’s complete name.')
    .max(150, 'Full name must not exceed 150 characters.')
    .refine(
      (value) => /\p{L}/u.test(value),
      'Full name must contain letters.',
    ),

  contactNumber: z
    .string()
    .trim()
    .max(30, 'Contact number is too long.')
    .refine(
      (value) => {
        if (value === '') return true

        if (!/^\+?[\d\s()-]+$/.test(value)) {
          return false
        }

        const digits = value.replace(/\D/g, '')

        return (
          digits.length >= 7 &&
          digits.length <= 15
        )
      },
      'Enter a valid contact number.',
    ),

  address: z
    .string()
    .trim()
    .max(
      500,
      'Address must not exceed 500 characters.',
    ),

  remarks: z
    .string()
    .trim()
    .max(
      1000,
      'Remarks must not exceed 1,000 characters.',
    ),
})

export type BorrowerFormValues =
  z.infer<typeof borrowerSchema>

export const borrowerFormDefaults: BorrowerFormValues = {
  fullName: '',
  contactNumber: '',
  address: '',
  remarks: '',
}


export const borrowerArchiveSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Please provide a reason for archiving.')
    .max(500, 'Reason must not exceed 500 characters.'),
})

export type BorrowerArchiveFormValues =
  z.infer<typeof borrowerArchiveSchema>
