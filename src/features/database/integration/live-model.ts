import type { DashboardData, DashboardCollection, DashboardPeriod, ActivityType } from '../../dashboard/types/dashboard.types'
import type { ReportChart } from '../../reports/types/report.types'
import type { BorrowersSummary } from '../../borrowers/types/borrower.types'
import type { CollectionWeekDay } from '../../collections/types/collection.types'
import { display, type Row, type Snapshot } from '../live/live-api'
import { dateFormats, type DateFormat } from '../../settings/types/settings.types'
import type { Column, Command, Module } from '../live/live-commands'

export function column(key:string,label:string,money=false):Column { return {key,label,money} }
export function snapshotDateFormat(s:Snapshot):DateFormat {
  const value=s.settings.find(r=>r.key==='date_format')?.value
  return dateFormats.find(format=>format===value)??'YYYY-MM-DD'
}
export function cents(value: unknown): bigint {
  const raw = String(value)
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(raw)) throw new Error('Invalid database money: ' + raw)
  const [whole, fraction = ''] = raw.replace(/^-/, '').split('.')
  return (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))) * (raw.startsWith('-') ? -1n : 1n)
}

export function decimal(value: bigint): string {
  const absolute = value < 0n ? -value : value
  return (value < 0n ? '-' : '') + String(absolute / 100n) + '.' + String(absolute % 100n).padStart(2, '0')
}

// Number is used only at the boundary of existing presentation components.
export function amount(value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < -BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Amount exceeds the display precision limit.')
  return Number(value) / 100
}

export function sum(rows: Row[], key: string): bigint {
  return rows.reduce((total, row) => total + cents(row[key]), 0n)
}

export function dateShift(date: string, days: number) {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function weekStart(date: string) {
  const day = new Date(date + 'T00:00:00Z').getUTCDay()
  return dateShift(date, -((day + 6) % 7))
}

export type Period = 'Today' | DashboardPeriod | 'Last Month' | 'Custom'
export function periodBounds(today: string, period: Period, from = '', to = ''): [string, string] {
  switch (period) {
    case 'Today': return [today, today]
    case 'This Week': { const start = weekStart(today); return [start, dateShift(start, 6)] }
    case 'This Month': {
      const next = new Date(today.slice(0, 7) + '-01T00:00:00Z')
      next.setUTCMonth(next.getUTCMonth() + 1)
      return [today.slice(0, 7) + '-01', dateShift(next.toISOString().slice(0, 10), -1)]
    }
    case 'Last Month': {
      const previousEnd=dateShift(today.slice(0,7)+'-01',-1)
      return [previousEnd.slice(0,7)+'-01',previousEnd]
    }
    case 'This Year': return [today.slice(0, 4) + '-01-01', today.slice(0, 4) + '-12-31']
    case 'Custom': return [from, to]
    case 'All Time': return ['', '']
  }
}
export function inPeriod(date: unknown, bounds: [string, string]) {
  const d = String(date ?? '').slice(0, 10)
  return Boolean(d && (!bounds[0] || d >= bounds[0]) && (!bounds[1] || d <= bounds[1]))
}

export function activeLoans(s: Snapshot) { return s.lp_loan_balances.filter(l => l.status === 'active') }
export function borrowerLoans(s: Snapshot, borrower: Row) { return s.lp_loan_balances.filter(l => l.borrower_id === borrower.id) }
export function borrowerSummary(s: Snapshot): BorrowersSummary {
  const registered = s.borrowers.filter(b => b.status === 'active')
  const activeBorrowers = new Set(activeLoans(s).map(l => l.borrower_id))
  const withActiveLoans = registered.filter(b => activeBorrowers.has(b.id)).length
  return { totalBorrowers: registered.length, withActiveLoans, noActiveLoans: registered.length - withActiveLoans, archivedBorrowers: s.borrowers.filter(b => b.status === 'archived').length }
}
export function borrowerDirectory(s: Snapshot): Row[] {
  const groups = new Map<unknown, Row[]>()
  for (const loan of s.lp_loan_balances) {
    const group = groups.get(loan.borrower_id)
    if (group) group.push(loan)
    else groups.set(loan.borrower_id, [loan])
  }
  return s.borrowers.map(b => {
    const loans = groups.get(b.id) ?? []
    const active = loans.filter(l => l.status === 'active')
    return { ...b, active_count: active.length, loan_count: loans.filter(l => l.release_date != null).length, outstanding: decimal(sum(active, 'loan_balance')) }
  })
}
export function borrowerForLoan(s: Snapshot, loanId: unknown) {
  const loan = s.loans.find(l => l.id === loanId)
  return s.borrowers.find(b => b.id === loan?.borrower_id)
}
export function schedules(s: Snapshot): Row[] {
  const loans = new Map(s.loans.map(l => [l.id, l]))
  const borrowers = new Map(s.borrowers.map(b => [b.id, b]))
  return s.installments.flatMap<Row>(i => {
    const l = loans.get(i.loan_id)
    if (!l || l.release_date == null) return []
    const paid = cents(i.principal_paid) + cents(i.interest_paid)
    const waived = cents(i.principal_waived) + cents(i.interest_waived)
    const remaining = cents(i.remaining_amount)
    const due = String(i.due_date)
    const status = l.status === 'settled_early' && waived > 0n ? 'Closed by Settlement' :
      remaining === 0n ? 'Paid' : due < s.today ? (paid > 0n ? 'Overdue–Partial' : 'Delayed') :
      paid > 0n ? 'Partial' : due === s.today ? 'Due Today' : 'Upcoming'
    return [{ ...i, status, loan_reference: l.reference, loan_status: l.status,
      borrower_name: borrowers.get(l.borrower_id)?.full_name ?? 'Unknown borrower',
      credited: decimal(paid), waived: decimal(waived),
      penalty_remaining: decimal(cents(i.penalty_assessed) - cents(i.penalty_paid)) }]
  }).sort((a,b) => String(a.due_date).localeCompare(String(b.due_date)) || Number(a.sequence_no) - Number(b.sequence_no))
}

export function collectionView(row: Row): DashboardCollection {
  return { id: String(row.id), borrowerName: display(row.borrower_name), loanCode: display(row.loan_reference), dueDate: String(row.due_date),
    scheduledAmount: amount(cents(row.scheduled_amount)), creditedAmount: amount(cents(row.credited)), remainingAmount: amount(cents(row.remaining_amount)),
    status: row.status as DashboardCollection['status'] }
}
export function calendar(s: Snapshot): CollectionWeekDay[] {
  const rows = schedules(s)
  return Array.from({length: 7}, (_,i) => {
    const date = dateShift(weekStart(s.today), i)
    const matching = rows.filter(r => r.due_date === date && r.loan_status === 'active' && cents(r.remaining_amount) > 0n)
    return { date, label: new Intl.DateTimeFormat('en-PH', {weekday:'short', timeZone:'UTC'}).format(new Date(date+'T00:00:00Z')),
      dayNumber: Number(date.slice(-2)), expectedAmount: amount(sum(matching,'remaining_amount')), installmentCount: matching.length, isToday: date === s.today }
  })
}

export function ledgerPeriod(s: Snapshot, bounds: [string,string]) {
  const transactions = s.financial_transactions.filter(t => inPeriod(t.effective_date,bounds) && String(t.effective_date) <= s.today)
  const ids = new Set(transactions.map(t => t.id))
  const items = s.financial_transaction_items.filter(i => ids.has(i.transaction_id))
  const component = (key:string) => sum(items.filter(i=>i.component===key),'amount')
  // Recognition is not cash. Include actual refunds and reversing postings using signed ledger cash.
  const transactionKinds = new Map(s.financial_transactions.map(t => [t.id, t.kind]))
  const receipts = transactions.filter(t => t.kind === 'payment_received' || t.kind === 'payment_refund' ||
    (t.kind === 'reversal' && transactionKinds.get(t.reverses_id) === 'payment_received'))
  const actualProfit = component('interestRecognized') + component('penaltyReceived') - component('expense') -
    component('salary') - component('missingLoss') + component('missingRecovered') - component('principalWaived')
  return { transactions, items, component, actualProfit, collections: sum(receipts, 'cash_delta'),
    cashIn: sum(transactions.filter(t=>cents(t.cash_delta)>0n),'cash_delta'),
    cashOut: -sum(transactions.filter(t=>cents(t.cash_delta)<0n),'cash_delta'),
    netCash: sum(transactions,'cash_delta') }
}
export function ledgerCharts(s:Snapshot,bounds:[string,string]):ReportChart[] {
  const months=[...new Set(ledgerPeriod(s,bounds).transactions.map(t=>String(t.effective_date).slice(0,7)))].sort()
  const groups=months.map(month=>{
    const [start,end]=periodBounds(month+'-01','This Month')
    const clipped:[string,string]=[bounds[0]&&bounds[0]>start?bounds[0]:start,bounds[1]&&bounds[1]<end?bounds[1]:end]
    return {month,ledger:ledgerPeriod(s,clipped)}
  })
  const number=(v:bigint)=>{amount(v);return Number(v)}
  return [{id:'live-cash',title:'Cash Inflows & Outflows',description:'Signed ledger cash movements by effective month; recognition is not cash.',style:'bar',
      series:[{label:'Cash In',color:'#15803d',values:groups.map(g=>({month:g.month,amount:number(g.ledger.cashIn)}))},{label:'Cash Out',color:'#d97706',values:groups.map(g=>({month:g.month,amount:number(g.ledger.cashOut)}))}]},
    {id:'live-profit',title:'Actual Profit',description:'Recognized interest and penalties less expenses, salaries and losses, including principal waivers and loss recovery.',style:'line',
      series:[{label:'Net recognized profit',color:'#14664a',values:groups.map(g=>({month:g.month,amount:number(g.ledger.actualProfit)}))}]}]
}
export function sourceFaults(s: Snapshot) {
  return s.lp_source_checks.filter(r => cents(r.expected_cash) !== cents(r.ledger_cash) ||
    ['regular_difference','advance_difference','penalty_difference'].some(k => cents(r[k]) !== 0n))
}
export function dashboardData(s: Snapshot): DashboardData {
  const summary = s.lp_financial_summary[0]
  const metric = (key:string) => amount(cents(summary[key]))
  const dueRows = schedules(s)
  const open = dueRows.filter(r=>r.loan_status==='active')
  const periods: DashboardPeriod[] = ['This Week','This Month','This Year','All Time']
  const chart = Object.fromEntries(periods.map(period => {
    const bounds = periodBounds(s.today,period)
    const groups = new Map<string,{expected:bigint;actual:bigint}>()
    for(const row of dueRows.filter(r=>inPeriod(r.due_date,bounds))) {
      const label = ['This Year','All Time'].includes(period) ? String(row.due_date).slice(0,7) : String(row.due_date)
      const group = groups.get(label) ?? {expected:0n,actual:0n}
      // Waived balance is no longer collectible, but credited amounts are not cash collected on that date.
      group.expected += cents(row.scheduled_amount) - cents(row.waived)
      group.actual += cents(row.credited)
      groups.set(label,group)
    }
    return [period, [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([label,p])=>({label,expected:amount(p.expected),actual:amount(p.actual)}))]
  })) as DashboardData['collectionChart']
  const warnings: DashboardData['warnings'] = []
  if (cents(summary.expected_cash) < 0n) warnings.push({id:'cash',severity:'error',title:'Negative expected cash',description:'Review the cash movement ledger.',actionPath:'/capital-cash-flow'})
  if (cents(summary.consistency_difference) !== 0n || sourceFaults(s).length) warnings.push({id:'ledger',severity:'error',title:'Ledger discrepancy',description:'Review source-to-ledger consistency before making additional postings.',actionPath:'/reports'})
  if (s.lp_reconciliation_status.some(r=>['partial','unresolved'].includes(String(r.resolution_status)))) warnings.push({id:'counts',severity:'warning',title:'Unresolved cash counts',description:'Review the recorded reconciliation discrepancies.',actionPath:'/capital-cash-flow?tab=reconciliation'})
  const activityType = (v:unknown):ActivityType => ({borrower:'Borrower',loan:'Loan',payment:'Payment',financial_transaction:'Financial'} as Record<string,ActivityType>)[String(v)] ?? 'System'
  return {
    asOfDate:s.today,
    summary:{availableFunds:metric('expected_cash'),activeLoans:activeLoans(s).length,outstandingReceivables:amount(sum(activeLoans(s),'loan_balance')),
      totalCollections:amount(ledgerPeriod(s,['','']).collections),actualNetProfit:metric('actual_profit'),projectedNetProfit:metric('projected_profit')},
    capitalRecovery:{totalInvestedCapital:metric('lifetime_invested'),netContributedCapital:metric('net_capital'),availableFunds:metric('expected_cash'),principalRecovered:metric('principal_recovered')},
    collectionChart:chart,
    todayCollections:open.filter(r=>r.due_date===s.today).map(collectionView),
    overdueCollections:open.filter(r=>String(r.due_date)<s.today&&cents(r.remaining_amount)>0n).map(collectionView),
    recentActivity:s.activity_logs.map(r=>({id:String(r.id),type:activityType(r.entity_type),title:display(r.action).replace(/_/g,' '),description:display(r.reference)+' · '+display(r.entity_type),timestamp:String(r.created_at)})),
    warnings,
  }
}

// URL references are resolved to actual UUIDs, never forwarded as database identifiers.
export function resolveId(rows: Row[], value: string | null) {
  if(!value)return undefined
  return rows.find(r => r.id === value || r.reference === value)?.id
}
export function commandDefaults(command: Command, s: Snapshot, params: URLSearchParams, profile?: Row): Record<string,string> {
  const values: Record<string,string> = {}
  for (const [key,rows] of [['borrower',s.borrowers],['loan',s.loans],['installment',s.installments],['payment',s.payments],['settlement',s.early_settlements],['reminder',s.reminders],['count',s.lp_reconciliation_status],['transaction',s.financial_transactions],['method',s.payment_methods]] as const) {
    const resolved = key === 'borrower' && profile ? profile.id : resolveId(rows,params.get(key))
    if (typeof resolved === 'string' && command.fields.some(f=>f.key===key&&f.options?.some(o=>o.value===resolved))) values[key]=resolved
  }
  if(command.name==='update_borrower' && values.borrower) {
    const b=s.borrowers.find(r=>r.id===values.borrower)
    if(b) Object.assign(values,{name:String(b.full_name??''),contact:String(b.contact_number??''),address:String(b.address??''),remarks:String(b.remarks??'')})
  }
  if(command.name==='archive_borrower' && values.borrower) {
    values.archive=String(s.borrowers.find(r=>r.id===values.borrower)?.status!=='archived')
  }
  if(command.name==='payment_method' && values.method) {
    const m=s.payment_methods.find(r=>r.id===values.method)
    if(m)Object.assign(values,{name:String(m.name??''),active:String(m.active===true)})
  }
  return values
}
export function operationFor(module: Module, action: string | null): string {
  if (!action) return ''
  const aliases: Partial<Record<Module,Record<string,string>>> = {
    Borrowers:{add:'register_borrower',edit:'update_borrower',archive:'archive_borrower',restore:'archive_borrower'},
    Loans:{create:'create_loan'},Payments:{record:'record_payment'},'Capital & Cash Flow':{record:'record_finance'},
  }
  return aliases[module]?.[action] ?? action
}
