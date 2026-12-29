import { lazy, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Plus, Wallet, Landmark, FileText, CalendarDays, Activity, AlertTriangle, ArrowLeftRight, TrendingUp, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import StatCard from '@/components/shared/StatCard'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import BorrowersSummaryCards from '../../borrowers/components/BorrowersSummaryCards'
import BorrowerFilterTabs from '../../borrowers/components/BorrowerFilterTabs'
import type { BorrowerFilter } from '../../borrowers/types/borrower.types'
import CollectionWeekCalendar from '../../collections/components/CollectionWeekCalendar'
import DashboardCapitalRecovery from '../../dashboard/components/DashboardCapitalRecovery'
import { display, peso, type Row, type Snapshot } from '../live/live-api'
import { commands, sections, type Module, type Section } from '../live/live-commands'
import { activeLoans, borrowerDirectory, borrowerForLoan, borrowerLoans, borrowerSummary, calendar, cents, dashboardData, decimal, inPeriod, ledgerCharts, ledgerPeriod, periodBounds, schedules, sum, type Period } from './live-model'
import LiveTable from './LiveTable'
import { column as c } from './live-model'
import { exportTable } from './live-export'

const DashboardCollectionsChart = lazy(() => import('../../dashboard/components/DashboardCollectionsChart'))
const ReportCharts = lazy(() => import('../../reports/components/ReportCharts'))

export type StartAction = (module:Module, operation:string, prefill?:Record<string,string>)=>void
interface Props { snapshot:Snapshot; start:StartAction }
const newest=(rows:Row[],key='created_at')=>[...rows].sort((a,b)=>String(b[key]??'').localeCompare(String(a[key]??''))||String(b.reference??'').localeCompare(String(a.reference??'')))
function Tabs({tabs,value,change}:{tabs:readonly {value:string;label:string}[];value:string;change:(value:string)=>void}) {
  return <div className="flex flex-wrap gap-2 border-b pb-3" role="group" aria-label="View filters">{tabs.map(t=><Button type="button" key={t.value} variant={value===t.value?'default':'ghost'} aria-pressed={value===t.value} onClick={()=>change(t.value)}>{t.label}</Button>)}</div>
}
function Metrics({items}:{items:{title:string;value:string;icon:LucideIcon;description?:string}[]}) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">{items.map(item=><StatCard key={item.title} {...item}/>)}</div>
}
function Actions({module,snapshot,start,primary}:{module:Module;snapshot:Snapshot;start:StartAction;primary?:string}) {
  const choices=commands(module,snapshot)
  return <div className="flex flex-wrap gap-2">{choices.filter(x=>x.name===primary).map(x=><Button key={x.name} onClick={()=>start(module,x.name)}><Plus className="size-4"/>{x.label}</Button>)}{choices.filter(x=>x.name!==primary).length>0&&<select aria-label={module+' actions'} className="h-10 max-w-full rounded-md border bg-card px-3 text-sm" value="" onChange={e=>{if(e.target.value)start(module,e.target.value)}}><option value="">More actions</option>{choices.filter(x=>x.name!==primary).map(x=><option key={x.name} value={x.name}>{x.label}</option>)}</select>}</div>
}
function SectionTable({snapshot,section,rows,actions}:{snapshot:Snapshot;section:Section;rows?:Row[];actions?:(row:Row)=>ReactNode}) {
  return <LiveTable snapshot={snapshot} title={section.title} columns={section.columns} rows={rows??snapshot[section.table]} actions={actions}/>
}
function History({snapshot,module,skip=[]}:{snapshot:Snapshot;module:Module;skip?:string[]}) {
  return <div className="space-y-4">{sections(module).filter(s=>!skip.includes(s.table)).map(s=><details key={s.table} className="rounded-lg border bg-card p-3"><summary className="cursor-pointer text-sm font-medium">{s.title} ({snapshot[s.table].length})</summary><div className="mt-3"><SectionTable snapshot={snapshot} section={s}/></div></details>)}</div>
}
function Details({title,row,onClose,children}:{title:string;row:Row;onClose:()=>void;children?:ReactNode}) {
  return <Dialog open onOpenChange={open=>{if(!open)onClose()}}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>Current database record</DialogDescription></DialogHeader>
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">{Object.entries(row).filter(([k])=>k!=='id'&&!k.endsWith('_id')&&!k.endsWith('_snapshot')).map(([k,v])=><div key={k}><dt className="text-xs text-muted-foreground">{k.replace(/_/g,' ')}</dt><dd className="break-words text-sm font-medium">{display(v)}</dd></div>)}</dl>{children}</DialogContent></Dialog>
}
const borrowerColumns=[c('full_name','Borrower'),c('reference','Borrower code'),c('contact_number','Contact number'),c('active_count','Active loans'),c('outstanding','Outstanding',true),c('status','Status')]
const loanColumns=sections('Loans')[0].columns
const paymentColumns=[sections('Payments')[0].columns[0],c('borrower_name','Borrower'),...sections('Payments')[0].columns.slice(1)]
const paymentRowsWithBorrower=(s:Snapshot,rows:Row[])=>rows.map(r=>({...r,borrower_name:borrowerForLoan(s,r.loan_id)?.full_name??'Unknown borrower'}))
const scheduleColumns=[c('borrower_name','Borrower'),c('loan_reference','Loan'),c('sequence_no','Installment'),c('due_date','Due date'),c('scheduled_amount','Scheduled',true),c('credited','Credited',true),c('waived','Waived',true),c('remaining_amount','Remaining',true),c('penalty_remaining','Penalty due',true),c('status','Status')]
function ProfileLink({row}:{row:Row}) {return <Link className="font-semibold text-primary hover:underline" to={'/borrowers/'+encodeURIComponent(String(row.reference))}>{display(row.full_name)}</Link>}
export function LiveBorrowers({snapshot:s,start}:Props) {
  const [filter,setFilter]=useState<BorrowerFilter>('all')
  const [sort,setSort]=useState('newest')
  const summary=borrowerSummary(s)
  const rows=borrowerDirectory(s).filter(b=>filter==='archived'?b.status==='archived':b.status==='active'&&(filter==='all'||(filter==='with-active-loans'?Number(b.active_count)>0:Number(b.active_count)===0)))
  rows.sort((a,b)=>sort==='name-asc'?String(a.full_name).localeCompare(String(b.full_name)):sort==='name-desc'?String(b.full_name).localeCompare(String(a.full_name)):sort==='oldest'?String(a.created_at).localeCompare(String(b.created_at)):sort==='balance-desc'?Number(cents(b.outstanding)-cents(a.outstanding)):String(b.created_at).localeCompare(String(a.created_at)))
  return <div className="space-y-6"><PageHeader title="Borrowers" description="Manage borrower information and loan accounts." actions={<Button onClick={()=>start('Borrowers','register_borrower')}><Plus className="size-4"/>Add Borrower</Button>}/>
    <BorrowersSummaryCards summary={summary}/>
    <LiveTable snapshot={s} title="Borrower Directory" description="Registered borrowers and their current loan accounts." rows={rows} columns={borrowerColumns} firstCell={row=><ProfileLink row={row}/>}
      extra={<><BorrowerFilterTabs filter={filter} summary={summary} onFilterChange={setFilter}/><div className="flex justify-end"><select aria-label="Sort borrowers" value={sort} onChange={e=>setSort(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm"><option value="newest">Newest registered</option><option value="oldest">Oldest registered</option><option value="name-asc">Name (A–Z)</option><option value="name-desc">Name (Z–A)</option><option value="balance-desc">Highest outstanding</option></select></div></>}
      actions={row=><div className="flex flex-wrap gap-1"><Button asChild variant="outline" size="sm"><Link to={'/borrowers/'+encodeURIComponent(String(row.reference))}>View</Link></Button>{row.status==='active'&&<Button variant="ghost" size="sm" onClick={()=>start('Borrowers','update_borrower',{borrower:String(row.id)})}>Edit</Button>}<Button variant="ghost" size="sm" onClick={()=>start('Borrowers','archive_borrower',{borrower:String(row.id)})}>{row.status==='archived'?'Restore':'Archive'}</Button></div>}/>
  </div>
}
export function LiveBorrowerProfile({snapshot:s,start}:Props) {
  const {borrowerCode}=useParams()
  const [tab,setTab]=useState('overview')
  const [statement,setStatement]=useState('all')
  const [error,setError]=useState('')
  const b=s.borrowers.find(r=>r.reference===borrowerCode)
  if(!b)return <div className="space-y-4"><PageHeader title="Borrower not found"/><Button asChild variant="outline"><Link to="/borrowers">Back to Borrowers</Link></Button></div>
  const loans=borrowerLoans(s,b)
  const released=loans.filter(l=>l.release_date!=null)
  const active=loans.filter(l=>l.status==='active')
  const paymentRows=newest(s.payments.filter(p=>loans.some(l=>l.id===p.loan_id)),'payment_date')
  const recorded=paymentRows.filter(p=>p.status==='recorded')
  const received=sum(recorded,'regular_amount')+sum(recorded,'advance_amount')+sum(recorded,'settlement_amount')
  const exportStatement=async(format:'excel'|'pdf')=>{
    setError('')
    const selected=paymentRows.filter(p=>statement==='all'||p.loan_id===statement)
    const accountRows=loans.filter(l=>statement==='all'||l.id===statement)
    const rows:Row[]=[...accountRows.map(l=>({type:'Loan account',reference:l.reference,date:l.release_date,status:l.display_status,principal:l.principal,agreed:l.agreed_payable,outstanding:l.loan_balance})),...selected.map(p=>({type:'Payment',reference:p.reference,date:p.payment_date,status:p.status,regular:p.regular_amount,advance:p.advance_amount,penalty:p.penalty_amount,settlement:p.settlement_amount,received:p.total_received}))]
    try{await exportTable('Borrower statement '+display(b.reference)+' '+display(b.full_name),[c('type','Record type'),c('reference','Reference'),c('date','Date'),c('status','Status'),c('principal','Principal',true),c('agreed','Agreed payable',true),c('outstanding','Outstanding',true),c('regular','Regular',true),c('advance','Advance',true),c('penalty','Penalty',true),c('settlement','Settlement',true),c('received','Cash received',true)],rows,s.today,format)}catch(e){setError(e instanceof Error?e.message:String(e))}
  }
  return <div className="space-y-6"><Button asChild variant="ghost"><Link to="/borrowers">← Back to Borrowers</Link></Button>
    <Card><CardHeader><PageHeader title={display(b.full_name)} description={display(b.reference)+' · '+display(b.status)}/></CardHeader><CardContent className="flex flex-wrap gap-2">
      {b.status==='active'&&<><Button onClick={()=>start('Borrowers','update_borrower',{borrower:String(b.id)})}>Edit Profile</Button><Button asChild variant="outline"><Link to={'/loans?action=create&borrower='+encodeURIComponent(String(b.reference))}>Create Loan</Link></Button></>}
      {!!active.length&&<Button asChild variant="outline"><Link to={'/payments?action=record&loan='+encodeURIComponent(String(active[0].reference))}>Record Payment</Link></Button>}
      <Button variant="outline" onClick={()=>start('Borrowers','archive_borrower',{borrower:String(b.id)})}>{b.status==='archived'?'Restore':'Archive'}</Button>
    </CardContent></Card>
    <Metrics items={[{title:'Total Loan Accounts',value:String(released.length),icon:FileText},{title:'Active Loan Accounts',value:String(active.length),icon:Activity},{title:'Principal Released',value:peso(decimal(sum(released,'principal'))),icon:Wallet},{title:'Agreed Payable',value:peso(decimal(sum(released,'agreed_payable'))),icon:Landmark},{title:'Recorded Loan Payments',value:peso(decimal(received)),icon:Wallet,description:'Regular, advance and settlement cash; excludes penalties'},{title:'Outstanding Receivables',value:peso(decimal(sum(active,'loan_balance'))),icon:Landmark}]}/>
    <Tabs tabs={[{value:'overview',label:'Overview'},{value:'loans',label:'Loan History'},{value:'payments',label:'Payment History'},{value:'statement',label:'Statement & Export'}]} value={tab} change={setTab}/>
    {tab==='overview'&&<Card><CardHeader><CardTitle>Personal Information</CardTitle></CardHeader><CardContent><dl className="grid gap-4 sm:grid-cols-2">{['contact_number','address','remarks','created_at','archived_at','archive_reason'].map(k=><div key={k}><dt className="text-sm text-muted-foreground">{k.replace(/_/g,' ')}</dt><dd className="break-words font-medium">{display(b[k])}</dd></div>)}</dl><p className="mt-5 text-sm text-muted-foreground">Document uploads are not available in local database mode.</p></CardContent></Card>}
    {tab==='loans'&&<LiveTable title="Loan History" columns={loanColumns} rows={loans} snapshot={s}/>}
    {tab==='payments'&&<LiveTable title="Payment History" columns={paymentColumns} rows={paymentRowsWithBorrower(s,paymentRows)} snapshot={s}/>}
    {tab==='statement'&&<Card><CardHeader><CardTitle>Borrower Statement</CardTitle><CardDescription>Current loan balances and recorded payment history, including adjustment status. Local test only.</CardDescription></CardHeader><CardContent className="space-y-4"><select aria-label="Statement loan" className="h-10 rounded-md border bg-background px-3" value={statement} onChange={e=>setStatement(e.target.value)}><option value="all">All loan accounts</option>{loans.map(l=><option key={String(l.id)} value={String(l.id)}>{display(l.reference)}</option>)}</select><div className="flex gap-2"><Button onClick={()=>void exportStatement('excel')}>Export Excel</Button><Button variant="outline" onClick={()=>void exportStatement('pdf')}>Export PDF</Button></div>{error&&<p role="alert" className="text-destructive">{error}</p>}</CardContent></Card>}
  </div>
}

export function LiveLoans({snapshot:s,start}:Props) {
  const [params,setParams]=useSearchParams()
  const filter=params.get('status')??'all'
  const [detail,setDetail]=useState<Row|null>(null)
  const [document,setDocument]=useState<Row|null>(null)
  const active=activeLoans(s)
  const rows=newest(s.lp_loan_balances,'reference').filter(l=>filter==='all'||(filter==='active'?l.status==='active':l.display_status===filter))
  const current=detail?s.lp_loan_balances.find(l=>l.id===detail.id):null
  return <div className="space-y-6"><PageHeader title="Loans" description="Manage loan accounts, releases, installments and settlements." actions={<Actions module="Loans" snapshot={s} start={start} primary="create_loan"/>}/>
    <Metrics items={[{title:'Total Loan Accounts',value:String(s.loans.length),icon:FileText},{title:'Active Loans',value:String(active.length),icon:Activity},{title:'Outstanding Receivables',value:peso(decimal(sum(active,'loan_balance'))),icon:Wallet},{title:'Pending Releases',value:String(s.loans.filter(l=>l.status==='pending').length),icon:CalendarDays}]}/>
    <LiveTable title="Loan Directory" snapshot={s} rows={rows} columns={loanColumns} extra={<Tabs tabs={['all','pending','active','overdue','completed','settled_early','cancelled'].map(v=>({value:v,label:v==='all'?'All Loans':v.replace(/_/g,' ').replace(/^./,x=>x.toUpperCase())}))} value={filter} change={v=>{const next=new URLSearchParams(params);next.set('status',v);setParams(next,{replace:true})}}/>}
      actions={r=><div className="flex gap-1"><Button size="sm" variant="outline" onClick={()=>setDetail(r)}>Details</Button>{r.status==='pending'&&<Button size="sm" onClick={()=>start('Loans','release_loan',{loan:String(r.id)})}>Release</Button>}{r.status==='active'&&<Button asChild size="sm"><Link to={'/payments?action=record&loan='+encodeURIComponent(String(r.reference))}>Pay</Link></Button>}</div>}/>
    <SectionTable snapshot={s} section={sections('Loans').find(x=>x.table==='early_settlements')!} rows={newest(s.early_settlements,'settlement_date')} actions={r=><div className="flex gap-1">{r.status==='pending'&&<Button size="sm" onClick={()=>start('Loans','complete_settlement',{settlement:String(r.id)})}>Complete</Button>}{Boolean(r.acknowledgment_snapshot)&&<Button size="sm" variant="outline" onClick={()=>setDocument(r)}>Acknowledgment</Button>}</div>}/>
    <History snapshot={s} module="Loans" skip={['lp_loan_balances','early_settlements']}/>
    {current&&<Details title={'Loan details · '+display(current.reference)} row={current} onClose={()=>setDetail(null)}><div className="flex flex-wrap gap-2">{current.status==='pending'&&<><Button onClick={()=>{setDetail(null);start('Loans','release_loan',{loan:String(current.id)})}}>Release Loan</Button><Button variant="outline" onClick={()=>{setDetail(null);start('Loans','cancel_loan',{loan:String(current.id)})}}>Cancel draft</Button></>}{current.status==='active'&&<Button onClick={()=>{setDetail(null);start('Loans','plan_settlement',{loan:String(current.id)})}}>Prepare Early Settlement</Button>}</div><SectionTable snapshot={s} section={sections('Loans')[1]} rows={s.installments.filter(i=>i.loan_id===current.id)}/></Details>}
    {document&&<ReceiptDialog row={document} today={s.today} close={()=>setDocument(null)}/>}
  </div>
}
function ReceiptDialog({row,today,close}:{row:Row;today:string;close:()=>void}) {
  const [error,setError]=useState('')
  const data=(row.issuance_snapshot??row.acknowledgment_snapshot) as Row
  const allowed=Object.entries(data??{}).filter(([k])=>!k.endsWith('_id')&&!['reason','actor','internal','request'].includes(k))
  const rows=allowed.map(([key,value])=>({label:key.replace(/_/g,' '),value:display(value)}))
  const exportPdf=async()=>{try{await exportTable('Receipt '+display(row.reference)+' '+display(row.status),[c('label','Description'),c('value','Value')],rows,today,'pdf')}catch(e){setError(e instanceof Error?e.message:String(e))}}
  return <Dialog open onOpenChange={v=>{if(!v)close()}}><DialogContent className="max-h-[90dvh] overflow-auto sm:max-w-xl"><DialogHeader><DialogTitle>{row.issuance_snapshot?'Payment Receipt':'Settlement Acknowledgment'} · {display(row.reference)}</DialogTitle><DialogDescription>Original issuance snapshot · Current status: {display(row.status)} · Local test only, not an official receipt.</DialogDescription></DialogHeader><dl className="grid grid-cols-2 gap-3">{rows.map(r=><div key={r.label}><dt className="text-xs text-muted-foreground">{r.label}</dt><dd className="break-words font-medium">{r.value}</dd></div>)}</dl>{error&&<p role="alert">{error}</p>}<Button onClick={()=>void exportPdf()}>Save PDF</Button></DialogContent></Dialog>
}
export function LivePayments({snapshot:s,start}:Props) {
  const [filter,setFilter]=useState('all')
  const [receipt,setReceipt]=useState<Row|null>(null)
  const [detail,setDetail]=useState<Row|null>(null)
  const ledger=ledgerPeriod(s,['',''])
  const rows=newest(s.payments,'payment_date').filter(p=>filter==='all'||(filter==='recorded'?p.status==='recorded':filter==='adjusted'?p.status!=='recorded':p.status==='recorded'&&cents(p[filter+'_amount'])>0n))
  const summary=s.lp_financial_summary[0]
  return <div className="space-y-6"><PageHeader title="Payments" description="Record regular payments, advances and penalties with database allocation review." actions={<Actions module="Payments" snapshot={s} start={start} primary="record_payment"/>}/>
    <Metrics items={[{title:'Net Cash Collections',value:peso(decimal(ledger.collections)),icon:Wallet,description:'Signed payment ledger, including refunds and corrections'},{title:'Unrecognized Advances',value:peso(summary.unrecognized_advance),icon:ArrowLeftRight},{title:'Penalties Received',value:peso(summary.penalties),icon:AlertTriangle},{title:'Recorded Payments',value:String(s.payments.filter(p=>p.status==='recorded').length),icon:FileText}]}/>
    <LiveTable title="Payment Transactions" snapshot={s} rows={paymentRowsWithBorrower(s,rows)} columns={paymentColumns} extra={<Tabs value={filter} change={setFilter} tabs={[{value:'all',label:'All'},{value:'recorded',label:'Recorded'},{value:'regular',label:'Regular'},{value:'advance',label:'Advance'},{value:'penalty',label:'Penalty'},{value:'settlement',label:'Settlements'},{value:'adjusted',label:'Voided / Superseded'}]}/>} actions={r=><div className="flex flex-wrap gap-1"><Button size="sm" variant="outline" onClick={()=>setDetail(r)}>Details</Button>{s.payment_receipts.some(x=>x.payment_id===r.id)&&<Button size="sm" variant="outline" onClick={()=>setReceipt(s.payment_receipts.find(x=>x.payment_id===r.id)??null)}>Receipt</Button>}{r.status==='recorded'&&cents(r.settlement_amount)===0n&&<Button size="sm" variant="ghost" onClick={()=>start('Payments','adjust_payment',{payment:String(r.id)})}>Adjust</Button>}</div>}/>
    <History snapshot={s} module="Payments" skip={['payments']}/>
    {detail&&<Details title={'Payment · '+display(detail.reference)} row={detail} onClose={()=>setDetail(null)}><SectionTable snapshot={s} section={sections('Payments')[2]} rows={s.payment_allocations.filter(r=>r.payment_id===detail.id)}/><SectionTable snapshot={s} section={sections('Payments')[3]} rows={s.advance_allocations.filter(r=>r.payment_id===detail.id)}/></Details>}
    {receipt&&<ReceiptDialog row={receipt} today={s.today} close={()=>setReceipt(null)}/>}
  </div>
}
export function LiveCollections({snapshot:s,start}:Props) {
  const [params,setParams]=useSearchParams()
  const tab=params.get('tab')??'today'
  const [picked,setPicked]=useState('')
  const [detail,setDetail]=useState<Row|null>(null)
  const all=schedules(s)
  const open=all.filter(r=>r.loan_status==='active'&&cents(r.remaining_amount)>0n)
  const today=open.filter(r=>r.due_date===s.today)
  const upcoming=open.filter(r=>String(r.due_date)>s.today)
  const delayed=open.filter(r=>String(r.due_date)<s.today)
  const setTab=(value:string)=>{const next=new URLSearchParams(params);next.set('tab',value);setParams(next,{replace:true});setPicked('')}
  const rows=(tab==='all'?all:tab==='upcoming'?upcoming:tab==='delayed'?delayed:all.filter(r=>r.due_date===s.today&&r.loan_status==='active')).filter(r=>!picked||r.due_date===picked)
  return <div className="space-y-6"><PageHeader title="Collections" description="Track due, upcoming and delayed installments." actions={<Actions module="Collections" snapshot={s} start={start} primary="create_reminder"/>}/>
    <Metrics items={[{title:'Due Today',value:peso(decimal(sum(today,'remaining_amount'))),icon:CalendarDays},{title:'Upcoming Collections',value:peso(decimal(sum(upcoming,'remaining_amount'))),icon:CalendarDays},{title:'Overdue Collections',value:peso(decimal(sum(delayed,'remaining_amount'))),icon:AlertTriangle},{title:'Net Cash Collections Today',value:peso(decimal(ledgerPeriod(s,[s.today,s.today]).collections)),icon:Wallet}]}/>
    <CollectionWeekCalendar days={calendar(s)} selectedDate={picked} onDateSelect={date=>{setTab('all');setPicked(date)}}/>
    <LiveTable snapshot={s} title="Installment Collection Schedule" rows={rows} columns={scheduleColumns} extra={<><Tabs tabs={[{value:'today',label:"Today's Collections"},{value:'upcoming',label:'Upcoming'},{value:'delayed',label:'Delayed Payments'},{value:'all',label:'All Schedules'}]} value={tab} change={setTab}/>{picked&&<Button variant="outline" size="sm" onClick={()=>setPicked('')}>Clear date: {picked}</Button>}</>} actions={r=><div className="flex gap-1"><Button size="sm" variant="outline" onClick={()=>setDetail(r)}>Details</Button>{r.loan_status==='active'&&(cents(r.remaining_amount)>0n||cents(r.penalty_remaining)>0n)&&<Button asChild size="sm"><Link to={'/payments?action=record&loan='+encodeURIComponent(String(r.loan_reference))+'&installment='+encodeURIComponent(String(r.id))}>Pay</Link></Button>}</div>}/>
    <SectionTable snapshot={s} section={sections('Collections')[1]} actions={r=>!['completed','cancelled'].includes(String(r.status))&&<Button size="sm" variant="outline" onClick={()=>start('Collections','update_reminder',{reminder:String(r.id)})}>Update</Button>}/>
    {detail&&<Details title={'Installment · '+display(detail.loan_reference)} row={detail} onClose={()=>setDetail(null)}>{detail.loan_status==='active'&&cents(detail.remaining_amount)>0n&&String(detail.due_date)<s.today&&<Button onClick={()=>{setDetail(null);start('Collections','assess_penalty',{installment:String(detail.id)})}}>Assess Penalty</Button>}</Details>}
  </div>
}

export function LiveFinance({snapshot:s,start}:Props) {
  const [params,setParams]=useSearchParams()
  const tab=params.get('tab')??'overview'
  const f=s.lp_financial_summary[0]
  const ledger=ledgerPeriod(s,['',''])
  return <div className="space-y-6"><PageHeader title="Capital & Cash Flow" description="Monitor available funds, investment, profit and cash reconciliation." actions={<Actions module={tab==='reconciliation'?'Reconciliation':'Capital & Cash Flow'} snapshot={s} start={start} primary={tab==='reconciliation'?'cash_count':'record_finance'}/>}/>
    <Tabs tabs={[{value:'overview',label:'Overview'},{value:'transactions',label:'Transactions'},{value:'capital-recovery',label:'Capital Recovery'},{value:'reconciliation',label:'Reconciliation'}]} value={tab} change={v=>{const next=new URLSearchParams(params);next.set('tab',v);setParams(next,{replace:true})}}/>
    {(tab==='overview'||tab==='capital-recovery')&&<><Metrics items={[{title:'Expected Cash',value:peso(f.expected_cash),icon:Wallet},{title:'Lifetime Invested',value:peso(f.lifetime_invested),icon:Landmark},{title:'Outstanding Principal',value:peso(f.outstanding_principal),icon:FileText},{title:'Actual Profit',value:peso(f.actual_profit),icon:TrendingUp}]}/><DashboardCapitalRecovery capitalRecovery={dashboardData(s).capitalRecovery}/><ReportCharts charts={ledgerCharts(s,['','']).slice(0,1)}/><Metrics items={[{title:'Total Cash In',value:peso(decimal(ledger.cashIn)),icon:Wallet},{title:'Total Cash Out',value:peso(decimal(ledger.cashOut)),icon:ArrowLeftRight},{title:'Unrecognized Advance',value:peso(f.unrecognized_advance),icon:Activity},{title:'Undistributed Profit',value:peso(f.undistributed_profit),icon:TrendingUp}]}/></>}
    {(tab==='overview'||tab==='transactions')&&<><SectionTable snapshot={s} section={sections('Capital & Cash Flow')[0]} rows={newest(s.financial_transactions,'effective_date')}/><History snapshot={s} module="Capital & Cash Flow" skip={['financial_transactions']}/></>}
    {tab==='reconciliation'&&<><Metrics items={[{title:'Expected Cash',value:peso(f.expected_cash),icon:Wallet},{title:'Unresolved Counts',value:String(s.lp_reconciliation_status.filter(r=>['partial','unresolved'].includes(String(r.resolution_status))).length),icon:AlertTriangle},{title:'Consistency Difference',value:peso(f.consistency_difference),icon:Activity}]}/><SectionTable snapshot={s} section={sections('Reconciliation')[0]} actions={r=>['partial','unresolved'].includes(String(r.resolution_status))&&<Button size="sm" onClick={()=>start('Reconciliation','resolve_count',{count:String(r.id)})}>Resolve</Button>}/><History snapshot={s} module="Reconciliation" skip={['lp_reconciliation_status']}/></>}
  </div>
}

export function LiveReports({snapshot:s}:Props) {
  const [params,setParams]=useSearchParams()
  const tab=params.get('tab')??'overview'
  const [period,setPeriod]=useState<Period>('This Month')
  const [from,setFrom]=useState(s.today)
  const [to,setTo]=useState(s.today)
  const bounds=periodBounds(s.today,period,from,to)
  const invalid=period==='Custom'&&(!from||!to||from>to)
  const ledger=ledgerPeriod(s,bounds)
  const f=s.lp_financial_summary[0]
  const selectedPayments=s.payments.filter(r=>inPeriod(r.payment_date,bounds))
  const selectedLoans=s.lp_loan_balances.filter(r=>inPeriod(r.release_date,bounds))
  const reportRows=['interestRecognized','penaltyReceived','expense','salary','missingLoss','missingRecovered','principalWaived','interestWaived','profitWithdrawn'].map(key=>({component:key,amount:decimal(ledger.component(key))}))
  return <div className="space-y-6"><PageHeader title="Reports & Analytics" description="Analyze collections, portfolio balances and financial performance."/>
    <Tabs tabs={[{value:'overview',label:'Overview'},{value:'loans',label:'Loans'},{value:'collections',label:'Collections'},{value:'interest-profit',label:'Interest & Profit'},{value:'borrowers',label:'Borrowers'}]} value={tab} change={v=>{const next=new URLSearchParams(params);next.set('tab',v);setParams(next,{replace:true})}}/>
    <Card><CardContent className="flex flex-wrap items-end gap-3 pt-5"><label className="space-y-1 text-sm">Report period<select className="block h-10 rounded-md border bg-background px-3" value={period} onChange={e=>setPeriod(e.target.value as Period)}>{['Today','This Week','This Month','Last Month','This Year','All Time','Custom'].map(p=><option key={p}>{p}</option>)}</select></label>{period==='Custom'&&<><label className="space-y-1 text-sm">From<Input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="space-y-1 text-sm">To<Input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></>}<span className="text-sm text-muted-foreground">{bounds[0]||'All dates'}{bounds[1]?' to '+bounds[1]:''} · Ledger through {s.today}</span></CardContent></Card>
    {invalid?<p role="alert" className="text-destructive">Choose a valid date range.</p>:<>
      <Metrics items={[{title:'Net Collections · Period',value:peso(decimal(ledger.collections)),icon:Wallet},{title:'Actual Profit · Period',value:peso(decimal(ledger.actualProfit)),icon:TrendingUp},{title:'Projected Profit · All Time',value:peso(f.projected_profit),icon:TrendingUp,description:'Current snapshot, not a period forecast'},{title:'Expected Cash · Current',value:peso(f.expected_cash),icon:Landmark}]}/>
      {(tab==='overview'||tab==='collections')&&<><DashboardCollectionsChart data={dashboardData(s).collectionChart}/><p className="text-xs text-muted-foreground">Chart period is independent of report range; current net scheduled and credited amounts by installment due date.</p><LiveTable snapshot={s} title={'Payment history · '+period} rows={paymentRowsWithBorrower(s,selectedPayments)} columns={paymentColumns}/></>}
      {(tab==='overview'||tab==='interest-profit')&&<ReportCharts charts={ledgerCharts(s,bounds)}/>}
      {(tab==='overview'||tab==='interest-profit')&&<LiveTable snapshot={s} title={'Profit components · '+period} rows={reportRows} columns={[c('component','Ledger component'),c('amount','Signed amount',true)]}/>}
      {tab==='loans'&&<><LiveTable snapshot={s} title={'Loan releases · '+period+' (current balances)'} rows={selectedLoans} columns={loanColumns}/><SectionTable snapshot={s} section={sections('Loans')[2]} rows={s.early_settlements.filter(r=>inPeriod(r.settlement_date,bounds))}/></>}
      {tab==='borrowers'&&<LiveTable snapshot={s} title="Borrower Directory · Current balances" rows={borrowerDirectory(s)} columns={borrowerColumns} firstCell={r=><ProfileLink row={r}/>}/>}
      {(tab==='overview')&&<><LiveTable snapshot={s} title={'Cash Movement · '+period} rows={ledger.transactions} columns={sections('Capital & Cash Flow')[0].columns}/><SectionTable snapshot={s} section={sections('Reports')[0]}/></>}
    </>}
  </div>
}

export function LiveSettings({snapshot:s,start}:Props) {
  const [params,setParams]=useSearchParams()
  const tab=params.get('tab')??'general'
  const tabs=[{value:'general',label:'General'},{value:'loans',label:'Loan Defaults'},{value:'payment-methods',label:'Payment Methods'},{value:'notifications',label:'Notifications'},{value:'data-backup',label:'Data & Backup'},{value:'activity',label:'Activity History'}]
  return <div className="space-y-6"><PageHeader title="Settings" description="Manage your business preferences and review administrative activity." actions={<Actions module="Settings" snapshot={s} start={start}/>}/>
    <Tabs tabs={tabs} value={tab} change={v=>{const next=new URLSearchParams(params);next.set('tab',v);setParams(next,{replace:true})}}/>
    {(tab==='general'||tab==='loans')&&<><SectionTable snapshot={s} section={sections('Settings')[0]} rows={s.settings.filter(r=>tab==='loans'?r.key==='default_monthly_rate':r.key!=='default_monthly_rate')}/><Card><CardHeader><CardTitle>Business Rules</CardTitle></CardHeader><CardContent className="space-y-2 text-sm"><p>PHP · Philippine business date · Weekly installments</p><p>Oldest eligible installment first; interest before principal; penalties separate; future advances reserved and recognized on eligible dates.</p><p>All financial changes require server review and confirmation.</p><Button onClick={()=>start('Settings','change_setting')}>Edit settings</Button></CardContent></Card></>}
    {tab==='payment-methods'&&<><SectionTable snapshot={s} section={sections('Settings')[1]} actions={r=> <Button variant="outline" size="sm" onClick={()=>start('Settings','payment_method',{method:String(r.id)})}>Manage</Button>}/><SectionTable snapshot={s} section={sections('Settings')[2]}/></>}
    {tab==='notifications'&&<><Card><CardHeader><CardTitle>Notification Preferences</CardTitle><CardDescription>Preferences are stored in the database. Automated notification delivery is not enabled.</CardDescription></CardHeader><CardContent><dl className="grid gap-4 sm:grid-cols-2">{Object.entries(s.notification_preferences[0]??{}).filter(([k])=>!['id','updated_at'].includes(k)).map(([k,v])=><div key={k}><dt className="text-sm text-muted-foreground">{k.replace(/_/g,' ')}</dt><dd className="font-medium">{display(v)}</dd></div>)}</dl><Button className="mt-4" onClick={()=>start('Settings','notification_preferences')}>Edit preferences</Button></CardContent></Card></>}
    {tab==='data-backup'&&<Card><CardHeader><CardTitle>Data & Backup</CardTitle></CardHeader><CardContent className="space-y-3 text-sm"><p>Local database only. Use the individual report exports for read-only data copies.</p><p>Excel import, document upload, database backup/restore and automatic delivery are intentionally unavailable until their secure server workflows are implemented. No demo records are imported.</p><Button asChild variant="outline"><Link to="/reports">View reports</Link></Button></CardContent></Card>}
    {tab==='activity'&&<SectionTable snapshot={s} section={sections('Settings')[3]} rows={newest(s.activity_logs)}/>}
    <p className="flex gap-2 text-xs text-muted-foreground"><Users className="size-4"/>Owner-only local testing workspace.</p>
  </div>
}
