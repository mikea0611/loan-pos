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
import type { CashReconciliation, FinancialEntry } from '../types/finance.types'
import { adjustManual, cents, summarizeFinance } from '../utils/finance-ledger.utils'
import { adjustCount, resolveCount, unresolvedAmount } from '../utils/reconciliation.utils'

export type FinanceAction = { kind: 'void-entry'; record: FinancialEntry }
  | { kind: 'void-count' | 'resolve-count'; record: CashReconciliation }
const currency = (value: number) => formatCurrency(value / 100)

export default function FinanceActionDialog({ action, onClose }: { action: FinanceAction; onClose: () => void }) {
  const { finance, adjustFinancialTransaction, adjustCashCount, resolveCashCount } = usePayments()
  const [amount, setAmount] = useState(action.kind === 'resolve-count' ? (unresolvedAmount(finance, action.record) / 100).toFixed(2) : '')
  const [reason, setReason] = useState('')
  const [review, setReview] = useState<{ cash: number; profit: number; amount: number; cutoff: number } | null>(null)
  const today = getLoanToday()
  const resolve = action.kind === 'resolve-count'
  const title = resolve ? 'Resolve ' + action.record.reference : 'Void ' + action.record.reference
  const shortage = action.kind === 'resolve-count' && action.record.difference < 0
  function preview() {
    try {
      const value = resolve ? cents(amount) : 0
      const next = action.kind === 'void-entry' ? adjustManual(finance, action.record.id, reason, true, today)
        : action.kind === 'void-count' ? adjustCount(finance, action.record.id, reason, true, today)
          : resolveCount(finance, action.record.id, value, reason, true, today)
      const summary = summarizeFinance(next.ledger)
      setReview({ cash: summary.expectedCash, profit: summary.actualProfit, amount: value, cutoff: finance.ledger.length })
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Action cannot be completed.') }
  }
  function confirm() {
    if (!review) return
    if (review.cutoff !== finance.ledger.length) { setReview(null); toast.error('Ledger changed. Review again.'); return }
    try {
      if (action.kind === 'void-entry') adjustFinancialTransaction(action.record.id, reason, true)
      else if (action.kind === 'void-count') adjustCashCount(action.record.id, reason, true)
      else resolveCashCount(action.record.id, review.amount, reason, true)
      toast.success('Financial history updated; original record preserved.'); onClose()
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Action not saved.'); setReview(null) }
  }
  return <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
    <DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{resolve ? (shortage ? 'Confirm investigated actual missing funds.' : 'Confirm the verified source of extra cash. This is a non-profit balancing adjustment, not automatically income.') : 'Preserve the original record and create a linked adjustment. Automatic financial transactions must be corrected in their originating workflow.'}</DialogDescription></DialogHeader>
    {review ? <div className="space-y-4">
      <div className="space-y-2 rounded-md border p-4 text-sm">
        <p>Expected cash before: {currency(summarizeFinance(finance.ledger).expectedCash)}</p>
        <p>Expected cash after: <strong>{currency(review.cash)}</strong></p>
        <p>Actual profit after: {currency(review.profit)}</p>
        {resolve && <p>Discrepancy resolution: {currency(review.amount)}</p>}
        <p className="break-words">Reason: {reason}</p>
      </div>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setReview(null)}>Back</Button><Button variant={resolve ? 'default' : 'destructive'} onClick={confirm}>Confirm {resolve ? 'Resolution' : 'Void'}</Button></div>
    </div> : <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); preview() }}>
      {action.kind === 'resolve-count' && <div className="space-y-1"><Label htmlFor="resolution-amount">Amount to Resolve (PHP)</Label><Input id="resolution-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required/><p className="text-xs text-muted-foreground">Remaining: {currency(unresolvedAmount(finance, action.record))}</p></div>}
      <div className="space-y-1"><Label htmlFor="finance-action-reason">{resolve ? 'Investigation Result / Verified Source' : 'Adjustment Reason'}</Label><Textarea id="finance-action-reason" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} required/></div>
      {resolve && <p className="text-xs text-muted-foreground">Do not enter a cash adjustment for money already recorded as a payment, contribution, or other ledger transaction. Those source records require review first.</p>}
      <div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={onClose}>Cancel</Button><Button type="submit">Review Impact</Button></div>
    </form>}
    </DialogContent>
  </Dialog>
}
