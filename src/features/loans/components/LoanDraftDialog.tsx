import { useState } from 'react'
import { getAdminState } from '../../settings/utils/settings.store'
import type { FormEvent } from 'react'
import { toast } from 'sonner'
import { useBorrowers } from '../../borrowers/hooks/useBorrowers'
import { usePayments } from '../../payments/hooks/usePayments'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { formatCurrency } from '@/utils/formatters'
import { calculateLoanPlan, getLoanToday } from '../utils/loan-calculations.utils'
import type { LoanTermsInput, LoanView } from '../types/loan.types'

interface LoanDraftDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  draft?: LoanView
  initialBorrowerCode?: string
}
const selectClass = 'min-h-10 w-full rounded-md border bg-background px-3 text-sm'

export default function LoanDraftDialog({ open, onOpenChange, draft, initialBorrowerCode }: LoanDraftDialogProps) {
  const { borrowers } = useBorrowers()
  const { createLoan, editLoan } = usePayments()
  const [borrowerCode, setBorrowerCode] = useState(draft?.borrowerCode ?? initialBorrowerCode ?? '')
  const [remarks, setRemarks] = useState(draft?.remarks ?? '')
  const [terms, setTerms] = useState<LoanTermsInput>(() => draft?.terms ?? ({
    principal: '', termMode: 'monthly', months: '3', weeks: '12', monthlyRate: getAdminState().preferences.monthlyRate,
    customInterest: '', releaseDate: getLoanToday(), firstDueDate: '',
  }))
  const [submitted, setSubmitted] = useState(false)
  const activeBorrowers = borrowers.filter((r) => r.status === 'Active')
  const selectedBorrower = activeBorrowers.find((r) => r.borrowerCode === borrowerCode)
  let plan: ReturnType<typeof calculateLoanPlan> | null = null
  let error = ''
  try { plan = calculateLoanPlan(terms) } catch (e) { error = e instanceof Error ? e.message : 'Invalid loan terms.' }

  function update<K extends keyof LoanTermsInput>(field: K, value: LoanTermsInput[K]) {
    setTerms((current) => ({ ...current, [field]: value }))
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (!plan || !selectedBorrower) return
    try {
      if (draft) {
        editLoan(draft.loanCode, { borrowerCode, terms, remarks })
        toast.success('Pending loan updated')
      } else {
        const code = createLoan({ borrowerCode, terms, remarks })
        toast.success(`${code} prepared for release`)
      }
      onOpenChange(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Unable to save loan.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{draft ? 'Edit Pending Loan' : 'Create Loan'}</DialogTitle>
          <DialogDescription>Review the agreed terms and repayment schedule before saving a pending loan.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} noValidate className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="loan-borrower">Borrower *</Label>
            <select id="loan-borrower" value={borrowerCode} onChange={(e) => setBorrowerCode(e.target.value)} className={selectClass}>
              <option value="">Select an active borrower</option>
              {activeBorrowers.map((r) => <option key={r.id} value={r.borrowerCode}>{r.fullName} — {r.borrowerCode}</option>)}
            </select>
            {submitted && !selectedBorrower && <p role="alert" className="text-sm text-destructive">Select an active borrower.</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="loan-principal">Principal (PHP) *</Label>
              <Input id="loan-principal" inputMode="decimal" value={terms.principal} onChange={(e) => update('principal', e.target.value)} placeholder="10000.00" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="loan-mode">Term Type</Label>
              <select id="loan-mode" className={selectClass} value={terms.termMode}
                onChange={(e) => update('termMode', e.target.value as LoanTermsInput['termMode'])}>
                <option value="monthly">Standard Monthly (4 weeks/month)</option>
                <option value="custom-weekly">Custom Weekly</option>
              </select>
            </div>
            {terms.termMode === 'monthly' ? <>
              <div className="space-y-2">
                <Label htmlFor="loan-months">Term (Months) *</Label>
                <Input id="loan-months" inputMode="numeric" value={terms.months} onChange={(e) => update('months', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="loan-rate">Flat Monthly Interest (%) *</Label>
                <Input id="loan-rate" inputMode="decimal" value={terms.monthlyRate} onChange={(e) => update('monthlyRate', e.target.value)} />
              </div>
            </> : <>
              <div className="space-y-2">
                <Label htmlFor="loan-weeks">Custom Weeks *</Label>
                <Input id="loan-weeks" inputMode="numeric" value={terms.weeks} onChange={(e) => update('weeks', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="loan-interest">Agreed Total Interest (PHP) *</Label>
                <Input id="loan-interest" inputMode="decimal" value={terms.customInterest} onChange={(e) => update('customInterest', e.target.value)} placeholder="Enter agreed amount" />
              </div>
            </>}
            <div className="space-y-2">
              <Label htmlFor="loan-release">Proposed Release Date *</Label>
              <Input id="loan-release" type="date" value={terms.releaseDate} onChange={(e) => update('releaseDate', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="loan-first-due">First Due Date *</Label>
              <Input id="loan-first-due" type="date" value={terms.firstDueDate} onChange={(e) => update('firstDueDate', e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="loan-remarks">Remarks</Label>
            <Textarea id="loan-remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={2}/>
          </div>
          {plan ? (
            <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
              <h3 className="font-semibold">Repayment preview</h3>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {[
                  ['Principal', formatCurrency(plan.principal)],
                  ['Agreed Interest', formatCurrency(plan.agreedInterest)],
                  ['Total Payable', formatCurrency(plan.agreedPayable)],
                  ['Installments', String(plan.totalInstallments)],
                  ['First Payment', formatCurrency(plan.installments[0].scheduledAmount)],
                  ['Final Payment', formatCurrency(plan.installments[plan.installments.length - 1].scheduledAmount)],
                ].map(([label, value]) => <div key={label}><p className="text-xs text-muted-foreground">{label}</p><p className="font-semibold tabular-nums">{value}</p></div>)}
              </div>
              <p className="text-xs text-muted-foreground">Maturity: {plan.maturityDate}. Original principal and interest totals reconcile to the centavo.</p>
              <div className="max-h-52 overflow-auto rounded-md border bg-background">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted text-left"><tr>{['No.', 'Due date', 'Principal', 'Interest', 'Payable'].map((h) => <th key={h} className="p-2 whitespace-nowrap">{h}</th>)}</tr></thead>
                  <tbody>{plan.installments.map((r) => <tr key={r.installmentNumber} className="border-t"><td className="p-2">{r.installmentNumber}</td><td className="p-2 whitespace-nowrap">{r.dueDate}</td><td className="p-2 tabular-nums whitespace-nowrap">{formatCurrency(r.principalAmount)}</td><td className="p-2 tabular-nums whitespace-nowrap">{formatCurrency(r.interestAmount)}</td><td className="p-2 font-medium tabular-nums whitespace-nowrap">{formatCurrency(r.scheduledAmount)}</td></tr>)}</tbody>
                </table>
              </div>
            </div>
          ) : <p role={submitted ? 'alert' : undefined} className={submitted ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>{error || 'Enter terms to view repayment preview.'}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">{draft ? 'Save Draft Changes' : 'Save Pending Loan'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
