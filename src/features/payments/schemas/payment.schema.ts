
import { z } from 'zod'

export const paymentSchema = z.object({
  borrowerCode: z.string().min(
    1,
    'Select a borrower.',
  ),

  loanCode: z.string().min(
    1,
    'Select a loan account.',
  ),

  paymentDate: z.string().refine(
    (value) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false
      }

      const date = new Date(`${value}T00:00:00Z`)

      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      )
    },
    'Enter a valid payment date.',
  ),

  paymentMethod: z.enum([
    'Cash',
    'GCash',
    'Bank Transfer',
    'Other',
  ]),

  cashReceived: z.number()
    .finite()
    .positive('Payment must be greater than zero.')
    .refine(
      (value) =>
        Math.round(value * 100) === value * 100,
      'Payment can only have two decimal places.',
    ),

  penaltyAmount: z.number()
    .finite()
    .min(0, 'Penalty cannot be negative.')
    .refine(
      (value) =>
        Math.round(value * 100) === value * 100,
      'Penalty can only have two decimal places.',
    ),

  acceptAdvance: z.boolean(),

  remarks: z.string()
    .max(500, 'Remarks cannot exceed 500 characters.'),
}).superRefine((values, context) => {
  if (values.penaltyAmount > values.cashReceived) {
    context.addIssue({
      code: 'custom',
      path: ['penaltyAmount'],
      message: 'Penalty cannot exceed cash received.',
    })
  }
})

export type PaymentFormSchemaValues =
  z.infer<typeof paymentSchema>
