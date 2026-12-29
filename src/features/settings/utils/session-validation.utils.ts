import type { AdminState, DemoSessionState } from '../types/settings.types'
import { object, requireSetting as check, validatePreferences } from './settings.utils'
import { componentCash } from '../../capital-cash-flow/utils/finance-ledger.utils'
import { componentKeys } from '../../capital-cash-flow/types/finance.types'
import type { LedgerComponent } from '../../capital-cash-flow/types/finance.types'
import { isLoanDate } from '../../loans/utils/loan-calculations.utils'
type Row=Record<string,unknown>
function record(value:unknown,label:string):Row { check(object(value), 'Invalid '+label); return value }
function list(value:unknown,label:string):Row[] {
  check(Array.isArray(value) && value.length<=100000,'Invalid '+label)
  return (value as unknown[]).map(r=>record(r,label))
}
function strings(r:Row,keys:string[]) { for(const k of keys) check(typeof r[k]==='string','Invalid field: '+k) }
function nullableStrings(r:Row,keys:string[]) { for(const k of keys) check(r[k]===null || typeof r[k]==='string','Invalid field: '+k) }
function numbers(r:Row,keys:string[], signed=false, integer=false) {
  for(const k of keys) {const n=r[k];check(typeof n==='number' && Number.isFinite(n) && (signed||n>=0) && (!integer||Number.isSafeInteger(n)), 'Invalid amount: '+k)}
}
function choice(r:Row,k:string,values:string[]) { check(typeof r[k]==='string' && values.includes(r[k]),'Invalid '+k) }
function unique(rows:Row[],k:string) {
  const seen=new Set<string>()
  for(const r of rows) {const v=r[k];check(typeof v==='string' && !!v && !seen.has(v),'Duplicate or missing '+k);seen.add(v)}
}
function date(r:Row,k:string) { check(typeof r[k]==='string' && isLoanDate(r[k]),'Invalid date: '+k) }
function timestamp(r:Row,k:string) {check(typeof r[k]==='string' && Number.isFinite(Date.parse(r[k])),'Invalid timestamp: '+k)}
function file(value:unknown) {check(value===null || value instanceof File,'Invalid attachment.')}
const loanMoney=['principal','agreedInterest','agreedPayable']
const summaryMoney=['totalLoanAccounts','activeLoanAccounts','totalPrincipalReleased','totalAgreedPayable','totalLoanPayments','outstandingReceivables']
export function validateDemoSession(value:unknown): asserts value is DemoSessionState {
  const s=record(value,'session')
  const borrowers=list(s.borrowers,'borrowers');unique(borrowers,'id');unique(borrowers,'borrowerCode')
  for(const b of borrowers) {
    strings(b,['id','borrowerCode','fullName','createdAt','updatedAt'])
    nullableStrings(b,['contactNumber','address','remarks','archivedAt','archiveReason'])
    choice(b,'status',['Active','Archived'])
    numbers(record(b.financialSummary,'financial summary'),summaryMoney)
    for(const doc of list(b.documents,'documents')) {
      strings(doc,['id','borrowerId','documentType','fileName','mimeType','uploadedAt'])
      numbers(doc,['fileSize']);check(typeof doc.isActive==='boolean','Invalid document status.')
    }
    if(b.demoDocuments!==undefined) for(const doc of list(b.demoDocuments,'temporary documents')) {strings(doc,['id','identificationType']);check(doc.file instanceof File,'Missing temporary attachment.')}
    if(b.managementHistory!==undefined) for(const event of list(b.managementHistory,'borrower activities')) {strings(event,['id','action','occurredAt']);record(event.previousValues,'previous values');record(event.updatedValues,'updated values')}
  }
  const accounts=list(s.accounts,'loans');unique(accounts,'id');unique(accounts,'loanCode')
  for(const a of accounts) {
    strings(a,['id','loanCode','borrowerCode','remarks'])
    nullableStrings(a,['createdAt','releasedOn','closedAt'])
    choice(a,'source',['legacy-demo','new-demo'])
    choice(a,'status',['Pending Release','Active','Completed','Settled Early','Cancelled'])
    const plan=record(a.plan??a.legacy,'loan terms')
    numbers(plan,[...loanMoney,'totalInstallments'])
    strings(plan,['termLabel','releaseDate','firstDueDate','maturityDate'])
    if(a.plan!==null) {
      const terms=record(a.terms,'draft terms');strings(terms,['principal','termMode','months','weeks','monthlyRate','customInterest','releaseDate','firstDueDate'])
      for(const inst of list(plan.installments,'planned installments')) {
        date(inst,'dueDate');numbers(inst,['installmentNumber','scheduledAmount','principalAmount','interestAmount'])
      }
    }
    if(a.legacy!==null) numbers(record(a.legacy,'legacy loan'),['paidInstallments','totalLoanPayments','outstandingReceivables'])
    for(const event of list(a.activities,'loan activities')) strings(event,['id','kind','recordedAt','reason'])
    check(borrowers.some(b=>b.borrowerCode===a.borrowerCode),'Loan borrower is missing.')
  }
  const balances=record(s.loanBalances,'loan balances')
  numbers(balances,Object.keys(balances))
  const schedules=list(s.schedules,'schedules');unique(schedules,'id')
  for(const r of schedules) {
    strings(r,['installmentCode','borrowerCode','borrowerName','loanCode','status']);date(r,'dueDate')
    numbers(r,['installmentNumber','scheduledAmount','creditedAmount','remainingAmount','advanceApplied'])
  }
  const payments=list(s.transactions,'payments');unique(payments,'id');unique(payments,'paymentCode')
  for(const r of payments) {
    strings(r,['paymentCode','borrowerCode','borrowerName','loanCode','paymentType','status','recordedAt'])
    nullableStrings(r,['paymentMethod','remarks']);date(r,'paymentDate')
    numbers(r,['cashReceived','regularAmount','advanceAmount','settlementAmount','penaltyAmount'])
    for(const a of list(r.allocations,'payment allocations')) {strings(a,['id','installmentCode']);numbers(a,['amount'])}
  }
  for(const r of list(s.advanceCredits,'advance credits')) {strings(r,['borrowerCode','loanCode','updatedAt']);numbers(r,['balance'])}
  // Legacy recognition shapes are retained without inventing missing financial links.
  list(s.advanceApplications,'advance applications')
  const reminders=list(s.reminders,'reminders');unique(reminders,'id')
  for(const r of reminders) {
    strings(r,['reminderCode','borrowerCode','borrowerName','loanCode','installmentCode','reminderDate','method','priority','status','message','createdAt','updatedAt'])
    check(Array.isArray(r.followUpNotes) && r.followUpNotes.every(n=>typeof n==='string'),'Invalid reminder notes.')
  }
  const f=record(s.finance,'finance')
  const ledger=list(f.ledger,'ledger');unique(ledger,'id');unique(ledger,'reference')
  for(const r of ledger) {
    strings(r,['kind','source','description','reason']);date(r,'effectiveDate');timestamp(r,'recordedAt')
    nullableStrings(r,['sourceId','sourceReference','reversesId','replacesId','category','recipient','salaryPeriod'])
    check(typeof r.fundingOverride==='boolean','Invalid funding override.')
    file(r.attachment);numbers(r,['cashDelta'],true,true)
    const components=list(r.components,'components')
    check(components.length>0,'Missing ledger components.')
    const kinds=new Set<unknown>()
    for(const c of components) {
      check(componentKeys.some(k=>k===c.kind) && !kinds.has(c.kind),'Invalid ledger component.')
      kinds.add(c.kind);numbers(c,['amount'],r.reversesId!==null,true)
    }
    check(componentCash(components as unknown as LedgerComponent[])===r.cashDelta,'Ledger cash/component mismatch.')
    if(r.reversesId!==null) {
      const old=ledger.find(x=>x.id===r.reversesId)
      check(old && old!==r && old.reversesId===null && r.kind==='Reversal','Invalid reversal link.')
      const original=list(old.components,'original components')
      check(original.length===components.length && original.every(c=>components.some(n=>n.kind===c.kind&&n.amount===-Number(c.amount))),'Reversal components do not match.')
      check(ledger.filter(x=>x.reversesId===r.reversesId).length===1,'Duplicate reversal.')
    }
  }
  const counts=list(f.counts,'cash counts');unique(counts,'id');unique(counts,'reference')
  for(const r of counts) {
    date(r,'effectiveDate');timestamp(r,'recordedAt');strings(r,['reason'])
    numbers(r,['expectedCash','actualCash','difference'],true,true);numbers(r,['actualCash','ledgerCutoff'],false,true)
    check(Number(r.actualCash)-Number(r.expectedCash)===r.difference && Number(r.ledgerCutoff)<=ledger.length,'Invalid cash count snapshot.')
    const breakdown=list(r.breakdown,'cash count breakdown')
    for(const b of breakdown){strings(b,['label']);numbers(b,['amount'],false,true)}
    check(!breakdown.length || breakdown.reduce((n,b)=>n+Number(b.amount),0)===r.actualCash,'Cash breakdown mismatch.')
  }
  const resolutions=list(f.resolutions,'resolutions');unique(resolutions,'id')
  for(const r of resolutions) {
    strings(r,['countId','ledgerEntryId','reason','kind']);timestamp(r,'recordedAt');numbers(r,['amount'],false,true)
    const count=counts.find(c=>c.id===r.countId)
    check(count && ledger.some(l=>l.id===r.ledgerEntryId)&&Number(r.amount)>0,'Invalid count resolution link.')
    check(resolutions.filter(x=>x.countId===r.countId).reduce((n,x)=>n+Number(x.amount),0)<=Math.abs(Number(count.difference)),'Excess count resolution.')
  }
  for(const r of list(f.countAdjustments,'count adjustments')) {
    strings(r,['id','countId','kind','reason','recordedAt']);check(counts.some(c=>c.id===r.countId),'Missing adjusted count.')
  }
}
export function validateAdmin(value:unknown): asserts value is AdminState {
  const a=record(value,'administration')
  validatePreferences(a.preferences);nullableStrings(a,['lastBackupAt'])
  const history=list(a.history,'activity history');unique(history,'id')
  for(const r of history) strings(r,['category','action','reference','recordedAt','detail'])
  const batches=list(a.imports,'import history');unique(batches,'id');unique(batches,'reference')
  for(const b of batches) {
    strings(b,['fingerprint','sheet','mode','recordedAt','reason']);numbers(b,['registered','headerRow','firstRow','lastRow'],false,true)
    check(b.file instanceof File,'Missing archived workbook.')
    record(b.mapping,'column mapping')
    for(const r of list(b.rows,'import rows')) {numbers(r,['rowNumber'],false,true);strings(r,['status']);record(r.values,'import values');check(Array.isArray(r.raw)&&r.raw.every(x=>typeof x==='string')&&Array.isArray(r.issues)&&r.issues.every(x=>typeof x==='string'),'Invalid import row.')}
  }
}
