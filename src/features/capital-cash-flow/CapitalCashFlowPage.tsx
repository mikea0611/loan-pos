import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, ClipboardCheck, Download, Plus, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import PageHeader from '@/components/shared/PageHeader'
import { formatCurrency } from '@/utils/formatters'
import { usePayments } from '../payments/hooks/usePayments'
import { paymentsMockData } from '../payments/data/payments.mock'
import type { CashReconciliation, FinancialEntry, FinancialSummary } from './types/finance.types'
import { cents, checkFinance, isReversed, legacyExcelChecker, remainingLoss, transactionStatus } from './utils/finance-ledger.utils'
import { countStatus, currentCountBalance, resolvedAmount, unresolvedAmount } from './utils/reconciliation.utils'
import { checkLinkedSources, remainingPlannedInterest } from './utils/loan-finance.utils'
import FinancialTransactionDialog from './components/FinancialTransactionDialog'
import CashCountDialog from './components/CashCountDialog'
import FinanceActionDialog from './components/FinanceActionDialog'
import type { FinanceAction } from './components/FinanceActionDialog'

const money = (value: number) => formatCurrency(value / 100)
const tabs = ['Overview', 'Transactions', 'Capital Recovery', 'Reconciliation'] as const
type Tab = typeof tabs[number]
const statuses = ['All', 'Recorded', 'Reversed', 'Reversal']
const countStatuses = ['All', 'Matched', 'Unresolved', 'Partially Resolved', 'Resolved', 'Related', 'Voided', 'Superseded']

function Metric({ label, amount, note }: { label: string; amount: number; note?: string }) {
  return <Card className="min-w-0"><CardContent className="space-y-1 p-4"><p className="text-sm text-muted-foreground">{label}</p><p className={'text-2xl font-semibold tabular-nums break-words ' + (amount < 0 ? 'text-red-600' : '')}>{money(amount)}</p>{note && <p className="text-xs text-muted-foreground">{note}</p>}</CardContent></Card>
}
function Recovery({ title, amount, target, percent }: { title: string; amount: number; target: number; percent: number | null }) {
  const progress = percent === null ? 0 : Math.max(0, Math.min(100, percent))
  return <Card><CardHeader><CardTitle className="text-base">{title}</CardTitle><CardDescription>Lifetime invested capital is the target</CardDescription></CardHeader><CardContent className="space-y-3"><div className="flex justify-between gap-3"><span className="text-2xl font-semibold tabular-nums">{percent === null ? 'N/A' : percent.toFixed(2) + '%'}</span><span className={'font-medium tabular-nums ' + (amount < 0 ? 'text-red-600' : '')}>{money(amount)}</span></div><div className="h-3 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={title} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-emerald-600" style={{ width: progress + '%' }}/></div><div className="flex justify-between gap-3 text-xs text-muted-foreground"><span>Remaining: {target > 0 ? money(Math.max(0, target - amount)) : 'N/A'}</span><span>Target: {money(target)}</span></div>{target > 0 && amount > target && <p className="text-xs text-emerald-700">Above target by {money(amount - target)}</p>}</CardContent></Card>
}
function BalanceLine({ label, amount }: { label: string; amount: number }) {
  return <div className="flex items-center justify-between gap-3 border-b py-2 text-sm last:border-0"><span>{label}</span><span className={'text-right tabular-nums font-medium ' + (amount < 0 ? 'text-red-600' : '')}>{money(amount)}</span></div>
}
function CashMovementChart({ rows }: { rows: FinancialEntry[] }) {
  const groups = new Map<string, { incoming: number; outgoing: number }>()
  for (const r of rows) {
    const date = r.effectiveDate.slice(0, 7)
    const g = groups.get(date) ?? { incoming: 0, outgoing: 0 }
    if (r.cashDelta > 0) g.incoming += r.cashDelta
    else g.outgoing -= r.cashDelta
    groups.set(date, g)
  }
  const items = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-6)
  const max = Math.max(1, ...items.flatMap(([,r]) => [r.incoming, r.outgoing]))
  return <Card><CardHeader><CardTitle className="text-base">Cash Movements</CardTitle><CardDescription>Effective month Â· last six recorded months</CardDescription></CardHeader><CardContent className="space-y-4">
    <div className="flex gap-4 text-xs"><span className="flex items-center gap-1"><span className="size-2 rounded bg-emerald-600"/>Inflows</span><span className="flex items-center gap-1"><span className="size-2 rounded bg-orange-400"/>Outflows</span></div>
    {!items.length ? <p className="text-sm text-muted-foreground">No cash movements recorded.</p> : items.map(([month, row]) => <div key={month} className="space-y-1"><p className="text-xs font-medium">{month}</p><div className="grid grid-cols-[1fr_auto] items-center gap-2 text-xs"><div className="h-2 rounded bg-muted"><div className="h-full rounded bg-emerald-600" style={{ width: row.incoming / max * 100 + '%' }}/></div><span>{money(row.incoming)}</span><div className="h-2 rounded bg-muted"><div className="h-full rounded bg-orange-400" style={{ width: row.outgoing / max * 100 + '%' }}/></div><span>{money(row.outgoing)}</span></div></div>)}
  </CardContent></Card>
}
function ExcelReference() {
  const [cells, setCells] = useState(['', '', '', '', ''])
  let result: number | null = null
  try {
    if (cells.every((r) => r.trim() !== '')) result = legacyExcelChecker(...(cells.map((r) => r.trim().startsWith('-') ? -cents(r.trim().slice(1)) : cents(r)) as [number, number, number, number, number]))
  } catch { result = null }
  return <Card><CardHeader><CardTitle className="text-base">Original Excel Break-Even Checker</CardTitle><CardDescription>Historical reference only â€” not an opening balance or a live transaction.</CardDescription></CardHeader><CardContent className="space-y-4">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[['Initial investment', 2000000], ['On hand (sample)', 210000], ['To break even', 1790000], ['Remaining projected profit', 590000]].map(([label, value]) => <div key={label} className="rounded-md border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="font-semibold">{money(Number(value))}</p></div>)}
    </div>
    <p className="break-words rounded-md bg-muted p-3 font-mono text-xs">=(C55+C64)-(C63+C57+C59)</p>
    <p className="text-sm text-muted-foreground">Enter the values from the original workbook to run the original zero-balance check.</p>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{['C55','C64','C63','C57','C59'].map((name, i) => <label key={name} className="space-y-1 text-xs"><span>{name} (PHP)</span><Input inputMode="decimal" value={cells[i]} onChange={(e) => setCells((old) => old.map((r, j) => j === i ? e.target.value : r))} placeholder="0.00"/></label>)}</div>
    <p className="text-sm font-medium">{result === null ? 'Enter five valid values.' : money(result) + (result === 0 ? ' â€” balanced' : ' â€” review difference')}</p>
  </CardContent></Card>
}
function ProfitBreakdown({ summary: s }: { summary: FinancialSummary }) {
  return <Card><CardHeader><CardTitle className="text-base">Actual Profit Breakdown</CardTitle><CardDescription>Recognized earnings, not total cash receipts</CardDescription></CardHeader><CardContent>
    <BalanceLine label="Recognized interest" amount={s.interestRecognized}/><BalanceLine label="Penalties received" amount={s.penaltyReceived}/><BalanceLine label="Expenses" amount={-s.expense}/><BalanceLine label="Salaries" amount={-s.salary}/><BalanceLine label="Confirmed missing funds" amount={-s.missingLoss}/><BalanceLine label="Recovered missing funds" amount={s.missingRecovered}/><BalanceLine label="Actual profit" amount={s.actualProfit}/><BalanceLine label="Profit withdrawals" amount={-s.profitWithdrawn}/><BalanceLine label="Undistributed actual profit" amount={s.undistributedProfit}/>
  </CardContent></Card>
}
export default function CapitalCashFlowPage() {
  const { finance, loans, schedules, transactions, advanceCredits } = usePayments()
  const [tab, setTab] = useState<Tab>('Overview')
  const [transactionDialog, setTransactionDialog] = useState<{ original?: FinancialEntry } | null>(null)
  const [countDialog, setCountDialog] = useState<{ original?: CashReconciliation } | null>(null)
  const [action, setAction] = useState<FinanceAction | null>(null)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [status, setStatus] = useState('All')
  const [kind, setKind] = useState('All')
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const futureInterest = remainingPlannedInterest(loans, schedules)
  const checker = checkFinance(finance.ledger, futureInterest)
  const summary = checker.summary
  const legacyIds = new Set(paymentsMockData.map((r) => r.id))
  const sourceChecker = checkLinkedSources(finance, loans, transactions.filter((r) => !legacyIds.has(r.id)), advanceCredits)
  const balanced = checker.balanced && sourceChecker.balanced
  const unresolved = finance.counts.filter((r) => unresolvedAmount(finance, r) > 0)
  const invalidRange = !!(start && end && start > end)
  const matchesDate = (date: string) => !invalidRange && (!start || date >= start) && (!end || date <= end)
  const ledger = [...finance.ledger].filter((r) => matchesDate(r.effectiveDate) &&
    (kind === 'All' || r.kind === kind) && (status === 'All' || transactionStatus(finance.ledger, r) === status) &&
    [r.reference,r.description,r.sourceReference,r.category,r.recipient].join(' ').toLowerCase().includes(query.trim().toLowerCase())).reverse()
  const counts = [...finance.counts].filter((r) => matchesDate(r.effectiveDate) &&
    (status === 'All' || countStatus(finance, r) === status) &&
    [r.reference,r.reason].join(' ').toLowerCase().includes(query.trim().toLowerCase())).reverse()
  const cashIn = finance.ledger.reduce((sum, r) => sum + Math.max(0, r.cashDelta), 0)
  const cashOut = finance.ledger.reduce((sum, r) => sum + Math.max(0, -r.cashDelta), 0)
  const recoveryCards = <div className="grid gap-4 md:grid-cols-2"><Recovery title="Cash-on-Hand Recovery" amount={summary.expectedCash} target={summary.investedCapital} percent={summary.cashRecoveryPercent}/><Recovery title="Cumulative Principal Recovery" amount={summary.principalRecovered} target={summary.investedCapital} percent={summary.principalRecoveryPercent}/></div>
  function changeTab(value: Tab) { setTab(value); setStatus('All'); setExpanded(null) }
  async function exportReport(format: 'excel' | 'pdf') {
    setExporting(true)
    try {
      const exporter = await import('./utils/finance-export.utils')
      if (tab === 'Reconciliation') await exporter.exportCounts(finance, counts, format)
      else await exporter.exportTransactions(finance, ledger, format)
      toast.success('Report prepared.')
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Export failed.') }
    finally { setExporting(false) }
  }
  async function proof(file: File) {
    try { (await import('./utils/finance-export.utils')).downloadProof(file) }
    catch { toast.error('Unable to download proof.') }
  }
  return <div className="min-w-0 space-y-6">
    <PageHeader title="Capital & Cash Flow" description="Manage business funds, financial transactions, capital recovery and cash reconciliation." actions={<Button className="min-h-11 w-full sm:w-auto" onClick={() => setTransactionDialog({})}><Plus className="size-4"/>Record Transaction</Button>}/>
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"><strong>Demo session only.</strong> Opening balance is zero. Existing legacy mock loan/payment history is not imported into this ledger; new activity is recorded from this session onward. Count all business funds represented by the ledger, including cash, bank and wallet balances. Records reset when the application reloads.</div>
    {summary.expectedCash < 0 && <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">Funding warning: expected cash is negative ({money(summary.expectedCash)}). Review funding or approved overrides.</div>}
    {summary.unclassifiedCredit > 0 && <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Legacy session credits of {money(summary.unclassifiedCredit)} have no verified principal/interest split. They are included in cash but excluded from principal recovery and actual profit.</div>}
    {unresolved.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><span>{unresolved.length} unresolved cash discrepancy/discrepancies require investigation.</span><Button size="sm" variant="outline" onClick={() => changeTab('Reconciliation')}>Review Counts</Button></div>}
    <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1" role="tablist" aria-label="Capital and Cash Flow sections">{tabs.map((t) => <Button key={t} role="tab" aria-selected={tab === t} variant={tab === t ? 'default' : 'ghost'} className="flex-1 whitespace-nowrap" onClick={() => changeTab(t)}>{t}</Button>)}</div>
    {tab === 'Overview' && <>
      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4"><Metric label="Expected Cash on Hand" amount={summary.expectedCash}/><Metric label="Lifetime Invested Capital" amount={summary.investedCapital}/><Metric label="Actual Profit" amount={summary.actualProfit}/><Metric label="Projected Profit" amount={summary.projectedProfit} note="Actual plus remaining known agreed interest"/></div>
      {recoveryCards}
      <div className="grid gap-4 lg:grid-cols-2">
        <CashMovementChart rows={finance.ledger}/>
        <Card><CardHeader><CardTitle className="text-base">Cash Position</CardTitle></CardHeader><CardContent>
          <div className="mb-3 grid grid-cols-2 gap-3"><div className="rounded-md bg-emerald-50 p-3 text-emerald-900"><ArrowDownLeft className="mb-1 size-4"/><p className="text-xs">Total inflows</p><p className="font-semibold">{money(cashIn)}</p></div><div className="rounded-md bg-orange-50 p-3 text-orange-900"><ArrowUpRight className="mb-1 size-4"/><p className="text-xs">Total outflows</p><p className="font-semibold">{money(cashOut)}</p></div></div>
          <BalanceLine label="Initial investment" amount={summary.initialCapital}/><BalanceLine label="Additional capital" amount={summary.additionalCapital}/><BalanceLine label="Capital withdrawals" amount={-summary.capitalWithdrawn}/><BalanceLine label="Net contributed capital" amount={summary.netCapital}/><BalanceLine label="Principal still outstanding (new loans)" amount={summary.outstandingPrincipal}/><BalanceLine label="Unrecognized advances" amount={summary.unrecognizedAdvance}/><BalanceLine label="Undistributed actual profit" amount={summary.undistributedProfit}/>
        </CardContent></Card>
      </div><ProfitBreakdown summary={summary}/>
    </>}
    {tab === 'Capital Recovery' && <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Original Investment" amount={summary.initialCapital}/><Metric label="Additional Contributions" amount={summary.additionalCapital}/><Metric label="Lifetime Investment Target" amount={summary.investedCapital}/><Metric label="Net Contributed Capital" amount={summary.netCapital}/></div>
      {recoveryCards}
      <div className="grid gap-4 lg:grid-cols-2"><Card><CardHeader><CardTitle className="text-base">Break-Even & Capital Recycling</CardTitle></CardHeader><CardContent><BalanceLine label="Lifetime capital target" amount={summary.investedCapital}/><BalanceLine label="Expected cash on hand" amount={summary.expectedCash}/><BalanceLine label="Target minus expected cash" amount={summary.remainingBreakEven}/><BalanceLine label="Cumulative principal disbursed" amount={summary.principalDisbursed}/><BalanceLine label="Cumulative principal recovered" amount={summary.principalRecovered}/><BalanceLine label="Outstanding principal" amount={summary.outstandingPrincipal}/><p className="mt-3 text-xs text-muted-foreground">Withdrawals decrease available capital but not the lifetime recovery target. Re-lending recovered principal decreases cash and increases cumulative disbursements, without increasing invested capital.</p></CardContent></Card><Card><CardHeader><CardTitle className="text-base">Financial Consistency Checker</CardTitle><CardDescription>Ledger cash compared with independently summed components</CardDescription></CardHeader><CardContent>
        <div className={'mb-3 rounded-md p-3 text-sm font-medium ' + (balanced ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900')}>{balanced ? 'Ledger and linked sources balanced' : 'Review ledger component discrepancies'}</div>
        <BalanceLine label="Recorded cash movements" amount={summary.expectedCash}/><BalanceLine label="Reconstructed cash" amount={summary.expectedCash - summary.consistencyDifference}/><BalanceLine label="Difference (must be zero)" amount={summary.consistencyDifference}/><div className="space-y-1 py-2 text-xs"><p>Loan releases: {sourceChecker.releaseMatches ? "Matched" : "Review"}</p><p>Payment inflows: {sourceChecker.receiptMatches ? "Matched" : "Review"}</p><p>Remaining advance credits: {sourceChecker.advanceMatches ? "Matched" : "Review"}</p></div><BalanceLine label="Unclassified legacy credits" amount={summary.unclassifiedCredit}/><BalanceLine label="Verified excess adjustments (non-profit)" amount={summary.verifiedCashAdjustment}/><p className="mt-3 text-xs text-muted-foreground">This check compares session arithmetic and linked sources only. It does not certify bank balances, legacy opening records, or database integrity.</p>
      </CardContent></Card></div>
      <ExcelReference/>
    </>}
    {(tab === 'Transactions' || tab === 'Reconciliation') && <Card className="min-w-0">
      <CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle>{tab === 'Transactions' ? 'Financial Transaction History' : 'Cash Reconciliation History'}</CardTitle><CardDescription>{tab === 'Transactions' ? 'Combined manual and automatic transactions; originals and reversals retained.' : 'Original count snapshots, recalculated date balances and investigation history.'}</CardDescription></div>{tab === 'Reconciliation' && <Button onClick={() => setCountDialog({})}><ClipboardCheck className="size-4"/>New Cash Count</Button>}</div></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs font-medium">From<Input type="date" value={start} onChange={(e) => setStart(e.target.value)}/></label>
          <label className="space-y-1 text-xs font-medium">To<Input type="date" value={end} onChange={(e) => setEnd(e.target.value)}/></label>
          <label className="space-y-1 text-xs font-medium">Status<select className="min-h-10 w-full rounded-md border bg-background px-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>{(tab === 'Transactions' ? statuses : countStatuses).map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="space-y-1 text-xs font-medium">Search<Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Reference or description"/></label>
          {tab === 'Transactions' && <label className="space-y-1 text-xs font-medium">Type<select className="min-h-10 w-full rounded-md border bg-background px-2 text-sm" value={kind} onChange={(e) => setKind(e.target.value)}>{['All', ...new Set(finance.ledger.map((r) => r.kind))].map((t) => <option key={t}>{t}</option>)}</select></label>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{invalidRange ? 'Invalid date range.' : (tab === 'Transactions' ? ledger.length : counts.length) + ' matching records'}</p><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => { setStart(''); setEnd(''); setStatus('All'); setQuery(''); setKind('All') }}>Clear Filters</Button><Button variant="outline" size="sm" disabled={exporting || invalidRange} onClick={() => void exportReport('excel')}><Download className="size-4"/>Excel</Button><Button variant="outline" size="sm" disabled={exporting || invalidRange} onClick={() => void exportReport('pdf')}><Download className="size-4"/>PDF</Button></div></div>
        {tab === 'Transactions' ? <div className="overflow-x-auto rounded-md border">
          <table className="w-full min-w-[800px] text-sm"><thead className="bg-muted text-left"><tr>{['Reference', 'Date', 'Transaction', 'Cash Movement', 'Status', 'Actions'].map((s) => <th key={s} className="p-3">{s}</th>)}</tr></thead>
          <tbody>{ledger.map((r) => {
            const editable = r.source === 'manual' && !r.reversesId && !isReversed(finance.ledger, r.id)
            return <LedgerRows key={r.id} row={r} status={transactionStatus(finance.ledger, r)} expanded={expanded === r.id} onExpand={() => setExpanded(expanded === r.id ? null : r.id)} onCorrect={editable ? () => setTransactionDialog({ original: r }) : undefined} onVoid={editable ? () => setAction({ kind: 'void-entry', record: r }) : undefined} onProof={proof} lossRemaining={r.kind === 'Missing Funds' ? remainingLoss(finance.ledger, r.id) : undefined}/>
          })}</tbody></table>
          {!ledger.length && <div className="flex flex-col items-center gap-2 p-8 text-sm text-muted-foreground"><Wallet className="size-8"/><span>No matching transactions.</span></div>}
        </div> : <div className="space-y-3">{counts.map((r) => {
          const state = countStatus(finance,r)
          const remaining = unresolvedAmount(finance,r)
          const active = state !== 'Voided' && state !== 'Superseded'
          return <div key={r.id} className="space-y-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold">{r.reference} Â· {state}</p><p className="text-xs text-muted-foreground">{r.effectiveDate} Â· Recorded {new Date(r.recordedAt).toLocaleString('en-PH',{timeZone:'Asia/Manila'})} Â· Snapshot of {r.ledgerCutoff} transaction(s)</p></div><div className="flex flex-wrap gap-2">{remaining > 0 && <Button size="sm" onClick={() => setAction({kind:'resolve-count', record:r})}>Resolve</Button>}{active && <><Button variant="outline" size="sm" onClick={() => setCountDialog({original:r})}>Correct</Button><Button variant="ghost" size="sm" className="text-destructive" onClick={() => setAction({kind:'void-count',record:r})}>Void</Button></>}</div></div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Expected snapshot',r.expectedCash],['Actual counted',r.actualCash],['Original difference',r.difference],['Unresolved amount',remaining]].map(([l,v]) => <div key={l}><p className="text-xs text-muted-foreground">{l}</p><p className="font-medium tabular-nums">{money(Number(v))}</p></div>)}</div>
            <p className="text-xs text-muted-foreground">Recalculated date balance: {money(currentCountBalance(finance,r))} (includes later postings effective on or before this date). Original snapshot is unchanged. Resolved: {money(resolvedAmount(finance,r.id))}.</p>
            {r.relatedCountId && <p className="text-xs">Related investigation: {finance.counts.find((c)=>c.id===r.relatedCountId)?.reference}</p>}
            {r.replacesId && <p className="text-xs">Replaces: {finance.counts.find((c)=>c.id===r.replacesId)?.reference}</p>}
            {r.reason && <p className="text-sm break-words">{r.reason}</p>}
            {r.breakdown.length > 0 && <div className="rounded-md bg-muted/50 p-3">{r.breakdown.map((b,i) => <BalanceLine key={i} label={b.label} amount={b.amount}/>)}</div>}
            {finance.resolutions.filter((a)=>a.countId===r.id).map((a)=><p key={a.id} className="text-xs break-words">{a.kind}: {money(a.amount)} Â· {finance.ledger.find((e)=>e.id===a.ledgerEntryId)?.reference} Â· {a.reason}</p>)}
            {finance.countAdjustments.filter((a)=>a.countId===r.id).map((a)=><p key={a.id} className="text-xs text-muted-foreground break-words">{a.kind} Â· {a.reason} {a.replacementId ? 'â†’ '+finance.counts.find((c)=>c.id===a.replacementId)?.reference : ''}</p>)}
          </div>
        })}{!counts.length && <p className="rounded-md border p-8 text-center text-sm text-muted-foreground">No matching cash counts.</p>}</div>}
      </CardContent></Card>}
    {transactionDialog && <FinancialTransactionDialog original={transactionDialog.original} onClose={() => setTransactionDialog(null)}/>}
    {countDialog && <CashCountDialog original={countDialog.original} onClose={() => setCountDialog(null)}/>}
    {action && <FinanceActionDialog action={action} onClose={() => setAction(null)}/>}
  </div>
}
function LedgerRows({ row, status, expanded, onExpand, onCorrect, onVoid, onProof, lossRemaining }: {
  row: FinancialEntry; status: string; expanded: boolean; onExpand: () => void;
  onCorrect?: () => void; onVoid?: () => void; onProof: (file: File) => Promise<void>; lossRemaining?: number
}) {
  return <><tr className="border-t"><td className="p-3 font-medium whitespace-nowrap">{row.reference}</td><td className="p-3 whitespace-nowrap">{row.effectiveDate}</td><td className="p-3">{row.kind}<p className="text-xs text-muted-foreground">{row.sourceReference ?? row.description}</p></td><td className={'p-3 font-medium tabular-nums whitespace-nowrap ' + (row.cashDelta < 0 ? 'text-red-600' : 'text-emerald-700')}>{money(row.cashDelta)}</td><td className="p-3">{status}</td><td className="p-3"><div className="flex gap-1"><Button variant="outline" size="sm" onClick={onExpand}>{expanded ? 'Hide' : 'Details'}</Button>{onCorrect && <Button variant="ghost" size="sm" onClick={onCorrect}>Correct</Button>}{onVoid && <Button variant="ghost" size="sm" className="text-destructive" onClick={onVoid}>Void</Button>}</div></td></tr>
  {expanded && <tr className="border-t"><td colSpan={6} className="bg-muted/40 p-4"><div className="grid gap-4 md:grid-cols-2"><div><p className="font-semibold">{row.description}</p><p className="text-xs text-muted-foreground">Recorded {new Date(row.recordedAt).toLocaleString('en-PH',{timeZone:'Asia/Manila'})}</p>{row.reason && <p className="mt-2 break-words">Reason: {row.reason}</p>}{row.category && <p>Category: {row.category}</p>}{row.recipient && <p>Recipient: {row.recipient} {row.salaryPeriod}</p>}{row.fundingOverride && <p className="text-amber-700">Funding override recorded.</p>}{lossRemaining !== undefined && <p>Remaining confirmed loss: {money(lossRemaining)}</p>}{row.attachment && <Button variant="outline" size="sm" onClick={() => { if (row.attachment) void onProof(row.attachment) }}>Download {row.attachment.name}</Button>}</div><div>{row.components.map((r) => <BalanceLine key={r.kind} label={r.kind.replace(/([A-Z])/g,' $1')} amount={r.amount}/>)}<BalanceLine label="Net cash movement" amount={row.cashDelta}/></div></div></td></tr>}</>
}


