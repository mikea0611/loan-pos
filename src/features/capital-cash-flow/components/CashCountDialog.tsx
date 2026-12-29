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
import type { CashReconciliation, ReconciliationInput } from '../types/finance.types'
import { cents } from '../utils/finance-ledger.utils'
import { adjustCount, previewCount, recordCount, unresolvedAmount } from '../utils/reconciliation.utils'

interface Props { original?: CashReconciliation; onClose: () => void }
const currency = (value: number) => formatCurrency(value / 100)

export default function CashCountDialog({ original, onClose }: Props) {
  const { finance, recordCashCount, adjustCashCount } = usePayments()
  const today = getLoanToday()
  const [date, setDate] = useState(original?.effectiveDate ?? today)
  const [actual, setActual] = useState(original ? (original.actualCash / 100).toFixed(2) : '')
  const [reason, setReason] = useState('')
  const [related, setRelated] = useState(original?.relatedCountId ?? '')
  const [detailed, setDetailed] = useState(!!original?.breakdown.length)
  const [items, setItems] = useState(() => original?.breakdown.length
    ? original.breakdown.map((r, i) => ({ id: i, label: r.label, value: (r.amount / 100).toFixed(2) }))
    : [{ id: 0, label: 'Bills', value: '' }, { id: 1, label: 'Coins', value: '' }])
  const [nextId, setNextId] = useState(items.length)
  const [review, setReview] = useState<{ input: ReconciliationInput; expected: number; difference: number; cutoff: number } | null>(null)
  let detailedValue: number | null = null
  if (detailed) {
    try { detailedValue = items.reduce((sum, r) => sum + cents(r.value), 0) }
    catch { detailedValue = null }
  }
  function preview() {
    try {
      const breakdown = detailed ? items.map((r) => ({ label: r.label.trim(), amount: cents(r.value) })) : []
      const input: ReconciliationInput = {
        effectiveDate: date, actualCash: detailed ? breakdown.reduce((sum, r) => sum + r.amount, 0) : cents(actual),
        breakdown, reason, relatedCountId: related, confirmed: true,
      }
      const values = previewCount(finance, input, today)
      if (original) adjustCount(finance, original.id, reason, true, today, input)
      else recordCount(finance, input, today)
      setReview({ input, ...values, cutoff: finance.ledger.length })
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to review cash count.') }
  }
  function save() {
    if (!review) return
    if (finance.ledger.length !== review.cutoff) { setReview(null); toast.error('Ledger changed. Review again.'); return }
    try {
      if (original) adjustCashCount(original.id, reason, true, review.input)
      else recordCashCount(review.input)
      toast.success('Cash count saved.')
      onClose()
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Count not saved.'); setReview(null) }
  }
  const openCounts = finance.counts.filter((r) => r.id !== original?.id && unresolvedAmount(finance, r) > 0)
  return <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>{original ? 'Correct ' + original.reference : 'New Cash Count'}</DialogTitle>
        <DialogDescription>Compare counted funds against the session ledger. Counting alone never creates income or loss.</DialogDescription></DialogHeader>
      {review ? <div className="space-y-4">
        <dl className="grid grid-cols-2 gap-3 rounded-md border p-4 text-sm">
          <dt>Effective date</dt><dd className="text-right">{review.input.effectiveDate}</dd>
          <dt>Expected cash</dt><dd className="text-right font-medium">{currency(review.expected)}</dd>
          <dt>Actual cash counted</dt><dd className="text-right font-medium">{currency(review.input.actualCash)}</dd>
          <dt>Discrepancy</dt><dd className={'text-right font-semibold ' + (review.difference < 0 ? 'text-red-600' : '')}>{currency(review.difference)}</dd>
        </dl>
        <p className="text-sm text-muted-foreground">{review.difference === 0 ? 'Exact match.' : review.difference < 0 ? 'Shortage: investigation required before recognizing missing funds.' : 'Excess: verify the source before recording a resolution.'}</p>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setReview(null)}>Back</Button><Button onClick={save}>Confirm Cash Count</Button></div>
      </div> : <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); preview() }}>
        <div className="space-y-1"><Label htmlFor="count-date">Count Date</Label><Input id="count-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required/></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={detailed} onChange={(e) => setDetailed(e.target.checked)}/>Enter detailed count breakdown</label>
        {detailed ? <div className="space-y-2">
          {items.map((r) => <div key={r.id} className="flex gap-2">
            <Input aria-label="Count item" value={r.label} placeholder="Bills, coins, wallet, etc." onChange={(e) => setItems((old) => old.map((x) => x.id === r.id ? { ...x, label: e.target.value } : x))} required/>
            <Input aria-label="Item amount in pesos" inputMode="decimal" value={r.value} placeholder="0.00" onChange={(e) => setItems((old) => old.map((x) => x.id === r.id ? { ...x, value: e.target.value } : x))} required/>
            <Button type="button" variant="outline" disabled={items.length <= 1} onClick={() => setItems((old) => old.filter((x) => x.id !== r.id))}>Remove</Button>
          </div>)}
          <Button type="button" variant="outline" onClick={() => { setItems((old) => [...old, { id: nextId, label: '', value: '' }]); setNextId((n) => n + 1) }}>Add Count Item</Button>
          <p className="text-sm font-medium">Total: {detailedValue === null ? '—' : currency(detailedValue)}</p>
        </div> : <div className="space-y-1"><Label htmlFor="actual-count">Actual Cash (PHP)</Label><Input id="actual-count" inputMode="decimal" value={actual} onChange={(e) => setActual(e.target.value)} required placeholder="0.00"/></div>}
        {openCounts.length > 0 && <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><p>There are unresolved discrepancies. Link a repeat count so the same loss or excess is not recognized again.</p><Label htmlFor="related-count">Related count</Label><select id="related-count" className="min-h-10 w-full rounded-md border bg-background px-3 text-foreground" value={related} onChange={(e) => setRelated(e.target.value)}><option value="">No related discrepancy</option>{openCounts.map((r) => <option key={r.id} value={r.id}>{r.reference} — {r.difference < 0 ? 'Shortage' : 'Excess'} {currency(unresolvedAmount(finance, r))}</option>)}</select></div>}
        <div className="space-y-1"><Label htmlFor="count-reason">Notes / Reason {date < today || original || related ? '(required)' : '(optional)'}</Label><Textarea id="count-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)}/></div>
        <div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={onClose}>Cancel</Button><Button type="submit">Review Cash Count</Button></div>
      </form>}
    </DialogContent>
  </Dialog>
}
