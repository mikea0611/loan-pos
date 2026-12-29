import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { connectLocal } from './live-client'
import { csvText, display, getIntent, intentKey, peso, type Args, type Review, type Row, type Snapshot } from './live-api'
import { buildArgs, commands, initialValues, sections, type Column, type Command, type Module, type Section } from './live-commands'
import './live.css'

const modules: Module[] = ['Overview','Borrowers','Loans','Collections','Payments','Capital & Cash Flow','Reconciliation','Reports','Settings']
const message=(e:unknown)=>e instanceof Error?e.message:String(e)
const setup=(() => {
  try {return {connection:connectLocal(),error:null}}
  catch(e) {return {connection:null,error:message(e)}}
})()
type Connection=ReturnType<typeof connectLocal>
interface Pending {operation:string;args:Args;request:string;storageKey:string;review:Review}

function downloadCsv(name:string,columns:Column[],rows:Row[]) {
  const url=URL.createObjectURL(new Blob([csvText(columns,rows)],{type:'text/csv;charset=utf-8'}))
  const link=document.createElement('a');link.href=url;link.download=name+'.csv';link.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function cell(row:Row,column:Column,snapshot:Snapshot) {
  if(column.link) {
    const linked=snapshot[column.link].find(item=>item.id===row[column.key])
    if(linked) return display(linked.reference??linked.due_date??linked.name??linked.id)+(linked.full_name?' — '+display(linked.full_name):'')
  }
  return column.money?peso(row[column.key]):display(row[column.key])
}
function DataTable({section,snapshot,module,onReceipt}:{section:Section;snapshot:Snapshot;module:Module;onReceipt:(row:Row)=>void}) {
  const [search,setSearch]=useState('')
  const [page,setPage]=useState(1)
  const [from,setFrom]=useState('')
  const [to,setTo]=useState('')
  const dateColumn=section.columns.find(c=>['due_date','payment_date','effective_date','count_date','reminder_date','issued_at','release_date','created_at','updated_at'].includes(c.key))
  const raw=snapshot[section.table].filter(r=>module!=='Collections'||section.table!=='installments'||snapshot.loans.some(l=>l.id===r.loan_id&&l.release_date!==null))
  const rows=raw.filter(row=>{
    const rowDate=dateColumn?String(row[dateColumn.key]??'').slice(0,10):''
    return (!from||rowDate>=from)&&(!to||rowDate<=to)&&section.columns.some(c=>cell(row,c,snapshot).toLowerCase().includes(search.toLowerCase()))
  }).sort((a,b)=>String(b.reference??b.created_at??b.due_date??b.id??'').localeCompare(String(a.reference??a.created_at??a.due_date??a.id??''),undefined,{numeric:true}))
  const pages=Math.max(1,Math.ceil(rows.length/15))
  const current=Math.min(page,pages)
  const exportRows=()=>rows.map(row=>Object.fromEntries(section.columns.map(c=>[c.key,c.link?cell(row,c,snapshot):row[c.key]])))
  return <section className="lp-panel">
    <div className="lp-panel-head"><h2>{section.title}</h2><button type="button" onClick={()=>downloadCsv(section.table,section.columns,exportRows())} disabled={!rows.length}>Export CSV</button></div>
    <div className="lp-toolbar">
      <input aria-label={'Search '+section.title} placeholder="Search records" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}} />
      {dateColumn&&<><label>From <input type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(1)}} /></label><label>To <input type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(1)}} /></label></>}
    </div>
    {rows.length===0?<p className="lp-muted">No matching database records.</p>:<div className="lp-table-scroll"><table><thead><tr>{section.columns.map(c=><th key={c.key}>{c.label}</th>)}{['payment_receipts','early_settlements'].includes(section.table)&&<th>Document</th>}</tr></thead>
      <tbody>{rows.slice((current-1)*15,current*15).map((row,index)=><tr key={String(row.id??row.reference??row.key??index)}>{section.columns.map(c=><td key={c.key}>{cell(row,c,snapshot)}</td>)}{['payment_receipts','early_settlements'].includes(section.table)&&<td><button type="button" disabled={section.table==='early_settlements'&&!row.acknowledgment_snapshot} onClick={()=>onReceipt(row)}>View</button></td>}</tr>)}</tbody>
    </table></div>}
    <div className="lp-panel-head lp-muted"><span>{rows.length} records · Page {current} of {pages}</span><div className="lp-toolbar"><button type="button" disabled={current<=1} onClick={()=>setPage(current-1)}>Previous</button><button type="button" disabled={current>=pages} onClick={()=>setPage(current+1)}>Next</button></div></div>
  </section>
}

const metrics=[['expected_cash','Expected cash'],['initial_capital','Initial investment'],['additional_capital','Additional capital'],['net_capital','Net contributed capital'],['lifetime_invested','Lifetime invested capital'],['principal_recovered','Principal recovered'],['outstanding_principal','Outstanding principal'],['actual_profit','Actual profit'],['projected_profit','Projected profit'],['undistributed_profit','Undistributed profit'],['unrecognized_advance','Unrecognized advances'],['consistency_difference','Consistency difference']] as const
const effectMoney = new Set(['principal','agreed_interest','agreed_payable','first_installment','last_installment','regular_amount','advance_amount','penalty_amount','total_received','cash_delta','expected_cash','actual_cash','discrepancy','amount','principal_due','interest_due','principal_paid','interest_paid','penalty_assessed','penalty_paid','remaining_amount','principal_before','interest_before','principal_waiver','interest_waiver','advance_applied','cash_required','penalty_due','actual_refund','settlement_amount'])
const effectKeys = ['reference','status','principal','agreed_interest','agreed_payable','installment_count','first_installment','last_installment','release_date','payment_date','regular_amount','advance_amount','penalty_amount','total_received','method_label','external_reference','kind','effective_date','cash_delta','expected_cash','actual_cash','discrepancy','amount','remaining_amount','penalty_assessed','penalty_paid','count','resolution_type','settlement_amount','principal_before','interest_before','principal_waiver','interest_waiver','advance_applied','cash_required','penalty_due','adjustment_type','actual_refund','action','reason']
function ReviewPanel({pending,confirmation,setConfirmation,onCommit,onCancel,busy}:{pending:Pending;confirmation:boolean;setConfirmation:(value:boolean)=>void;onCommit:()=>void;onCancel:()=>void;busy:boolean}) {
  const {review}=pending
  return <div className="lp-review">
    <h3>Review database result</h3>
    {review.replayed&&<p className="lp-warning">This request was already completed. Confirming again will retrieve the original result without another posting.</p>}
    <p className="lp-muted">The database ran the exact operation and rolled back the review. Nothing new is saved until confirmation. References shown here are provisional.</p>
    <dl className="lp-detail">{Object.entries(pending.args).filter(([,v])=>v!==null).map(([k,v])=><div key={k}><dt>{k.replace(/_/g,' ')}</dt><dd>{display(v)}</dd></div>)}</dl>
    <h3>Financial impact</h3>
    <div className="lp-table-scroll"><table><thead><tr><th>Metric</th><th>Before</th><th>After confirmation</th></tr></thead><tbody>{metrics.filter(([k])=>review.before[k]!==review.after[k]||k==='expected_cash').map(([k,label])=><tr key={k}><td>{label}</td><td>{peso(review.before[k])}</td><td>{peso(review.after[k])}</td></tr>)}</tbody></table></div>
    <dl className="lp-detail">{effectKeys.filter(k=>review.effect[k]!==undefined).map(k=><div key={k}><dt>{k.replace(/_/g,' ')}</dt><dd>{effectMoney.has(k)?peso(review.effect[k]):display(review.effect[k])}</dd></div>)}</dl>
    {['allocations','advance_reservations'].map(key=>{
      const list=review.effect[key]
      return Array.isArray(list)&&list.length>0?<div key={key}><h3>{key==='allocations'?'Regular / penalty allocation':'Future advance reservations'}</h3><ul>{list.map((r:Row,i:number)=><li key={i}>{display(r.due_date)} · {key==='allocations'?'Principal '+peso(r.principal)+' / Interest '+peso(r.interest)+' / Penalty '+peso(r.penalty):peso(r.amount)}</li>)}</ul></div>:null
    })}
    {['settlement_allocations','adjustment_items'].map(key=>{
      const list=review.effect[key]
      return Array.isArray(list)&&list.length>0?<div key={key}><h3>{key.replace(/_/g,' ')}</h3><div className="lp-table-scroll"><table><thead><tr>{Object.keys(list[0] as Row).filter(k=>!k.endsWith('_id')).map(k=><th key={k}>{k.replace(/_/g,' ')}</th>)}</tr></thead><tbody>{list.map((r:Row,i:number)=><tr key={i}>{Object.entries(r).filter(([k])=>!k.endsWith('_id')).map(([k,v])=><td key={k}>{display(v)}</td>)}</tr>)}</tbody></table></div></div>:null
    })}
    {!!review.effect.replacement&&<h3>Replacement payment: {display((review.effect.replacement as Row).total_received)} PHP</h3>}
    <label className="lp-confirm"><input type="checkbox" checked={confirmation} disabled={busy} onChange={e=>setConfirmation(e.target.checked)}/> I have reviewed the inputs and financial effect and authorize this local test transaction.</label>
    <div className="lp-toolbar"><button type="button" disabled={busy} onClick={onCancel}>Return to form</button><button type="button" className="lp-primary" disabled={!confirmation||busy} onClick={onCommit}>{busy?'Working…':'Confirm and save'}</button></div>
  </div>
}

function CommandForm({command,connection,owner,onSaved,onWorking,disabled}:{command:Command;connection:Connection;owner:string;onSaved:(id:string)=>Promise<void>;onWorking:(busy:boolean)=>void;disabled:boolean}) {
  const [values,setValues]=useState(()=>initialValues(command))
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
      const result=await connection.api.commit(pending.operation,pending.args,pending.request,pending.review,confirmed)
      try {localStorage.removeItem(pending.storageKey)}catch { /* confirmed database result remains authoritative */ }
      setPending(null);setConfirmed(false);setValues(initialValues(command))
      await onSaved(result)
    }catch(e){setError(message(e)+' — If the result is uncertain, retry the identical inputs; the original request identifier is retained.')}
    finally{working(false)}
  }
  return <div>
    {command.note&&<p className="lp-muted">{command.note}</p>}
    {error&&<p role="alert" className="lp-error">{error}</p>}
    {pending?<ReviewPanel pending={pending} confirmation={confirmed} setConfirmation={setConfirmed} busy={busy} onCommit={()=>void commit()} onCancel={()=>{setPending(null);setConfirmed(false)}}/>:
    <form onSubmit={review}>
      <div className="lp-fields">{command.fields.filter(f=>!f.when||f.when(values)).map(field=>{
        const value=values[field.key]??''
        const change=(v:string)=>setValues(previous=>({...previous,[field.key]:v}))
        return <label key={field.key}>{field.label}{field.required?' *':''}
          {field.kind==='select'?<select disabled={busy} value={value} required={field.required} onChange={e=>change(e.target.value)}><option value="">Select…</option>{field.options?.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:
            field.kind==='boolean'?<select disabled={busy} value={value} onChange={e=>change(e.target.value)}><option value="false">No</option><option value="true">Yes</option></select>:
            field.kind==='textarea'||field.kind==='breakdown'?<textarea disabled={busy} value={value} required={field.required} rows={3} onChange={e=>change(e.target.value)}/>:
            <input disabled={busy} value={value} required={field.required} type={field.kind==='date'?'date':'text'} inputMode={field.kind==='money'?'decimal':field.kind==='integer'?'numeric':undefined} onChange={e=>change(e.target.value)}/>}
        </label>
      })}</div>
      <button type="submit" disabled={busy||disabled} className="lp-primary">{busy?'Calculating…':'Review before saving'}</button>
    </form>}
  </div>
}

function Receipt({row,onClose}:{row:Row;onClose:()=>void}) {
  const settlement=Boolean(row.acknowledgment_snapshot)
  const snap=row.issuance_snapshot??row.acknowledgment_snapshot
  const data=typeof snap==='object'&&snap!==null&&!Array.isArray(snap)?snap as Row:{}
  return <div className="lp-receipt-overlay" role="dialog" aria-modal="true" aria-label="Original document snapshot">
    <section className="lp-receipt lp-panel"><div className="lp-panel-head lp-no-print"><button type="button" onClick={onClose}>Close</button><button type="button" onClick={()=>window.print()}>Print / Save PDF</button><button type="button" onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({reference:row.reference,current_status:row.status,original_snapshot:data},null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=String(row.reference)+'.json';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}}>Save snapshot</button></div>
    <h2>{settlement?'Settlement acknowledgment':'Payment receipt'} · {display(row.reference)}</h2><p>LOCAL TEST — NOT AN OFFICIAL RECEIPT</p><p>Status: {display(row.status)}</p>
    <dl className="lp-detail">{Object.entries(data).map(([k,v])=><div key={k}><dt>{k.replace(/_/g,' ')}</dt><dd>{['regular','advance','penalty','total','settlement','principal_before','interest_before','principal_waiver','interest_waiver','advance_applied','cash_received'].includes(k)?peso(v):display(v)}</dd></div>)}</dl>
    <p>Issued: {display(row.issued_at??row.completed_at)}</p></section>
  </div>
}

function OwnerWorkspace({connection,owner,onLogout}:{connection:Connection;owner:string;onLogout:()=>void}) {
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null)
  const [module,setModule]=useState<Module>('Overview')
  const [operation,setOperation]=useState('')
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [loading,setLoading]=useState(true)
  const [working,setWorking]=useState(false)
  const [receipt,setReceipt]=useState<Row|null>(null)
  const [version,setVersion]=useState(0)
  useEffect(()=>{
    let active=true
    void connection.api.snapshot().then(data=>{if(active){setSnapshot(data);setError('')}}).catch(e=>{if(active)setError(message(e))}).finally(()=>{if(active)setLoading(false)})
    return ()=>{active=false}
  },[connection])
  async function refresh() {
    setLoading(true);setError('')
    try{setSnapshot(await connection.api.snapshot())}
    catch(e){setSnapshot(null);setError('Refresh failed. '+message(e))}
    finally{setLoading(false)}
  }
  async function saved(id:string) {
    setNotice('Database confirmed record '+id+'.')
    await refresh()
    setVersion(v=>v+1)
    setOperation('')
  }
  const choices=snapshot?commands(module,snapshot):[]
  const command=choices.find(c=>c.name===operation)
  const summary=snapshot?.lp_financial_summary[0]
  const recovery=(value:unknown)=>value===null||value===undefined?'N/A':Number.isFinite(Number(value))?Number(value).toFixed(2)+'%':display(value)
  const faults=snapshot?.lp_source_checks.filter(row=>Number(row.expected_cash)!==Number(row.ledger_cash)||['regular_difference','advance_difference','penalty_difference'].some(k=>Number(row[k])!==0)).length??0
  return <div className="lp-app">
    <aside className="lp-sidebar lp-no-print"><div className="lp-brand"><span>LP</span><div>Loan POS<small>Local database</small></div></div><nav aria-label="Modules">{modules.map(name=><button key={name} type="button" disabled={working||loading} className={module===name?'lp-active':''} onClick={()=>{setModule(name);setOperation('');setNotice('')}}>{name}</button>)}</nav><button type="button" onClick={onLogout} disabled={working}>Sign out</button></aside>
    <main className="lp-content">
      <header className="lp-panel-head"><div><p className="lp-kicker">Local testing workspace</p><h1>{module}</h1></div><button type="button" disabled={loading||working} onClick={()=>void refresh()}>Refresh database</button></header>
      <p className="lp-warning">Use fictional records only. This is separate from the demo and is not connected to the hosted Supabase project.</p>
      {notice&&<p role="status" className="lp-success">{notice}</p>}
      {error&&<p role="alert" className="lp-error">{error}</p>}
      {loading&&<p role="status">Reading database…</p>}
      {snapshot&&<>
        <p className="lp-muted">Philippine business date: {snapshot.today}</p>
        {summary&&['Overview','Capital & Cash Flow','Reports','Reconciliation'].includes(module)&&<><div className="lp-metrics">{metrics.map(([key,label])=><div key={key} className="lp-panel"><span>{label}</span><strong>{peso(summary[key])}</strong></div>)}</div>
          <div className="lp-panel lp-panel-head"><div>Cash recovery <strong>{recovery(summary.cash_recovery_percent)}</strong></div><div>Principal recovery <strong>{recovery(summary.principal_recovery_percent)}</strong></div><div>Source discrepancies <strong>{faults}</strong></div></div></>}
        {choices.length>0&&<section className="lp-panel"><h2>Database operation</h2><label>Choose action<select disabled={working||loading} value={operation} onChange={e=>setOperation(e.target.value)}><option value="">Select an action</option>{choices.map(c=><option key={c.name} value={c.name}>{c.label}</option>)}</select></label>
          {command&&<CommandForm key={command.name+':'+version} command={command} connection={connection} owner={owner} onSaved={saved} onWorking={setWorking} disabled={loading}/>}
        </section>}
        {sections(module).map(section=><DataTable key={section.table} section={section} snapshot={snapshot} module={module} onReceipt={setReceipt}/>)}
        {module==='Overview'&&<div className="lp-panel"><h2>Review required before production</h2><p>Independent settlement, payment, finance and count adjustments are available for testing. Dependent reversals, partial refunds, settlement cash refunds, rescheduling, document uploads, Excel import, backup/restore and automatic notification delivery remain gated. Existing demo screens stay available separately.</p></div>}
      </>}
    </main>
    {receipt&&<Receipt row={receipt} onClose={()=>setReceipt(null)}/>}
  </div>
}

function Login({connection}:{connection:Connection}) {
  const [email,setEmail]=useState(''),[password,setPassword]=useState('')
  const [owner,setOwner]=useState<string|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const locked=useRef(false)
  useEffect(()=>{
    const {data:{subscription}}=connection.client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){setOwner(null);setPassword('')}})
    return ()=>subscription.unsubscribe()
  },[connection])
  async function login(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if(locked.current)return
    locked.current=true;setBusy(true);setError('')
    try {
      const result=await connection.client.auth.signInWithPassword({email:email.trim(),password})
      if(result.error)throw result.error
      if(!result.data.user||!await connection.api.isOwner()) {
        throw new Error('This account is not the provisioned Loan POS owner.')
      }
      setOwner(result.data.user.id)
    }catch(e){
      await connection.client.auth.signOut({scope:'local'}).catch(()=>undefined)
      setError(message(e))
    }
    finally{setPassword('');setBusy(false);locked.current=false}
  }
  async function logout() {
    setOwner(null)
    const {error}=await connection.client.auth.signOut({scope:'local'})
    if(error)setError('Sign out: '+error.message)
  }
  if(owner)return <OwnerWorkspace connection={connection} owner={owner} onLogout={()=>void logout()}/>
  return <div className="lp-login"><section className="lp-panel">
    <div className="lp-brand"><span>LP</span><div>Loan POS<small>Local database</small></div></div>
    <h1>Owner sign in</h1><p>Sign in with the verified owner account created in local Supabase Studio.</p>
    {error&&<p className="lp-error" role="alert">{error}</p>}
    <form onSubmit={login}><label>Email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></label>
      <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label>
      <button type="submit" className="lp-primary" disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form>
    <p className="lp-muted">No public sign-up. Your session is held in memory and ends when the page is reloaded.</p>
  </section></div>
}
export default function LiveApp() {
  if(!setup.connection)return <div className="lp-login"><section className="lp-panel"><h1>Local database mode unavailable</h1><p role="alert" className="lp-error">{setup.error}</p><p>Check the Phase 8 local setup instructions. No demo fallback or hosted database connection is attempted.</p></section></div>
  return <Login connection={setup.connection}/>
}
