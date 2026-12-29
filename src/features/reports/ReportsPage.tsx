import { useState } from 'react'
import { BarChart3, Download, Filter, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import PageHeader from '@/components/shared/PageHeader'
import { useBorrowers } from '../borrowers/hooks/useBorrowers'
import { usePayments } from '../payments/hooks/usePayments'
import { getLoanToday } from '../loans/utils/loan-calculations.utils'
import { remainingPlannedInterest } from '../capital-cash-flow/utils/loan-finance.utils'
import { allEntities, reportTabs } from './types/report.types'
import type { ReportTab, ReportPreset, ReportFilters, ReportInput, ReportView, ExportScope, ExportDetail } from './types/report.types'
import { buildBusinessReports, buildReport } from './utils/report-data.utils'
import { defaultFilters, loanKey, rangeForPreset } from './utils/report-filters.utils'
import { formatReportValue } from './utils/report-presentation.utils'
import { printReports } from './utils/report-print.utils'
import ReportCharts from './components/ReportCharts'
import ReportTable from './components/ReportTable'
import ReportExportDialog from './components/ReportExportDialog'
import type { ReportOutput } from './components/ReportExportDialog'

const presets: ReportPreset[]=['This Month','Today','Last Month','This Year','All Time','Custom']
const selectClass='min-h-10 w-full rounded-md border bg-background px-3 text-sm'
const loanStatuses=['Pending Release','Active','Overdue','Completed','Settled Early','Cancelled']
const scheduleStatuses=['Due Today','Overdue','Upcoming','Paid','Settled Early','Cancelled']

export default function ReportsPage() {
  const {borrowers}=useBorrowers()
  const {finance,loans,schedules,transactions}=usePayments()
  const today=getLoanToday()
  const [tab,setTab]=useState<ReportTab>('Overview')
  const [preset,setPreset]=useState<ReportPreset>('This Month')
  const [filters,setFilters]=useState<ReportFilters>(()=>defaultFilters(today))
  const [exportOpen,setExportOpen]=useState(false)
  const [busy,setBusy]=useState(false)

  let data: ReportInput|null=null
  let view: ReportView|null=null
  let reportError=''
  try {
    data={today,borrowers,loans,schedules,payments:transactions,finance,futureInterest:remainingPlannedInterest(loans,schedules)}
    view=buildReport(data,filters,tab)
  } catch(error) { reportError=error instanceof Error?error.message:'Unable to build report. Review source records.' }

  const entityTab=tab==='Loans'||tab==='Collections'||tab==='Borrowers'
  const availableLoans=loans.filter(r=>filters.borrowerCode===allEntities||r.borrowerCode===filters.borrowerCode)
  const borrowerOptions=[...borrowers].sort((a,b)=>a.fullName.localeCompare(b.fullName,'en-PH'))
  const methodOptions=[...new Set(transactions.map(r=>r.paymentMethod??'Unavailable'))].sort()

  function changePreset(value:ReportPreset) {
    setPreset(value)
    if(value!=='Custom')setFilters(old=>({...old,...rangeForPreset(value,today)}))
  }
  function changeDate(which:'from'|'to',value:string) {
    setPreset('Custom')
    setFilters(old=>({...old,[which]:value}))
  }
  function reset() {setPreset('This Month');setFilters(defaultFilters(today))}
  async function handleExport(scope:ExportScope,detail:ExportDetail,format:ReportOutput) {
    if(!data||!view||busy)return
    setBusy(true)
    try {
      const views=scope==='business'?buildBusinessReports(data,filters):[view]
      if(format==='print')printReports(views,detail)
      else {
        const {exportReport}=await import('./utils/report-export.utils')
        await exportReport(views,detail,format)
      }
      setExportOpen(false)
      toast.success(format==='print'?'Print preview opened.':'Report prepared.')
    } catch(error) { toast.error(error instanceof Error?error.message:'Report export failed.') }
    finally {setBusy(false)}
  }
  return <div className="min-w-0 space-y-6">
    <PageHeader title="Reports & Analytics" description="Review business performance, loan activity, collections, profit and borrower statements." actions={<Button className="min-h-11 w-full sm:w-auto" disabled={!view||busy} onClick={()=>setExportOpen(true)}><Download className="size-4"/>Export Report</Button>}/>
    <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"><strong>Demo data.</strong> Financial reports use the Phase 6.5 session ledger only. Legacy loan and receipt records remain visible as separate unverified portfolio information. Data resets on reload.</div>
    <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1" role="tablist" aria-label="Report categories">
      {reportTabs.map(item=><Button role="tab" aria-selected={tab===item} key={item} variant={tab===item?'default':'ghost'} className="flex-1 whitespace-nowrap" onClick={()=>setTab(item)}>{item}</Button>)}
    </div>
    <Card className="min-w-0">
      <CardHeader className="pb-3"><div className="flex items-center justify-between gap-3"><CardTitle className="flex items-center gap-2 text-base"><Filter className="size-4"/>Report Filters</CardTitle><Button size="sm" variant="ghost" onClick={reset}><RotateCcw className="size-4"/>Reset</Button></div><CardDescription>Dates select report activity. Current balances and projections are explicitly labelled.</CardDescription></CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="space-y-1 text-sm"><span className="font-medium">Period</span><select className={selectClass} value={preset} onChange={e=>changePreset(e.target.value as ReportPreset)}>{presets.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Start Date</span><Input type="date" value={filters.from} onChange={e=>changeDate('from',e.target.value)}/></label>
        <label className="space-y-1 text-sm"><span className="font-medium">End Date</span><Input type="date" value={filters.to} onChange={e=>changeDate('to',e.target.value)}/></label>
        {entityTab&&<>
          <label className="space-y-1 text-sm"><span className="font-medium">Borrower</span><select className={selectClass} value={filters.borrowerCode} onChange={e=>setFilters(old=>({...old,borrowerCode:e.target.value,loanCode:allEntities}))}>
            <option value={allEntities}>All Borrowers</option>{borrowerOptions.map(b=><option key={b.borrowerCode} value={b.borrowerCode}>{b.fullName} · {b.borrowerCode}</option>)}
          </select></label>
          <label className="space-y-1 text-sm"><span className="font-medium">Loan Account</span><select className={selectClass} value={filters.loanCode} onChange={e=>setFilters(old=>({...old,loanCode:e.target.value}))}><option value={allEntities}>All Loan Accounts</option>{availableLoans.map(r=><option key={r.id} value={loanKey(r)}>{r.loanCode} · {r.borrowerCode} · {r.displayStatus}</option>)}</select></label>
        </>}
        {tab==='Loans'&&<label className="space-y-1 text-sm"><span className="font-medium">Current Loan Status</span><select className={selectClass} value={filters.loanStatus} onChange={e=>setFilters(old=>({...old,loanStatus:e.target.value}))}><option value={allEntities}>All Statuses</option>{loanStatuses.map(s=><option key={s}>{s}</option>)}</select></label>}
        {tab==='Collections'&&<>
          <label className="space-y-1 text-sm"><span className="font-medium">Installment Status</span><select className={selectClass} value={filters.scheduleStatus} onChange={e=>setFilters(old=>({...old,scheduleStatus:e.target.value}))}><option value={allEntities}>All Installments</option>{scheduleStatuses.map(s=><option key={s}>{s}</option>)}</select></label>
          <label className="space-y-1 text-sm"><span className="font-medium">Payment Method (receipts only)</span><select className={selectClass} value={filters.paymentMethod} onChange={e=>setFilters(old=>({...old,paymentMethod:e.target.value}))}><option value={allEntities}>All Methods</option>{methodOptions.map(s=><option key={s}>{s}</option>)}</select></label>
        </>}
      </CardContent>
    </Card>
    {reportError&&<div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900">{reportError}</div>}
    {view&&<>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><h2 className="flex items-center gap-2 text-lg font-semibold"><BarChart3 className="size-5 text-primary"/>{view.title}</h2><p className="mt-1 text-sm text-muted-foreground">{view.period} · {view.scope}</p></div>
        <p className="text-xs text-muted-foreground">Current snapshot: {view.today}</p>
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {view.metrics.map(metric=><Card key={metric.label} className="min-w-0"><CardContent className="space-y-1 p-4"><p className="text-sm text-muted-foreground">{metric.label}</p><p className={'break-words text-2xl font-semibold tabular-nums '+(typeof metric.value==='number'&&metric.value<0?'text-red-600':'')}>{formatReportValue(metric.value,metric.kind)}</p>{metric.note&&<p className="text-xs text-muted-foreground">{metric.note}</p>}</CardContent></Card>)}
      </div>
      <ReportCharts charts={view.charts}/>
      <div className="space-y-4">{view.tables.map(table=><ReportTable key={tab+':'+table.id} table={table}/>)}</div>
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">Report Notes</CardTitle></CardHeader><CardContent><ul className="list-disc space-y-2 pl-4 text-sm text-muted-foreground">{view.notes.map(note=><li key={note}>{note}</li>)}</ul></CardContent></Card>
      {exportOpen&&<ReportExportDialog view={view} busy={busy} onClose={()=>setExportOpen(false)} onExport={handleExport}/>}
    </>}
  </div>
}
