import { validateBusinessDate, validateMoneyInput } from '../api/loan-pos-api'

export type Row = Record<string, unknown>
export type Args = Record<string, string | number | boolean | null | Row[]>
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export const tableNames = [
  'borrowers','loans','installments','lp_loan_balances','payments','payment_allocations',
  'advance_allocations','advance_recognitions','payment_receipts','financial_transactions',
  'financial_transaction_items','lp_financial_summary','lp_reconciliation_status','reconciliation_resolutions',
  'lp_source_checks','payment_methods','expense_categories','settings','notification_preferences',
  'reminders','activity_logs','early_settlements','settlement_items','settlement_advance_recognitions',
  'settlement_adjustments','payment_adjustments','payment_adjustment_items','financial_adjustments','reconciliation_adjustments',
] as const
export type TableName = typeof tableNames[number]
export type Snapshot = Record<TableName, Row[]> & { today: string; revision: string }
export interface Review {
  token: string
  revision: string
  before: Row
  after: Row
  effect: Row
  replayed: boolean
}
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Rpc = (name: string, args: Row) => PromiseLike<{data: unknown; error: {message: string} | null}>

function object(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
export function parseSnapshot(value: unknown): Snapshot {
  if (!object(value) || typeof value.today !== 'string' || typeof value.revision !== 'string') throw new Error('Invalid workspace response')
  validateBusinessDate(value.today)
  for (const table of tableNames) {
    const rows = value[table]
    if (!Array.isArray(rows) || !rows.every(object)) throw new Error('Missing or invalid table: ' + table)
  }
  if ((value.lp_financial_summary as Row[]).length !== 1) throw new Error('Financial summary unavailable; verify owner access')
  return value as Snapshot
}
export function parseReview(value: unknown): Review {
  if (!object(value) || typeof value.token !== 'string' || !/^[a-f0-9]{32}$/.test(value.token)
    || typeof value.revision !== 'string' || typeof value.replayed !== 'boolean'
    || !object(value.before) || !object(value.after) || !object(value.effect)) throw new Error('Invalid review response')
  for (const field of ['allocations','advance_reservations','settlement_allocations','adjustment_items']) {
    const rows = value.effect[field]
    if (rows !== undefined && (!Array.isArray(rows) || !rows.every(object))) throw new Error('Invalid review allocation response')
  }
  return value as unknown as Review
}
export function validateLocalConfig(url: string, key: string, host: string, dev: boolean) {
  if (!dev || !['localhost','127.0.0.1','[::1]'].includes(host)) throw new Error('Database mode is restricted to a local development server.')
  if (!['http://127.0.0.1:54321','http://localhost:54321'].includes(url)) throw new Error('Use the local Supabase API URL on port 54321, not your hosted project.')
  if (key.startsWith('sb_publishable_') && key.length > 20) return
  try {
    const parts = key.split('.')
    if (parts.length === 3) {
      const payload = JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/')))
      if (payload.role === 'anon') return
    }
  } catch { /* rejected below */ }
  throw new Error('Use only the local publishable or legacy anon key. Never use a secret or service-role key.')
}
export function createLiveApi(rpc: Rpc) {
  async function call(name: string, args: Row = {}) {
    const {data,error} = await rpc(name,args)
    if (error) throw new Error(error.message)
    return data
  }
  return {
    async isOwner() { return (await call('lp_is_owner')) === true },
    async snapshot() { return parseSnapshot(await call('lp_workspace_snapshot')) },
    async review(operation: string,args: Args,request: string) {
      if (!uuidPattern.test(request)) throw new Error('Invalid request identifier.')
      return parseReview(await call('lp_preview_command',{p_operation:operation,p_args:args,p_request:request}))
    },
    async commit(operation: string,args: Args,request: string,review: Review,confirmed: boolean) {
      if (confirmed !== true) throw new Error('Explicit confirmation required.')
      if (!uuidPattern.test(request)) throw new Error('Invalid request identifier.')
      parseReview(review)
      const result = await call('lp_commit_command',{p_operation:operation,p_args:args,p_request:request,p_token:review.token,p_confirm:true})
      if (typeof result !== 'string' || !uuidPattern.test(result)) throw new Error('No database record identifier returned; retry the identical command.')
      return result
    },
  }
}
export type LiveApi = ReturnType<typeof createLiveApi>
// Preserve the Phase 8-10 key encoding to recover previously uncertain requests.
export function canonicalArgs(args: Args): string {
  return JSON.stringify(Object.fromEntries(Object.entries(args).sort(([a],[b]) => a.localeCompare(b))))
}
export async function intentKey(owner: string, operation: string, args: Args) {
  const bytes = new TextEncoder().encode(JSON.stringify([owner,operation,canonicalArgs(args)]))
  const hash = await crypto.subtle.digest('SHA-256',bytes)
  return 'loan-pos-local-v8:' + Array.from(new Uint8Array(hash), v => v.toString(16).padStart(2,'0')).join('')
}
export function getIntent(storage: StorageLike, key: string, makeId: () => string = () => crypto.randomUUID()) {
  const existing = storage.getItem(key)
  if (existing !== null) {
    if (!uuidPattern.test(existing)) throw new Error('Stored transaction identifier is invalid; investigate before retrying.')
    return existing
  }
  const id = makeId()
  if (!uuidPattern.test(id)) throw new Error('Could not generate a valid transaction identifier.')
  storage.setItem(key,id)
  if (storage.getItem(key) !== id) throw new Error('Could not persist the transaction identifier.')
  return id
}
export function validateAmount(value: string,positive = false) { return validateMoneyInput(value,positive) }
export function display(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return String(value)
}
export function peso(value: unknown): string {
  if (value === null || value === undefined) return 'N/A'
  const raw = String(value)
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(raw)) return raw
  const [w,f=''] = raw.split('.')
  return (w.startsWith('-') ? '-₱' : '₱') + w.replace(/^-/,'').replace(/\B(?=(\d{3})+(?!\d))/g,',') + '.' + f.padEnd(2,'0')
}
export function csvCell(value: unknown): string {
  let text = display(value)
  // Prevent spreadsheet formula interpretation of untrusted borrower descriptions.
  const first = Array.from(text).find(ch => ch.trim() !== '' && ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127)
  const startsWithControl = text.length > 0 && (text.charCodeAt(0) < 32 || text.charCodeAt(0) === 127)
  if ((startsWithControl || (first !== undefined && '=+@-'.includes(first))) && !/^-?\d+(?:\.\d+)?$/.test(text)) text = "'" + text
  return '"' + text.replace(/"/g,'""') + '"'
}
export function csvText(columns: {key:string;label:string}[], rows: Row[]) {
  return '\uFEFF' + [columns.map(c => csvCell(c.label)).join(','), ...rows.map(row => columns.map(c => csvCell(row[c.key])).join(','))].join('\r\n')
}
