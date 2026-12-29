import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Search, Wallet, Clock, Banknote, CircleCheck } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import DemoDataNotice from '@/components/shared/DemoDataNotice'
import StatCard from '@/components/shared/StatCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/utils/formatters'
import { usePayments } from '../payments/hooks/usePayments'
import { useBorrowers } from '../borrowers/hooks/useBorrowers'
import LoanDraftDialog from './components/LoanDraftDialog'
import LoanDetailsDialog from './components/LoanDetailsDialog'
import type { LoanDisplayStatus } from './types/loan.types'

type LoanFilter = 'all' | LoanDisplayStatus
const statuses: LoanFilter[] = ['all','Pending Release','Active','Overdue','Completed','Settled Early','Cancelled']

export default function LoansPage() {
  const { loans } = usePayments()
  const { borrowers } = useBorrowers()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<LoanFilter>('all')
  const [draftOpen, setDraftOpen] = useState(false)
  const [editingCode, setEditingCode] = useState<string | null>(null)
  const [detailsCode, setDetailsCode] = useState<string | null>(null)
  const requested = searchParams.get('action') === 'add'
  const isDraftOpen = draftOpen || requested
  const initialBorrowerCode = searchParams.get('borrowerCode') ?? searchParams.get('borrower') ?? undefined
  const borrowerName = (code: string) => borrowers.find((b) => b.borrowerCode === code)?.fullName ?? code
  const selected = loans.find((l) => l.loanCode === detailsCode)
  const editing = loans.find((l) => l.loanCode === editingCode)
  const query = search.trim().toLowerCase()
  const filtered = loans.filter((l) => (status === 'all' || (status === 'Active' ? l.displayStatus === 'Active' || l.displayStatus === 'Overdue' : l.displayStatus === status)) &&
    [l.loanCode,l.borrowerCode,borrowerName(l.borrowerCode)].some((v) => v.toLowerCase().includes(query)))
    .sort((a,b)=>b.loanCode.localeCompare(a.loanCode, 'en', {numeric:true}))
  const active = loans.filter((l) => l.status === 'Active')
  const sum = (values: number[]) => values.reduce((n,v)=>n+Math.round(v*100),0)/100
  function changeDraftOpen(open: boolean) {
    setDraftOpen(open)
    if (!open) {
      setEditingCode(null)
      if (requested) { const params = new URLSearchParams(searchParams); params.delete('action'); params.delete('borrowerCode'); params.delete('borrower'); setSearchParams(params, {replace:true}) }
    }
  }
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader title="Loans" description="Manage loan accounts, release agreements and installment schedules."
        actions={<Button className="min-h-11" onClick={()=>{setEditingCode(null);setDraftOpen(true)}}><Plus className="size-4"/>Create Loan</Button>}/>
      <DemoDataNotice/>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard title="Pending Release" value={String(loans.filter((l)=>l.status==='Pending Release').length)} description="Unreleased loan agreements" icon={Clock}/>
        <StatCard title="Active Loans" value={String(active.length)} description="Including overdue accounts" icon={Wallet}/>
        <StatCard title="Outstanding Receivables" value={formatCurrency(sum(active.map((l)=>l.outstandingReceivables)))} description="Remaining active loan obligations" icon={Banknote}/>
        <StatCard title="Completed Loans" value={String(loans.filter((l)=>l.status==='Completed'||l.status==='Settled Early').length)} description="Completed and early-settled accounts" icon={CircleCheck}/>
      </div>
      <Card className="min-w-0">
        <CardHeader><CardTitle>Loan Directory</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input className="pl-9 min-h-11" aria-label="Search loans" placeholder="Search borrower or loan reference..." value={search} onChange={(e)=>setSearch(e.target.value)}/></div>
            <select aria-label="Loan status" className="min-h-11 rounded-md border bg-background px-3" value={status} onChange={(e)=>setStatus(e.target.value as LoanFilter)}>{statuses.map((s)=><option key={s} value={s}>{s==='all'?'All Loan Accounts':s}</option>)}</select>
          </div>
          <p className="text-xs text-muted-foreground">{filtered.length} matching loan accounts</p>
          <div className="hidden overflow-x-auto xl:block">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-muted/50"><tr>{['Loan Reference','Borrower','Principal','Agreed Payable','Outstanding','Next Due','Status','Actions'].map((h)=><th key={h} className="p-3 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>{filtered.map((l)=><tr key={l.id} className="border-b">
                <td className="p-3 font-semibold whitespace-nowrap">{l.loanCode}</td>
                <td className="p-3"><Link to={`/borrowers/${encodeURIComponent(l.borrowerCode)}`} className="font-medium hover:underline">{borrowerName(l.borrowerCode)}</Link><p className="text-xs text-muted-foreground">{l.borrowerCode}</p></td>
                <td className="p-3 tabular-nums whitespace-nowrap">{formatCurrency(l.principal)}</td>
                <td className="p-3 tabular-nums whitespace-nowrap">{formatCurrency(l.agreedPayable)}</td>
                <td className="p-3 tabular-nums whitespace-nowrap">{l.releasedOn?formatCurrency(l.outstandingReceivables):'Not released'}</td>
                <td className="p-3 whitespace-nowrap">{l.nextUnpaidDueDate ?? '—'}</td>
                <td className="p-3"><Badge variant={l.displayStatus==='Overdue'?'destructive':'outline'}>{l.displayStatus}</Badge></td>
                <td className="p-3"><Button size="sm" variant="outline" onClick={()=>setDetailsCode(l.loanCode)}>View Details</Button></td>
              </tr>)}</tbody>
            </table>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:hidden">{filtered.map((l)=><div key={l.id} className="rounded-lg border p-4 space-y-3">
            <div className="flex flex-wrap justify-between gap-2"><span className="font-semibold">{l.loanCode}</span><Badge variant={l.displayStatus==='Overdue'?'destructive':'outline'}>{l.displayStatus}</Badge></div>
            <Link to={`/borrowers/${encodeURIComponent(l.borrowerCode)}`} className="text-sm font-medium hover:underline">{borrowerName(l.borrowerCode)}</Link>
            <div className="grid grid-cols-2 gap-2"><div><p className="text-xs text-muted-foreground">Principal</p><p className="font-semibold">{formatCurrency(l.principal)}</p></div><div><p className="text-xs text-muted-foreground">Outstanding</p><p className="font-semibold">{l.releasedOn?formatCurrency(l.outstandingReceivables):'Not released'}</p></div></div>
            <Button variant="outline" className="w-full" onClick={()=>setDetailsCode(l.loanCode)}>View Details</Button>
          </div>)}</div>
          {!filtered.length && <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No loan accounts match the selected filters.</div>}
        </CardContent>
      </Card>
      {isDraftOpen && <LoanDraftDialog key={editingCode ?? 'create'} open={isDraftOpen} onOpenChange={changeDraftOpen} draft={editing} initialBorrowerCode={initialBorrowerCode}/>}
      {selected && !isDraftOpen && <LoanDetailsDialog key={selected.loanCode} loan={selected} borrowerName={borrowerName(selected.borrowerCode)} open={true}
        onOpenChange={(open)=>{if(!open)setDetailsCode(null)}} onEdit={()=>{setEditingCode(selected.loanCode);setDraftOpen(true)}}/>}
    </div>
  )
}
