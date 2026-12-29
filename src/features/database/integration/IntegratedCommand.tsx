import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { display, getIntent, intentKey, peso, type Args, type Review, type Row, type Snapshot } from '../live/live-api'
import { buildArgs, initialValues, type Command } from '../live/live-commands'
import type { connectLocal } from '../live/live-client'
import { borrowerForLoan, commandDefaults } from './live-model'
type Connection = ReturnType<typeof connectLocal>
interface Pending {operation:string;args:Args;request:string;storageKey:string;review:Review}
const message=(e:unknown)=>e instanceof Error?e.message:String(e)
const metrics=[['expected_cash','Expected cash'],['initial_capital','Initial investment'],['additional_capital','Additional capital'],['net_capital','Net contributed capital'],['lifetime_invested','Lifetime invested capital'],['principal_recovered','Principal recovered'],['outstanding_principal','Outstanding principal'],['actual_profit','Actual profit'],['projected_profit','Projected profit'],['undistributed_profit','Undistributed profit'],['unrecognized_advance','Unrecognized advances'],['consistency_difference','Consistency difference']] as const
const effectMoney = new Set(['principal','agreed_interest','agreed_payable','first_installment','last_installment','regular_amount','advance_amount','penalty_amount','total_received','cash_delta','expected_cash','actual_cash','discrepancy','amount','principal_due','interest_due','principal_paid','interest_paid','penalty_assessed','penalty_paid','remaining_amount','principal_before','interest_before','principal_waiver','interest_waiver','advance_applied','cash_required','penalty_due','actual_refund','settlement_amount'])
const effectKeys = ['full_name','contact_number','address','remarks','archive_reason','first_due_date','maturity_date','term_mode','monthly_interest_rate','installment_count','reference','status','principal','agreed_interest','agreed_payable','first_installment','last_installment','release_date','payment_date','regular_amount','advance_amount','penalty_amount','total_received','method_label','external_reference','kind','effective_date','cash_delta','expected_cash','actual_cash','discrepancy','amount','remaining_amount','penalty_assessed','penalty_paid','count','resolution_type','settlement_amount','principal_before','interest_before','principal_waiver','interest_waiver','advance_applied','cash_required','penalty_due','adjustment_type','actual_refund','action','reason']
function ReviewPanel({pending,confirmation,setConfirmation,onCommit,onCancel,busy}:{pending:Pending;confirmation:boolean;setConfirmation:(value:boolean)=>void;onCommit:()=>void;onCancel:()=>void;busy:boolean}) {
  const {review}=pending
  return <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
    <h3 className="font-semibold">Review database result</h3>
    {review.replayed&&<p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">This request was already completed. Confirming again will retrieve the original result without another posting.</p>}
    <p className="text-sm text-muted-foreground">The database ran the exact operation and rolled back the review. Nothing new is saved until confirmation. References shown here are provisional.</p>
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&_dt]:text-xs [&_dt]:text-muted-foreground [&_dd]:break-words [&_dd]:font-medium">{Object.entries(pending.args).filter(([,v])=>v!==null).map(([k,v])=><div key={k}><dt>{k.replace(/_/g,' ')}</dt><dd>{display(v)}</dd></div>)}</dl>
    <h3 className="font-semibold">Financial impact</h3>
    <div className="overflow-x-auto [&_table]:w-full [&_td]:border-b [&_td]:p-2 [&_th]:p-2 [&_th]:text-left"><table><thead><tr><th>Metric</th><th>Before</th><th>After confirmation</th></tr></thead><tbody>{metrics.filter(([k])=>review.before[k]!==review.after[k]||k==='expected_cash').map(([k,label])=><tr key={k}><td>{label}</td><td>{peso(review.before[k])}</td><td>{peso(review.after[k])}</td></tr>)}</tbody></table></div>
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&_dt]:text-xs [&_dt]:text-muted-foreground [&_dd]:break-words [&_dd]:font-medium">{effectKeys.filter(k=>review.effect[k]!==undefined).map(k=><div key={k}><dt>{k.replace(/_/g,' ')}</dt><dd>{effectMoney.has(k)?peso(review.effect[k]):display(review.effect[k])}</dd></div>)}</dl>
    {['allocations','advance_reservations'].map(key=>{
      const list=review.effect[key]
      return Array.isArray(list)&&list.length>0?<div key={key}><h3 className="font-semibold">{key==='allocations'?'Regular / penalty allocation':'Future advance reservations'}</h3><ul>{list.map((r:Row,i:number)=><li key={i}>{display(r.due_date)} · {key==='allocations'?'Principal '+peso(r.principal)+' / Interest '+peso(r.interest)+' / Penalty '+peso(r.penalty):peso(r.amount)}</li>)}</ul></div>:null
    })}
    {['settlement_allocations','adjustment_items'].map(key=>{
      const list=review.effect[key]
      return Array.isArray(list)&&list.length>0?<div key={key}><h3 className="font-semibold">{key.replace(/_/g,' ')}</h3><div className="overflow-x-auto [&_table]:w-full [&_td]:border-b [&_td]:p-2 [&_th]:p-2 [&_th]:text-left"><table><thead><tr>{Object.keys(list[0] as Row).filter(k=>!k.endsWith('_id')).map(k=><th key={k}>{k.replace(/_/g,' ')}</th>)}</tr></thead><tbody>{list.map((r:Row,i:number)=><tr key={i}>{Object.entries(r).filter(([k])=>!k.endsWith('_id')).map(([k,v])=><td key={k}>{display(v)}</td>)}</tr>)}</tbody></table></div></div>:null
    })}
    {!!review.effect.replacement&&<h3 className="font-semibold">Replacement payment: {display((review.effect.replacement as Row).total_received)} PHP</h3>}
    <label className="flex items-start gap-2 rounded-md border bg-card p-3"><input type="checkbox" checked={confirmation} disabled={busy} onChange={e=>setConfirmation(e.target.checked)}/> I have reviewed the inputs and financial effect and authorize this local test transaction.</label>
    <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Return to form / review again</Button><Button type="button" disabled={!confirmation||busy} onClick={onCommit}>{busy?'Working…':'Confirm and save'}</Button></div>
  </div>
}

function CommandForm({command,snapshot,defaults,connection,owner,onSaved,onWorking,disabled}:{command:Command;snapshot:Snapshot;defaults:Record<string,string>;connection:Connection;owner:string;onSaved:(id:string)=>Promise<void>;onWorking:(busy:boolean)=>void;disabled:boolean}) {
  const [values,setValues]=useState(()=>({...initialValues(command),...defaults}))
  const [paymentBorrower,setPaymentBorrower]=useState(()=>String(borrowerForLoan(snapshot,defaults.loan)?.id??''))
  const [pending,setPending]=useState<Pending|null>(null)
  const [confirmed,setConfirmed]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const locked=useRef(false)
  function working(value:boolean) {locked.current=value;setBusy(value);onWorking(value)}
  async function review(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if(locked.current||disabled)return
    working(true);setError('');setConfirmed(false)
    try {
      const args=buildArgs(command,values)
      if (!await connection.api.isOwner()) throw new Error('Owner authorization required.')
      const key=await intentKey(owner,command.name,args)
      const acquire=()=>getIntent(localStorage,key)
      const request=navigator.locks?await navigator.locks.request(key,acquire):acquire()
      const response=await connection.api.review(command.name,args,request)
      setPending({operation:command.name,args,request,storageKey:key,review:response})
    } catch(e){setError(message(e))}
    finally{working(false)}
  }
  async function commit() {
    if(!pending||!confirmed||locked.current||disabled)return
    working(true);setError('')
    try {
      if (!await connection.api.isOwner()) throw new Error('Owner authorization required.')
      const result=await connection.api.commit(pending.operation,pending.args,pending.request,pending.review,confirmed)
      try {if(localStorage.getItem(pending.storageKey)===pending.request) localStorage.removeItem(pending.storageKey)}catch { /* confirmed database result remains authoritative */ }
      setPending(null);setConfirmed(false);setValues(initialValues(command))
      await onSaved(result)
    }catch(e){setConfirmed(false);setError(message(e)+' — Review or retry the identical inputs; the original request identifier is retained. Check the database before changing the inputs if the outcome is uncertain.')}
    finally{working(false)}
  }
  return <div className="space-y-3">
    {command.note&&<p className="text-sm text-muted-foreground">{command.note}</p>}
    {error&&<p role="alert" className="rounded-md bg-destructive/10 p-3 text-destructive">{error}</p>}
    {pending?<ReviewPanel pending={pending} confirmation={confirmed} setConfirmation={setConfirmed} busy={busy} onCommit={()=>void commit()} onCancel={()=>{setPending(null);setConfirmed(false)}}/>:
    <form onSubmit={review}>
      {command.name==='record_payment'&&<div className="mb-4 space-y-2 rounded-lg border bg-muted/40 p-3">
        <label className="block text-sm font-medium">Filter loan by borrower<select className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" value={paymentBorrower} disabled={busy} onChange={e=>{setPaymentBorrower(e.target.value);setValues(v=>({...v,loan:''}))}}><option value="">All borrowers with eligible loans</option>{snapshot.borrowers.filter(b=>snapshot.loans.some(l=>l.borrower_id===b.id&&l.status==='active')).map(b=><option key={String(b.id)} value={String(b.id)}>{display(b.full_name)} · {display(b.reference)}</option>)}</select></label>
        <p className="text-xs text-muted-foreground">The server allocates regular payments to the oldest eligible installment. An installment link selects its loan, not an allocation override.</p>
        {values.loan&&<p className="text-sm">Current loan balance: <strong>{peso(snapshot.lp_loan_balances.find(r=>r.id===values.loan)?.loan_balance)}</strong> · Reserved advance: <strong>{peso(snapshot.lp_loan_balances.find(r=>r.id===values.loan)?.unrecognized_advance)}</strong></p>}
      </div>}
      <div className="mb-4 grid gap-4 sm:grid-cols-2">{command.fields.filter(f=>!f.when||f.when(values)).map(field=>{
        const value=values[field.key]??''
        const change=(v:string)=>setValues(previous=>{
          const next={...previous,[field.key]:v}
          if(field.key==='borrower' && ['update_borrower','archive_borrower'].includes(command.name)) {
            return {...next,...commandDefaults(command,snapshot,new URLSearchParams({borrower:v}))}
          }
          if(field.key==='method' && command.name==='payment_method') {
            return {...next,name:String(snapshot.payment_methods.find(r=>r.id===v)?.name??'')}
          }
          return next
        })
        return <label className="space-y-1.5 text-sm font-medium" key={field.key}>{field.label}{field.required?' *':''}
          {field.kind==='select'?<select className="h-10 w-full rounded-md border bg-background px-3 text-sm" disabled={busy} value={value} required={field.required} onChange={e=>change(e.target.value)}><option value="">Select…</option>{field.options?.filter(o=>!(command.name==='record_payment'&&field.key==='loan'&&paymentBorrower)||borrowerForLoan(snapshot,o.value)?.id===paymentBorrower).map(o=><option key={o.value} value={o.value}>{field.key==='loan'?o.label+' · '+display(borrowerForLoan(snapshot,o.value)?.full_name):o.label}</option>)}</select>:
            field.kind==='boolean'?<select className="h-10 w-full rounded-md border bg-background px-3 text-sm" disabled={busy} value={value} onChange={e=>change(e.target.value)}><option value="false">No</option><option value="true">Yes</option></select>:
            field.kind==='textarea'||field.kind==='breakdown'?<Textarea disabled={busy} value={value} required={field.required} rows={3} onChange={e=>change(e.target.value)}/>:
            <Input disabled={busy} value={value} required={field.required} type={field.kind==='date'?'date':'text'} inputMode={field.kind==='money'?'decimal':field.kind==='integer'?'numeric':undefined} onChange={e=>change(e.target.value)}/>}
        </label>
      })}</div>
      <Button type="submit" disabled={busy||disabled}>{busy?'Calculating…':'Review before saving'}</Button>
    </form>}
  </div>
}

export default function IntegratedCommand({command,snapshot,defaults,connection,owner,onSaved,onClose,disabled}:{command:Command;snapshot:Snapshot;defaults:Record<string,string>;connection:Connection;owner:string;onSaved:(id:string)=>Promise<void>;onClose:()=>void;disabled:boolean}) {
  const [working,setWorking]=useState(false)
  return <Dialog open onOpenChange={open=>{if(!open&&!working)onClose()}}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl" showCloseButton={!working} onEscapeKeyDown={e=>{if(working)e.preventDefault()}} onPointerDownOutside={e=>{if(working)e.preventDefault()}}>
      <DialogHeader><DialogTitle>{command.label}</DialogTitle><DialogDescription>Review the database-calculated result before confirming. Local test records only.</DialogDescription></DialogHeader>
      <CommandForm command={command} snapshot={snapshot} defaults={defaults} connection={connection} owner={owner} onSaved={onSaved} onWorking={setWorking} disabled={disabled}/>
    </DialogContent>
  </Dialog>
}
