import { useState } from 'react'
import { useAdminSettings } from '../../settings/hooks/useAdminSettings'
import { getAdminState } from '../../settings/utils/settings.store'
import { methodKey } from '../../settings/utils/settings.utils'
import type { FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatCurrency } from '@/utils/formatters'
import { useBorrowers } from '../../borrowers/hooks/useBorrowers'
import { usePayments } from '../hooks/usePayments'
import { getLoanToday } from '../../loans/utils/loan-calculations.utils'
import type { PaymentFormValues } from '../types/payment.types'
import type { DatedPaymentPreview } from '../utils/dated-payment.utils'

interface RecordPaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}
const selectClass = 'h-11 w-full rounded-md border bg-background px-3 text-sm'
function emptyValues(): PaymentFormValues {
  return {borrowerCode:'',loanCode:'',paymentDate:getLoanToday(),paymentMethod:getAdminState().preferences.paymentMethods.find(m=>m.active)?.name??'',cashReceived:0,penaltyAmount:0,acceptAdvance:false,remarks:''}
}
export default function RecordPaymentDialog({ open, onOpenChange }: RecordPaymentDialogProps) {
  const { borrowers } = useBorrowers()
  const { loans, transactions, previewPayment, recordPayment } = usePayments()
  const [values, setValues] = useState<PaymentFormValues>(emptyValues)
  const {preferences}=useAdminSettings()
  const [manual,setManual]=useState(false)
  const [cashText, setCashText] = useState('')
  const [penaltyText, setPenaltyText] = useState('0')
  const [confirmed, setConfirmed] = useState(false)
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false)
  const availableBorrowers = borrowers.filter((b)=>b.status==='Active' && loans.some((l)=>l.borrowerCode===b.borrowerCode && l.status==='Active'))
  const availableLoans = loans.filter((l)=>l.borrowerCode===values.borrowerCode && l.status==='Active')
  const selectedLoan = availableLoans.find((l)=>l.loanCode===values.loanCode)
  const formValues: PaymentFormValues = {...values,cashReceived: Number(cashText),penaltyAmount:Number(penaltyText)}
  let preview: DatedPaymentPreview | null = null
  let error = ''
  if (selectedLoan && cashText !== '') {
    try { preview = previewPayment(formValues) } catch(e) { error=e instanceof Error?e.message:'Invalid payment.' }
  }
  const similarPayment = preview && transactions.some((r)=>r.status==='Recorded' && r.borrowerCode===values.borrowerCode &&
    r.loanCode===values.loanCode && r.paymentDate===values.paymentDate && methodKey(r.paymentMethod??'')===methodKey(values.paymentMethod) &&
    r.cashReceived===preview.cashReceived)
  function resetConfirmation() {setConfirmed(false);setDuplicateConfirmed(false)}
  function update<K extends keyof PaymentFormValues>(field:K,value:PaymentFormValues[K]) {
    setValues((current)=>({...current,[field]:value,...(field==='borrowerCode'?{loanCode:''}:{})}))
    resetConfirmation()
  }
  function close(openNext:boolean) {
    if(!openNext){setValues(emptyValues());setManual(false);setCashText('');setPenaltyText('0');resetConfirmation()}
    onOpenChange(openNext)
  }
  function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if(!confirmed||!preview||(similarPayment&&!duplicateConfirmed)) return
    try {
      const result=recordPayment(formValues)
      toast.success('Demo payment recorded',{description:result.paymentCode})
      close(false)
    } catch(e){ toast.error(e instanceof Error?e.message:'Unable to record payment.') }
  }
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Record Payment</DialogTitle><DialogDescription>Review the allocation and confirm the demonstration payment.</DialogDescription></DialogHeader>
        <form onSubmit={save} noValidate className="space-y-4">
          <div className="space-y-2"><Label htmlFor="payment-borrower">Borrower *</Label><select id="payment-borrower" className={selectClass} value={values.borrowerCode} onChange={(e)=>update('borrowerCode',e.target.value)}><option value="">Select borrower</option>{availableBorrowers.map((r)=><option key={r.id} value={r.borrowerCode}>{r.fullName} — {r.borrowerCode}</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="payment-loan">Loan *</Label><select id="payment-loan" disabled={!values.borrowerCode} className={selectClass} value={values.loanCode} onChange={(e)=>update('loanCode',e.target.value)}><option value="">Select active loan</option>{availableLoans.map((l)=><option key={l.id} value={l.loanCode}>{l.loanCode} — {formatCurrency(l.outstandingReceivables)}</option>)}</select></div>
          {selectedLoan && <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3"><div><p className="text-xs text-muted-foreground">Outstanding loan</p><p className="font-semibold">{formatCurrency(selectedLoan.outstandingReceivables)}</p></div><div><p className="text-xs text-muted-foreground">Unapplied advance</p><p className="font-semibold">{formatCurrency(selectedLoan.advanceBalance)}</p></div>
            {!selectedLoan.scheduleReconciled && <p className="col-span-2 text-xs text-amber-800">Legacy demo installment history/balance mismatch. Review before using actual data.</p>}</div>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="payment-date">Payment Date</Label><Input id="payment-date" type="date" max={getLoanToday()} value={values.paymentDate} onChange={(e)=>update('paymentDate',e.target.value)}/></div>
            <div className="space-y-2"><Label htmlFor="payment-method">Payment Method</Label><select id="payment-method" className={selectClass} value={manual?'__manual__':values.paymentMethod} onChange={(e)=>{const isManual=e.target.value==='__manual__';setManual(isManual);update('paymentMethod',isManual?'':e.target.value)}}><option value="">Choose method</option>{preferences.paymentMethods.filter(m=>m.active).map(m=><option key={m.id} value={m.name}>{m.name}</option>)}{preferences.allowManualMethod&&<option value="__manual__">Enter other method manually</option>}</select>{manual&&preferences.allowManualMethod&&<Input aria-label="Manual payment method" value={values.paymentMethod} onChange={e=>update('paymentMethod',e.target.value)}/>}</div>
            <div className="space-y-2"><Label htmlFor="payment-cash">Total Received (PHP)</Label><Input id="payment-cash" inputMode="decimal" value={cashText} onChange={(e)=>{setCashText(e.target.value);resetConfirmation()}}/></div>
            <div className="space-y-2"><Label htmlFor="payment-penalty">Penalty Component (PHP)</Label><Input id="payment-penalty" inputMode="decimal" value={penaltyText} onChange={(e)=>{setPenaltyText(e.target.value);resetConfirmation()}}/></div>
          </div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={values.acceptAdvance} onChange={(e)=>update('acceptAdvance',e.target.checked)}/>Explicitly hold any amount for future installments as an advance.</label>
          <div className="space-y-2"><Label htmlFor="payment-remarks">Remarks {values.paymentDate<getLoanToday()?'(historical payment reason required)':'(optional)'}</Label><Textarea id="payment-remarks" value={values.remarks} onChange={(e)=>update('remarks',e.target.value)} rows={2}/></div>
          {error && <p role="alert" className="rounded-md border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}
          {preview && <div className="space-y-2 rounded-lg border p-3">
            <h3 className="font-semibold">Review Allocation</h3>
            <div className="grid grid-cols-2 gap-3">{[['Regular',preview.regularAmount],['Advance (Unrecognized)',preview.advanceAmount],['Penalty',preview.penaltyAmount],['Total Received',preview.cashReceived]].map(([label,amount])=><div key={String(label)}><p className="text-xs text-muted-foreground">{label}</p><p className="font-semibold">{formatCurrency(Number(amount))}</p></div>)}</div>
            {preview.allocations.length>0 && <ul className="divide-y text-sm">{preview.allocations.map((a)=><li key={a.id} className="flex justify-between py-2"><span>{a.installmentCode}</span><span className="font-medium">{formatCurrency(a.amount)}</span></li>)}</ul>}
            {similarPayment && <label className="flex items-start gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900"><input type="checkbox" className="mt-1" checked={duplicateConfirmed} onChange={(e)=>setDuplicateConfirmed(e.target.checked)}/>A similar payment exists. I reviewed it and confirm this is a separate payment.</label>}
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={confirmed} onChange={(e)=>setConfirmed(e.target.checked)}/>I reviewed the date, payment components and allocation.</label>
          </div>}
          <DialogFooter><Button type="button" variant="outline" onClick={()=>close(false)}>Cancel</Button><Button type="submit" disabled={!preview||!confirmed||!!similarPayment&&!duplicateConfirmed}>Confirm Payment</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
