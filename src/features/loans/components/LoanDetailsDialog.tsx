import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { formatCurrency } from '@/utils/formatters'
import { usePayments } from '../../payments/hooks/usePayments'
import { getLoanToday } from '../utils/loan-calculations.utils'
import { summarizeFinance, cents } from '../../capital-cash-flow/utils/finance-ledger.utils'
import type { LoanView } from '../types/loan.types'

interface LoanDetailsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  loan: LoanView
  borrowerName: string
  onEdit: () => void
}

export default function LoanDetailsDialog({ open, onOpenChange, loan, borrowerName, onEdit }: LoanDetailsDialogProps) {
  const { finance, schedules, releaseLoan, cancelPendingLoan, rescheduleInstallment } = usePayments()
  const [fundingOverride, setFundingOverride] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [releaseReason, setReleaseReason] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [installmentCode, setInstallmentCode] = useState('')
  const [newDate, setNewDate] = useState('')
  const [dateReason, setDateReason] = useState('')
  const records = schedules.filter((r) => r.loanCode === loan.loanCode && r.borrowerCode === loan.borrowerCode)
    .sort((a,b) => a.installmentNumber - b.installmentNumber)
  const eligibleDateEdits = records.filter((r) => r.creditedAmount === 0 && r.advanceApplied === 0 && r.remainingAmount > 0 &&
    r.status !== 'Cancelled' && r.status !== 'Settled Early' && r.status !== 'Paid')
  const pending = loan.status === 'Pending Release'
  const today = getLoanToday()
  const available = summarizeFinance(finance.ledger).expectedCash
  const datedAvailable = summarizeFinance(finance.ledger, 0, loan.releaseDate).expectedCash
  const insufficient = Math.min(available, datedAvailable) < cents(loan.principal)
  function perform(action: () => void, message: string) {
    try { action(); toast.success(message) }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Action could not be completed.') }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{loan.loanCode} — Loan Details</DialogTitle>
          <DialogDescription>{borrowerName} · {loan.displayStatus} · {loan.termLabel}</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 rounded-lg border p-4 sm:grid-cols-4">
            {[
              ['Principal',formatCurrency(loan.principal)],
              ['Agreed Interest',formatCurrency(loan.agreedInterest)],
              ['Total Payable',formatCurrency(loan.agreedPayable)],
              ['Outstanding', pending ? 'Not released' : formatCurrency(loan.outstandingReceivables)],
              ['Recognized Credits',formatCurrency(loan.totalLoanPayments)],
              ['Unapplied Advance',formatCurrency(loan.advanceBalance)],
              ['Release Date',loan.releasedOn ?? `Planned: ${loan.releaseDate}`],
              ['Maturity Date',loan.maturityDate],
            ].map(([label,value]) => <div key={label}><p className="text-xs text-muted-foreground">{label}</p><p className="font-semibold break-words tabular-nums">{value}</p></div>)}
          </div>
          {loan.releasedOn && !loan.scheduleReconciled && <div role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Legacy demonstration balance or installment history is incomplete. Original records are retained; do not use this loan for actual financial reconciliation.</div>}
          {loan.source === 'legacy-demo' && <p className="text-sm text-muted-foreground">Original legacy loan terms are preserved. Principal and interest breakdowns are unavailable where not provided by the original mock record.</p>}
          {loan.remarks && <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Remarks</p><p className="break-words text-sm">{loan.remarks}</p></div>}
          <section className="space-y-2">
            <h3 className="font-semibold">Installment Schedule {pending ? '(planned)' : ''}</h3>
            <div className="max-h-80 overflow-auto rounded-md border">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="sticky top-0 bg-muted text-left"><tr>{['No.','Due Date','Agreed Principal','Agreed Interest','Scheduled','Credited','Remaining','Status'].map((h) => <th key={h} className="p-2 whitespace-nowrap">{h}</th>)}</tr></thead>
                <tbody>
                  {pending && loan.plan?.installments.map((r) => <tr key={r.installmentNumber} className="border-t"><td className="p-2">{r.installmentNumber}</td><td className="p-2">{r.dueDate}</td><td className="p-2">{formatCurrency(r.principalAmount)}</td><td className="p-2">{formatCurrency(r.interestAmount)}</td><td className="p-2">{formatCurrency(r.scheduledAmount)}</td><td className="p-2">—</td><td className="p-2">—</td><td className="p-2">Planned</td></tr>)}
                  {!pending && records.map((r) => {
                    const agreed = loan.plan?.installments.find((p) => p.installmentNumber === r.installmentNumber)
                    const status = r.remainingAmount === 0 ? r.status : r.status === 'Cancelled' || r.status === 'Settled Early' ? r.status :
                      r.dueDate < today ? (r.creditedAmount > 0 ? 'Partial / Overdue' : 'Delayed') :
                      r.dueDate === today ? 'Due Today' : 'Upcoming'
                    return <tr key={r.id} className="border-t"><td className="p-2">{r.installmentNumber}</td><td className="p-2 whitespace-nowrap">{r.dueDate}{agreed && agreed.dueDate !== r.dueDate && <p className="text-xs text-muted-foreground">Original: {agreed.dueDate}</p>}</td><td className="p-2 whitespace-nowrap">{agreed ? formatCurrency(agreed.principalAmount) : '—'}</td><td className="p-2 whitespace-nowrap">{agreed ? formatCurrency(agreed.interestAmount) : '—'}</td><td className="p-2 whitespace-nowrap">{formatCurrency(r.scheduledAmount)}</td><td className="p-2 whitespace-nowrap">{formatCurrency(r.creditedAmount)}</td><td className="p-2 whitespace-nowrap">{formatCurrency(r.remainingAmount)}</td><td className="p-2 whitespace-nowrap">{status}</td></tr>
                  })}
                </tbody>
              </table>
              {!pending && records.length === 0 && <p className="p-4 text-sm text-muted-foreground">No released installment records available.</p>}
            </div>
          </section>
          {pending && (
            <div className="space-y-4 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Pending Release</h3><Button variant="outline" onClick={onEdit}>Edit Terms</Button></div>
              <p className="text-sm text-muted-foreground">Confirming creates installments, updates borrower totals and posts one cash disbursement to the session financial ledger.</p>
              <div className="grid grid-cols-2 gap-3 rounded-md bg-muted p-3 text-sm">
                <div>Available cash now<p className="font-semibold">{formatCurrency(available / 100)}</p></div>
                <div>After release<p className="font-semibold">{formatCurrency((available - cents(loan.principal)) / 100)}</p></div>
              </div>
              {insufficient && <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <p>Insufficient cash at the release date or today. Add capital first, or explicitly confirm a demo funding override with a reason.</p>
                <label className="flex items-start gap-2"><input type="checkbox" checked={fundingOverride} onChange={(e) => setFundingOverride(e.target.checked)}/>Allow insufficient-funds demonstration release</label>
              </div>}
              <div className="space-y-2"><Label htmlFor="release-reason">Release remarks {loan.releaseDate < today || insufficient ? '(reason required)' : '(optional)'}</Label><Textarea id="release-reason" rows={2} value={releaseReason} onChange={(e) => setReleaseReason(e.target.value)}/></div>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)}/>I confirm that this is a demonstration release, not an actual cash disbursement.</label>
              <Button disabled={!confirmed || loan.releaseDate > today || (insufficient && (!fundingOverride || !releaseReason.trim()))} onClick={() => perform(() => releaseLoan(loan.loanCode, confirmed, releaseReason, fundingOverride), 'Demo loan released')}>Confirm Demo Release</Button>
              {loan.releaseDate > today && <p className="text-sm text-muted-foreground">A future planned release cannot be confirmed today.</p>}
              <div className="space-y-2 border-t pt-4"><Label htmlFor="loan-cancel-reason">Cancel Draft Reason</Label><Textarea id="loan-cancel-reason" value={cancelReason} rows={2} onChange={(e) => setCancelReason(e.target.value)}/><Button variant="destructive" disabled={!cancelReason.trim()} onClick={() => { if (window.confirm('Cancel this unreleased loan?')) perform(() => cancelPendingLoan(loan.loanCode, cancelReason), 'Pending loan cancelled') }}>Cancel Pending Loan</Button></div>
            </div>
          )}
          {loan.status === 'Active' && (
            <section className="space-y-3 rounded-lg border p-4">
              <h3 className="font-semibold">Change Unpaid Installment Due Date</h3>
              <p className="text-sm text-muted-foreground">Original dates remain preserved. Paid or partially credited installments cannot be changed here. Released cancellation and early settlement require the separate financial workflow.</p>
              <div className="space-y-2"><Label htmlFor="change-installment">Installment</Label><select id="change-installment" className="min-h-10 w-full rounded-md border bg-background px-3" value={installmentCode} onChange={(e) => {setInstallmentCode(e.target.value);setNewDate(eligibleDateEdits.find((r)=>r.installmentCode===e.target.value)?.dueDate ?? '')}}><option value="">Choose unpaid installment</option>{eligibleDateEdits.map((r) => <option key={r.id} value={r.installmentCode}>{r.installmentNumber} — {r.dueDate}</option>)}</select></div>
              <div className="space-y-2"><Label htmlFor="new-due">New Due Date</Label><Input id="new-due" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)}/></div>
              <div className="space-y-2"><Label htmlFor="date-reason">Reason</Label><Textarea id="date-reason" value={dateReason} rows={2} onChange={(e) => setDateReason(e.target.value)}/></div>
              <Button variant="outline" disabled={!installmentCode || !newDate || !dateReason.trim() || loan.advanceBalance > 0 || loan.scheduleCount !== loan.totalInstallments}
                onClick={() => perform(() => { rescheduleInstallment(loan.loanCode, installmentCode, newDate, dateReason); setInstallmentCode(''); setNewDate(''); setDateReason('') }, 'Installment date updated')}>Confirm Date Change</Button>
            </section>
          )}
          <section className="space-y-2">
            <h3 className="font-semibold">Loan Activity History</h3>
            {loan.activities.length === 0 ? <p className="text-sm text-muted-foreground">No new activity recorded for this demonstration loan.</p> :
              <ul className="divide-y rounded-md border">{[...loan.activities].reverse().map((event) => <li key={event.id} className="p-3"><p className="text-sm font-semibold">{event.kind}</p><p className="text-xs text-muted-foreground">{new Date(event.recordedAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })}</p><p className="text-sm break-words">{event.reason}</p>{event.previousDueDate && <p className="text-xs">{event.installmentCode}: {event.previousDueDate} → {event.newDueDate}</p>}</li>)}</ul>}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}
