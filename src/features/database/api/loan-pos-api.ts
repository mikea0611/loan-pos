/** Phase 7 typed RPC boundary. Existing frontend stays in demo mode until live integration is approved. */
export type RpcTransport = (
  name: string,
  args: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>

export type MoneyInput = string
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function validateMoneyInput(value: MoneyInput, positive = false): MoneyInput {
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(value)) throw new Error('Enter a non-negative peso amount with at most two decimal places.')
  const [whole, fraction = ''] = value.split('.')
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))
  if (positive && cents === 0n) throw new Error('Amount must be greater than zero.')
  return (cents / 100n).toString() + '.' + (cents % 100n).toString().padStart(2, '0')
}

export function validateBusinessDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Use an ISO calendar date.')
  const date = new Date(value + 'T00:00:00Z')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error('Invalid calendar date.')
  return value
}

export function newRequestId() { return crypto.randomUUID() }
function uuid(value: string) {
  if (!uuidPattern.test(value)) throw new Error('Valid UUID required.')
  return value
}
function optionalId(value?: string | null) { return value ? uuid(value) : null }
function confirmed(value: boolean) {
  if (value !== true) throw new Error('Explicit confirmation required.')
  return true
}
export class LoanPosRpcError extends Error {
  readonly code: string | undefined
  constructor(message: string, code?: string) {
    super(message)
    this.name = 'LoanPosRpcError'
    this.code = code
  }
}
interface Confirmation { requestId: string; confirmed: boolean }
interface BorrowerInput extends Confirmation { name: string; contact?: string; address?: string; remarks?: string; duplicateReviewed?: boolean }
interface LoanInput extends Confirmation {
  borrowerId: string; principal: MoneyInput; term: { mode: 'monthly'; months: number; monthlyRate: string } | { mode: 'custom-weekly'; weeks: number; interest: MoneyInput }
  proposedReleaseDate: string; firstDueDate: string; remarks?: string
}
interface ReleaseInput extends Confirmation { loanId: string; date: string; reason?: string }
interface PaymentInput extends Confirmation {
  loanId: string; date: string; regular: MoneyInput; advance: MoneyInput; penalty: MoneyInput
  methodId?: string; manualMethod?: string; externalReference?: string; reason?: string
  duplicateReviewed?: boolean; confirmFutureAdvance?: boolean
}
export type ManualFinancialKind =
 | 'initial_capital' | 'additional_capital' | 'capital_withdrawal' | 'profit_withdrawal'
 | 'expense' | 'salary' | 'missing_funds_recovery'

interface FinanceInput extends Confirmation {
  kind: ManualFinancialKind; date: string; amount: MoneyInput; description: string; reason?: string
  categoryId?: string; recipient?: string; salaryPeriod?: string; relatedLossId?: string
}
interface CashCountInput extends Confirmation {
  date: string; actual: MoneyInput; breakdown?: { label: string; amount: MoneyInput }[]
  relatedCountId?: string; reason?: string
}
interface ResolutionInput extends Confirmation { countId: string; amount: MoneyInput; reason: string }
interface PenaltyInput extends Confirmation { installmentId: string; amount: MoneyInput; reason: string }

/**
 * Create with a Supabase instance that has an authenticated owner session:
 * createLoanPosApi((name, args) => supabase.rpc(name, args))
 * Keep the request UUID and confirmed inputs unchanged across a network retry.
 * Never call with a service-role key in browser code.
 */
export function createLoanPosApi(transport: RpcTransport) {
  async function call(name: string, args: Record<string, unknown>): Promise<unknown> {
    const result = await transport(name, args)
    if (result.error) throw new LoanPosRpcError(result.error.message, result.error.code)
    return result.data
  }
  async function write(name: string, input: Confirmation, args: Record<string, unknown>): Promise<string> {
    const result = await call(name, { ...args, p_request: uuid(input.requestId), p_confirm: confirmed(input.confirmed) })
    if (typeof result !== 'string' || !uuidPattern.test(result)) throw new Error('Database did not return a record UUID.')
    return result
  }
  return {
    async isOwner() {
      const result = await call('lp_is_owner', {})
      if (typeof result !== 'boolean') throw new Error('Invalid owner-check response.')
      return result
    },
    registerBorrower(input: BorrowerInput) {
      return write('lp_register_borrower', input, {
        p_name: input.name, p_contact: input.contact ?? null, p_address: input.address ?? null,
        p_remarks: input.remarks ?? null, p_duplicate_reviewed: input.duplicateReviewed ?? false,
      })
    },
    createLoan(input: LoanInput) {
      const term = input.term
      if (term.mode === 'monthly' && !/^\d{1,6}(?:\.\d{1,4})?$/.test(term.monthlyRate)) throw new Error('Invalid monthly rate.')
      const count = term.mode === 'monthly' ? term.months : term.weeks
      if (!Number.isSafeInteger(count) || count < 1 || count > (term.mode === 'monthly' ? 1300 : 5200)) throw new Error('Invalid loan term.')
      return write('lp_create_loan', input, {
        p_borrower: uuid(input.borrowerId), p_principal: validateMoneyInput(input.principal, true),
        p_mode: term.mode, p_months: term.mode === 'monthly' ? term.months : null,
        p_weeks: term.mode === 'custom-weekly' ? term.weeks : null,
        p_rate: term.mode === 'monthly' ? term.monthlyRate : null,
        p_custom_interest: term.mode === 'custom-weekly' ? validateMoneyInput(term.interest) : null,
        p_release: validateBusinessDate(input.proposedReleaseDate), p_first_due: validateBusinessDate(input.firstDueDate),
        p_remarks: input.remarks ?? null,
      })
    },
    releaseLoan(input: ReleaseInput) {
      return write('lp_release_loan', input, { p_loan: uuid(input.loanId), p_date: validateBusinessDate(input.date), p_reason: input.reason ?? null })
    },
    recordPayment(input: PaymentInput) {
      return write('lp_record_payment', input, {
        p_loan: uuid(input.loanId), p_date: validateBusinessDate(input.date),
        p_regular: validateMoneyInput(input.regular), p_advance: validateMoneyInput(input.advance), p_penalty: validateMoneyInput(input.penalty),
        p_method: optionalId(input.methodId), p_manual_method: input.manualMethod ?? null,
        p_external_reference: input.externalReference ?? null, p_reason: input.reason ?? null,
        p_duplicate_reviewed: input.duplicateReviewed ?? false, p_confirm_future_advance: input.confirmFutureAdvance ?? false,
      })
    },
    async recognizeDueAdvances(confirm: boolean) {
      const result = await call('lp_recognize_due_advances', { p_confirm: confirmed(confirm) })
      if (typeof result !== 'number' || !Number.isSafeInteger(result) || result < 0) throw new Error('Invalid recognition response.')
      return result
    },
    assessPenalty(input: PenaltyInput) {
      return write('lp_assess_penalty', input, { p_installment: uuid(input.installmentId), p_amount: validateMoneyInput(input.amount, true), p_reason: input.reason })
    },
    recordFinancialTransaction(input: FinanceInput) {
      return write('lp_record_financial_transaction', input, {
        p_kind: input.kind, p_date: validateBusinessDate(input.date), p_amount: validateMoneyInput(input.amount, true),
        p_description: input.description, p_reason: input.reason ?? null,
        p_category: optionalId(input.categoryId), p_recipient: input.recipient ?? null,
        p_salary_period: input.salaryPeriod ?? null, p_loss: optionalId(input.relatedLossId),
      })
    },
    recordCashCount(input: CashCountInput) {
      return write('lp_record_cash_count', input, {
        p_date: validateBusinessDate(input.date), p_actual: validateMoneyInput(input.actual),
        p_breakdown: (input.breakdown ?? []).map(item => ({ label: item.label, amount: validateMoneyInput(item.amount) })),
        p_related: optionalId(input.relatedCountId), p_reason: input.reason ?? null,
      })
    },
    resolveCashCount(input: ResolutionInput) {
      return write('lp_resolve_cash_count', input, { p_count: uuid(input.countId), p_amount: validateMoneyInput(input.amount, true), p_reason: input.reason })
    },
    changeSetting(input: Confirmation & { key: 'date_format' | 'default_monthly_rate' | 'allow_manual_method'; value: string | number | boolean; reason?: string }) {
      return write('lp_change_setting', input, { p_key: input.key, p_value: input.value, p_reason: input.reason ?? null })
    },
    savePaymentMethod(input: Confirmation & { methodId?: string; name: string; active: boolean }) {
      return write('lp_save_payment_method', input, { p_method: optionalId(input.methodId), p_name: input.name, p_active: input.active })
    },
  }
}
