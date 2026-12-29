import type { LoanPlan, LoanTermsInput, PlannedInstallment } from '../types/loan.types'

// Technical browser guard, not a business term limit.
export const MAX_DEMO_INSTALLMENTS = 5200

function scaledDecimal(value: string, digits: number, label: string): bigint {
  const clean = value.trim()
  if (!new RegExp(`^\\d+(?:\\.\\d{1,${digits}})?$`).test(clean)) {
    throw new Error(`${label} must be a non-negative decimal with at most ${digits} decimal places.`)
  }
  const [whole, fraction = ''] = clean.split('.')
  return BigInt(whole) * (10n ** BigInt(digits)) +
    BigInt(fraction.padEnd(digits, '0') || '0')
}

function asMoney(cents: bigint): number {
  if (cents > BigInt(Number.MAX_SAFE_INTEGER) || cents < 0n) {
    throw new Error('Amount exceeds supported monetary precision.')
  }
  const value = Number(cents) / 100
  if (BigInt(Math.round(value * 100)) !== cents) {
    throw new Error('Amount cannot be represented exactly to the centavo.')
  }
  return value
}

function positiveInteger(value: string, label: string): number {
  if (!/^\d+$/.test(value.trim())) {
    throw new Error(`${label} must be a positive whole number.`)
  }
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error(`${label} must be a positive whole number.`)
  }
  return parsed
}

export function isLoanDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function getLoanToday(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date())
  return ['year', 'month', 'day']
    .map((type) => parts.find((part) => part.type === type)?.value ?? '')
    .join('-')
}

export function addLoanDays(date: string, days: number): string {
  if (!isLoanDate(date) || !Number.isSafeInteger(days)) throw new Error('Invalid schedule date.')
  const result = new Date(`${date}T00:00:00Z`)
  result.setUTCDate(result.getUTCDate() + days)
  const iso = result.toISOString().slice(0, 10)
  if (!isLoanDate(iso)) throw new Error('Schedule date exceeds supported calendar range.')
  return iso
}

export function nextLoanReference(codes: string[]): string {
  let max = 0
  for (const code of codes) {
    const match = /^LN-(\d+)$/.exec(code)
    if (match) {
      const value = Number(match[1])
      if (!Number.isSafeInteger(value)) throw new Error('Invalid loan reference sequence.')
      max = Math.max(max, value)
    }
  }
  if (!Number.isSafeInteger(max + 1)) throw new Error('Loan reference sequence exhausted.')
  return `LN-${String(max + 1).padStart(4, '0')}`
}

export function calculateLoanPlan(input: LoanTermsInput): LoanPlan {
  const principal = scaledDecimal(input.principal, 2, 'Principal')
  if (principal === 0n) throw new Error('Principal must be greater than zero.')
  if (!isLoanDate(input.releaseDate) || !isLoanDate(input.firstDueDate)) {
    throw new Error('Enter valid release and first due dates.')
  }
  if (input.firstDueDate <= input.releaseDate) {
    throw new Error('First due date must be after the release date.')
  }

  let count: number
  let totalInterest: bigint
  let monthlyInterestRate: number | null = null
  let termLabel: string

  if (input.termMode === 'monthly') {
    const months = positiveInteger(input.months, 'Months')
    if (months > MAX_DEMO_INSTALLMENTS / 4) throw new Error('Schedule exceeds browser technical limit.')
    count = months * 4
    const rate = scaledDecimal(input.monthlyRate, 4, 'Monthly interest rate')
    if (rate > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Rate exceeds supported precision.')
    monthlyInterestRate = Number(rate) / 10000
    // Percent*10,000 is divided by 100*10,000; round half up to centavos.
    totalInterest = (principal * rate * BigInt(months) + 500000n) / 1000000n
    termLabel = `${months} month${months === 1 ? '' : 's'} · ${count} weeks`
  } else if (input.termMode === 'custom-weekly') {
    count = positiveInteger(input.weeks, 'Weeks')
    totalInterest = scaledDecimal(input.customInterest, 2, 'Agreed total interest')
    termLabel = `${count} custom week${count === 1 ? '' : 's'}`
  } else {
    throw new Error('Invalid loan term mode.')
  }

  if (count > MAX_DEMO_INSTALLMENTS) throw new Error('Schedule exceeds browser technical limit.')
  const payable = principal + totalInterest
  const n = BigInt(count)
  const weekly = ((payable + n * 100n - 1n) / (n * 100n)) * 100n
  const finalPayment = payable - weekly * (n - 1n)
  if (finalPayment <= 0n) {
    throw new Error('Whole-peso rounding leaves no positive final installment. Review the agreed term and amount.')
  }
  const regularInterest = totalInterest / n
  const finalInterest = totalInterest - regularInterest * (n - 1n)
  if (regularInterest > weekly || finalInterest > finalPayment) {
    throw new Error('Rounded installments cannot accommodate the agreed weekly interest. Review the terms.')
  }

  const installments: PlannedInstallment[] = []
  for (let i = 0; i < count; i++) {
    const last = i === count - 1
    const scheduled = last ? finalPayment : weekly
    const interest = last ? finalInterest : regularInterest
    installments.push({
      installmentNumber: i + 1,
      dueDate: addLoanDays(input.firstDueDate, i * 7),
      scheduledAmount: asMoney(scheduled),
      interestAmount: asMoney(interest),
      principalAmount: asMoney(scheduled - interest),
    })
  }

  return {
    principal: asMoney(principal), agreedInterest: asMoney(totalInterest),
    agreedPayable: asMoney(payable), monthlyInterestRate, termLabel,
    totalInstallments: count, releaseDate: input.releaseDate,
    firstDueDate: input.firstDueDate, maturityDate: installments[count - 1].dueDate,
    installments,
  }
}
