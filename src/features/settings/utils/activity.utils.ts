import type { ActivityRecord, AdminState, Category, DemoSessionState, NotificationSettings } from '../types/settings.types'
import { addLoanDays } from '../../loans/utils/loan-calculations.utils'
import { summarizeFinance } from '../../capital-cash-flow/utils/finance-ledger.utils'
import { unresolvedAmount } from '../../capital-cash-flow/utils/reconciliation.utils'
import { manilaDate } from './settings.utils'
export const categories:Category[]=['Settings','Borrowers','Loans','Payments','Finance','Reconciliation','Reminders','Data & Backup']
export function sessionActivity(s:DemoSessionState,admin:AdminState):ActivityRecord[] {
  const out=[...admin.history]
  function push(category:Category,id:string,action:string,reference:string,recordedAt:string,detail:string) {if(recordedAt && manilaDate(recordedAt))out.push({category,id:category+':'+id,action,reference,recordedAt,detail})}
  for(const b of s.borrowers) {
    push('Borrowers',b.id,'Registered',b.borrowerCode,b.createdAt,b.fullName)
    for(const e of b.managementHistory??[])push('Borrowers',e.id,e.action,b.borrowerCode,e.occurredAt,JSON.stringify({reason:e.reason,before:e.previousValues,after:e.updatedValues},null,2))
  }
  for(const a of s.accounts)for(const e of a.activities)push('Loans',e.id,e.kind,a.loanCode,e.recordedAt,e.reason)
  for(const p of s.transactions)push('Payments',p.id,p.status,p.paymentCode,p.recordedAt,p.loanCode+' | PHP '+p.cashReceived.toFixed(2)+' | '+p.paymentDate)
  for(const r of s.finance.ledger)push('Finance',r.id,r.kind,r.reference,r.recordedAt,r.description+' | '+r.reason+' | Cash delta PHP '+(r.cashDelta/100).toFixed(2))
  for(const r of s.finance.counts)push('Reconciliation',r.id,'Cash counted',r.reference,r.recordedAt,r.reason+' | Difference PHP '+(r.difference/100).toFixed(2))
  for(const r of s.finance.resolutions)push('Reconciliation',r.id,r.kind,s.finance.counts.find(c=>c.id===r.countId)?.reference??r.countId,r.recordedAt,r.reason)
  for(const r of s.finance.countAdjustments)push('Reconciliation',r.id,r.kind,s.finance.counts.find(c=>c.id===r.countId)?.reference??r.countId,r.recordedAt,r.reason)
  for(const r of s.reminders) {
    push('Reminders',r.id,'Reminder created',r.reminderCode,r.createdAt,r.loanCode+' | '+r.method)
    if(r.updatedAt!==r.createdAt)push('Reminders',r.id+':updated','Last recorded update',r.reminderCode,r.updatedAt,r.status)
  }
  return out.sort((a,b)=>b.recordedAt.localeCompare(a.recordedAt)||a.id.localeCompare(b.id))
}
export function filterActivity(rows:ActivityRecord[],category:string,from:string,to:string,search:string) {
  const q=search.trim().toLowerCase()
  return rows.filter(r=>{const day=manilaDate(r.recordedAt);return (category==='all'||r.category===category)&&(!from||day>=from)&&(!to||day<=to)&&(!q||[r.action,r.reference,r.detail,r.category].join(' ').toLowerCase().includes(q))})
}
export interface AdminAlert {id:string;title:string;description:string;href:string}
export function buildAlerts(s:DemoSessionState,p:NotificationSettings,today:string):AdminAlert[] {
  if(!p.enabled)return []
  const out:AdminAlert[]=[]
  const eligible=s.schedules.filter(r=>r.remainingAmount>0&&!['Paid','Cancelled','Settled Early'].includes(r.status))
  function add(enabled:boolean,id:string,title:string,n:number,href:string){if(enabled&&n>0)out.push({id,title,description:n+' record'+(n===1?'':'s')+' to review.',href})}
  add(p.dueToday,'due','Due today',eligible.filter(r=>r.dueDate===today).length,'/collections')
  add(p.overdue,'overdue','Overdue installments',eligible.filter(r=>r.dueDate<today).length,'/collections')
  add(p.upcoming,'upcoming','Upcoming installments',eligible.filter(r=>r.dueDate>today&&r.dueDate<=addLoanDays(today,p.leadDays)).length,'/collections')
  add(p.reminders,'reminders','Manual reminders due',s.reminders.filter(r=>!['Completed','Cancelled','Sent'].includes(r.status)&&r.reminderDate<=today).length,'/collections')
  if(p.financial&&summarizeFinance(s.finance.ledger,0,today).expectedCash<0)out.push({id:'cash',title:'Funding warning',description:'Known session expected cash is negative.',href:'/capital-cash-flow'})
  add(p.reconciliation,'reconciliation','Unresolved cash counts',s.finance.counts.filter(r=>unresolvedAmount(s.finance,r)>0).length,'/capital-cash-flow')
  return out
}
