import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { formatCurrency } from '@/utils/formatters'
import { usePayments } from '../../payments/hooks/usePayments'
import { getLoanToday } from '../../loans/utils/loan-calculations.utils'
import type { FinancialEntry, ManualKind, ManualTransactionInput } from '../types/finance.types'
import { adjustManual, cents, expenseCategories, manualKinds, recordManual, remainingLoss, summarizeFinance } from '../utils/finance-ledger.utils'

interface Props { original?: FinancialEntry; onClose: () => void }
const currency = (value: number) => formatCurrency(value / 100)
const selectClass = 'min-h-10 w-full rounded-md border bg-background px-3 text-sm'

export default function FinancialTransactionDialog({ original, onClose }: Props) {
  const { finance, recordFinancialTransaction, adjustFinancialTransaction } = usePayments()
  const today = getLoanToday()
  const [kind, setKind] = useState<ManualKind>((original?.kind as ManualKind | undefined) ?? 'Initial Capital')
  const [amount, setAmount] = useState(original ? (original.components[0].amount / 100).toFixed(2) : '')
  const [date, setDate] = useState(original?.effectiveDate ?? today)
  const [description, setDescription] = useState(original?.description ?? '')
  const [reason, setReason] = useState('')
  const [category, setCategory] = useState(original?.category ?? 'Transportation')
  const [recipient, setRecipient] = useState(original?.recipient ?? '')
  const [period, setPeriod] = useState(original?.salaryPeriod ?? '')
  const [relatedLoss, setRelatedLoss] = useState(original?.sourceId ?? '')
  const [attachment, setAttachment] = useState<File | null>(original?.attachment ?? null)
  const [investigated, setInvestigated] = useState(false)
  const [review, setReview] = useState<{ input: ManualTransactionInput; cash: number; profit: number; net: number; ledgerLength: number } | null>(null)

  function preview() {
    try {
      const input: ManualTransactionInput = {
        kind, amount: cents(amount), effectiveDate: date, description, reason, category,
        recipient, salaryPeriod: period, attachment, relatedLossId: relatedLoss, confirmed: true, investigated,
      }
      const next = original
        ? adjustManual(finance, original.id, reason, true, today, input)
        : recordManual(finance, input, today)
      const s = summarizeFinance(next.ledger)
      setReview({ input, cash: s.expectedCash, profit: s.actualProfit, net: s.netCapital, ledgerLength: finance.ledger.length })
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to review transaction.') }
  }
  function save() {
    if (!review) return
    if (review.ledgerLength !== finance.ledger.length) { setReview(null); toast.error('Ledger changed. Review the transaction again.'); return }
    try {
      if (original) adjustFinancialTransaction(original.id, reason, true, review.input)
      else recordFinancialTransaction(review.input)
      toast.success(original ? 'Original preserved; reversal and replacement recorded.' : 'Financial transaction recorded.')
      onClose()
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Transaction not saved.'); setReview(null) }
  }
  const old = summarizeFinance(finance.ledger)
  const categories = [...new Set([...expenseCategories, ...finance.ledger.flatMap((r) => r.category ? [r.category] : [])]) ]
  const losses = finance.ledger.filter((r) => r.kind === 'Missing Funds' &&
    (remainingLoss(finance.ledger, r.id) > 0 || r.id === original?.sourceId))
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{original ? 'Correct ' + original.reference : 'Record Financial Transaction'}</DialogTitle>
          <DialogDescription>Session demonstration ledger. Review the financial impact before confirming.</DialogDescription>
        </DialogHeader>
        {review ? <div className="space-y-4">
          <div className="rounded-lg border bg-muted/40 p-4">
            <p className="font-semibold">{review.input.kind} · {currency(review.input.amount)}</p>
            <p className="text-sm text-muted-foreground">{review.input.effectiveDate}</p>
            {original && <p className="mt-2 text-sm">Original transaction remains in history; a reversal and linked replacement will be added.</p>}
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <dt>Current cash</dt><dd className="text-right">{currency(old.expectedCash)}</dd>
            <dt>After confirmation</dt><dd className="text-right font-semibold">{currency(review.cash)}</dd>
            <dt>Cash change</dt><dd className="text-right">{currency(review.cash - old.expectedCash)}</dd>
            <dt>Actual profit after</dt><dd className="text-right">{currency(review.profit)}</dd>
            <dt>Net capital after</dt><dd className="text-right">{currency(review.net)}</dd>
          </dl>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setReview(null)}>Back</Button><Button onClick={save}>Confirm and Save</Button></div>
        </div> :
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); preview() }}>
            <div className="space-y-1"><Label htmlFor="finance-kind">Transaction Type</Label>
              <select id="finance-kind" className={selectClass} disabled={!!original} value={kind} onChange={(e) => setKind(e.target.value as ManualKind)}>
                {manualKinds.map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label htmlFor="finance-amount">Amount (PHP)</Label><Input id="finance-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required placeholder="0.00"/></div>
              <div className="space-y-1"><Label htmlFor="finance-date">Effective Date</Label><Input id="finance-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} required/></div>
            </div>
            <p className="text-xs text-muted-foreground">Available cash: {currency(old.expectedCash)} · Net contributed capital: {currency(old.netCapital)} · Undistributed profit: {currency(old.undistributedProfit)}</p>
            {kind === 'Expense' && <div className="space-y-1"><Label htmlFor="finance-category">Expense Category</Label><Input id="finance-category" list="finance-categories" value={category} onChange={(e) => setCategory(e.target.value)} required/><datalist id="finance-categories">{categories.map((r) => <option key={r} value={r}/>)}</datalist><p className="text-xs text-muted-foreground">Choose a default or enter your own category.</p></div>}
            {kind === 'Salary' && <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><Label htmlFor="finance-recipient">Recipient</Label><Input id="finance-recipient" value={recipient} onChange={(e) => setRecipient(e.target.value)} required/></div><div className="space-y-1"><Label htmlFor="finance-period">Salary Period (optional)</Label><Input id="finance-period" value={period} onChange={(e) => setPeriod(e.target.value)}/></div></div>}
            {kind === 'Missing Funds Recovery' && <div className="space-y-1"><Label htmlFor="finance-loss">Confirmed Missing Funds</Label><select id="finance-loss" className={selectClass} value={relatedLoss} onChange={(e) => setRelatedLoss(e.target.value)} required><option value="">Select loss</option>{losses.map((r) => <option key={r.id} value={r.id}>{r.reference} — remaining {currency(remainingLoss(finance.ledger, r.id))}</option>)}</select></div>}
            <div className="space-y-1"><Label htmlFor="finance-description">Description (optional)</Label><Input id="finance-description" value={description} onChange={(e) => setDescription(e.target.value)}/></div>
            <div className="space-y-1"><Label htmlFor="finance-reason">Reason {date < today || original || kind === 'Missing Funds' || kind === 'Missing Funds Recovery' ? '(required)' : '(optional)'}</Label><Textarea id="finance-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)}/></div>
            {kind === 'Missing Funds' && <label className="flex items-start gap-2 rounded-md border bg-amber-50 p-3 text-sm text-amber-900"><input type="checkbox" checked={investigated} onChange={(e) => setInvestigated(e.target.checked)}/>I investigated this difference and confirm an actual loss of business cash, not an unresolved count.</label>}
            <div className="space-y-1"><Label htmlFor="finance-proof">Supporting Proof (optional, maximum 5 MB)</Label><Input id="finance-proof" type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}/>{attachment && <div className="flex items-center justify-between gap-2 text-xs"><span className="break-all">{attachment.name}</span><Button type="button" variant="ghost" size="sm" onClick={() => setAttachment(null)}>Remove</Button></div>}<p className="text-xs text-muted-foreground">Stored only in this browser session.</p></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit">Review Transaction</Button></div>
          </form>}
      </DialogContent>
    </Dialog>
  )
}
