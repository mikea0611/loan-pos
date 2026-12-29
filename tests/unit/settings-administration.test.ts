import { describe,it } from 'vitest'
import assert from 'node:assert/strict'
import { defaultPreferences,validatePreferences,validateRate,canonicalPaymentMethod,addMethod,displayDate,manilaDate } from '../../src/features/settings/utils/settings.utils'
import { parseExcelAmount,suggestMapping,reviewImport } from '../../src/features/settings/utils/import.utils'
import { createBackup,readBackup,sha256 } from '../../src/features/settings/utils/backup.utils'
import { validateDemoSession } from '../../src/features/settings/utils/session-validation.utils'
import { buildAlerts,filterActivity,sessionActivity } from '../../src/features/settings/utils/activity.utils'
import { emptyFinance,makeEntry } from '../../src/features/capital-cash-flow/utils/finance-ledger.utils'
import { calculateLoanPlan } from '../../src/features/loans/utils/loan-calculations.utils'
import type { BackupPayload,ExcelSheet,ActivityRecord } from '../../src/features/settings/types/settings.types'
const today='2026-12-29'
const empty=():BackupPayload=>({session:{borrowers:[],accounts:[],loanBalances:{},transactions:[],schedules:[],advanceCredits:[],advanceApplications:[],reminders:[],finance:emptyFinance()},admin:{preferences:defaultPreferences(),history:[],imports:[],lastBackupAt:null}})
const sheet:ExcelSheet={name:'Loan',width:6,rows:[{rowNumber:1,cells:['NAME','Loan Amount','Agreed Interest','Agreed Payable','Total Paid','Outstanding']},{rowNumber:2,cells:['Test Borrower','10000','3000','13000','2200','10800']},{rowNumber:3,cells:['Other Borrower','2000','600','2500','500','2000']}]}
const mapping=suggestMapping(sheet.rows[0].cells)
function releasedPayload() {
  const p=empty()
  const terms={principal:'10000',termMode:'monthly' as const,months:'3',weeks:'12',monthlyRate:'10',customInterest:'',releaseDate:today,firstDueDate:'2027-01-05'}
  const plan=calculateLoanPlan(terms)
  const summary={totalLoanAccounts:1,activeLoanAccounts:1,totalPrincipalReleased:10000,totalAgreedPayable:13000,totalLoanPayments:0,outstandingReceivables:13000}
  p.session.borrowers.push({id:'b1',borrowerCode:'BR-0001',fullName:'Example Borrower',contactNumber:null,address:null,remarks:null,status:'Active',createdAt:today,updatedAt:today,archivedAt:null,archiveReason:null,financialSummary:summary,documents:[]})
  p.session.accounts=[{id:'loan1',loanCode:'LN-0001',borrowerCode:'BR-0001',source:'new-demo',status:'Active',terms,plan,legacy:null,remarks:'',createdAt:today,releasedOn:today,closedAt:null,activities:[{id:'a1',kind:'Released',recordedAt:today,reason:'Confirmed'}]}]
  p.session.schedules=plan.installments.map(item=>({id:'s'+item.installmentNumber,installmentCode:'LN-0001-'+item.installmentNumber,borrowerCode:'BR-0001',borrowerName:'Example Borrower',contactNumber:null,loanCode:'LN-0001',installmentNumber:item.installmentNumber,totalInstallments:12,dueDate:item.dueDate,scheduledAmount:item.scheduledAmount,creditedAmount:0,advanceApplied:0,remainingAmount:item.scheduledAmount,status:'Upcoming',paymentMethod:null}))
  p.session.loanBalances={'BR-0001:LN-0001':13000}
  return p
}
describe('Settings and administration preferences',()=>{
  it('preserves approved defaults',()=>{const p=defaultPreferences();validatePreferences(p);assert.equal(p.monthlyRate,'10');assert.equal(p.paymentMethods.length,4)})
  it('allows exact four-place flat rate',()=>assert.equal(validateRate('10.1234'),'10.1234'))
  it('rejects negative rate',()=>assert.throws(()=>validateRate('-1')))
  it('rejects overprecision and non-finite rates',()=>{for(const v of ['10.12345','NaN','Infinity','1e2'])assert.throws(()=>validateRate(v))})
  it('rejects unsupported date formatting preference',()=>assert.throws(()=>validatePreferences({...defaultPreferences(),dateFormat:'wrong'})))
  it('uses Philippine date when a timestamp crosses midnight',()=>assert.equal(manilaDate('2026-12-28T17:00:00Z'),today))
  it('formats date-only values without shifting them',()=>assert.equal(displayDate(today,'DD/MM/YYYY'),'29/12/2026'))
  it('supports US and ISO date formats',()=>{assert.equal(displayDate(today,'MM/DD/YYYY'),'12/29/2026');assert.equal(displayDate(today,'YYYY-MM-DD'),today)})
  it('rejects invalid calendar dates',()=>assert.equal(displayDate('2026-02-30','YYYY-MM-DD'),'—'))
  it('canonicalizes an active payment method',()=>assert.equal(canonicalPaymentMethod(' gcash ',defaultPreferences()),'GCash'))
  it('accepts a new named payment method',()=>{const p=defaultPreferences();p.paymentMethods=addMethod(p.paymentMethods,'Maya');assert.equal(canonicalPaymentMethod('maya',p),'Maya')})
  it('blocks duplicate names and reserved labels',()=>{assert.throws(()=>addMethod(defaultPreferences().paymentMethods,' cash '));assert.throws(()=>addMethod([], '__manual__'))})
  it('blocks disabled methods even with manual entry enabled',()=>{const p=defaultPreferences();p.paymentMethods[0].active=false;assert.throws(()=>canonicalPaymentMethod('Cash',p))})
  it('permits explicit manual entry only when enabled',()=>{const p=defaultPreferences();assert.equal(canonicalPaymentMethod('Wallet X',p),'Wallet X');p.allowManualMethod=false;assert.throws(()=>canonicalPaymentMethod('Wallet X',p))})
  it('requires a usable payment method',()=>{const p=defaultPreferences();p.allowManualMethod=false;p.paymentMethods.forEach(m=>m.active=false);assert.throws(()=>validatePreferences(p))})
  it('rejects invalid notification lead days',()=>{const p=defaultPreferences();p.notifications.leadDays=31;assert.throws(()=>validatePreferences(p))})
})
describe('Legacy Excel mapping and review',()=>{
  it('recognizes original workbook column names',()=>{assert.equal(mapping.name,0);assert.equal(mapping.principal,1)})
  it('parses PHP strings with exact centavos',()=>assert.equal(parseExcelAmount('₱ 1,234.56'),123456))
  it('rejects ambiguous, negative or overprecision amounts',()=>{for(const v of ['1,23','-1','0.001','[Formula has no cached result]','1e3'])assert.equal(parseExcelAmount(v),null)})
  it('reconciles a valid loan row exactly',()=>assert.equal(reviewImport(sheet,'legacy-loans',mapping,2,2,[],[])[0].status,'Ready'))
  it('flags original Excel computation discrepancy',()=>assert.equal(reviewImport(sheet,'legacy-loans',mapping,3,3,[],[])[0].status,'Review'))
  it('blocks unassigned required columns',()=>assert.throws(()=>reviewImport(sheet,'legacy-loans',{name:0},2,3,[],[])))
  it('rejects reused columns',()=>assert.throws(()=>reviewImport(sheet,'legacy-loans',{name:0,principal:0},2,3,[],[])))
  it('detects existing names case-insensitively',()=>assert.equal(reviewImport(sheet,'borrowers',{name:0},2,2,[{borrowerCode:'BR-1',fullName:'test borrower',contactNumber:null}],[])[0].status,'Review'))
  it('detects duplicate identities within the workbook',()=>{const data={...sheet,rows:[...sheet.rows,{rowNumber:4,cells:sheet.rows[1].cells}]};assert.equal(reviewImport(data,'borrowers',{name:0},2,4,[],[])[2].status,'Review')})
  it('preserves original raw cell strings',()=>assert.deepEqual(reviewImport(sheet,'legacy-loans',mapping,2,2,[],[])[0].raw,sheet.rows[1].cells))
  it('rejects missing names',()=>{const s={...sheet,rows:[{rowNumber:2,cells:['','100']}]};assert.equal(reviewImport(s,'legacy-loans',{name:0,principal:1},2,2,[],[])[0].status,'Invalid')})
})
describe('Versioned backup safeguards',()=>{
  it('round trips an empty session',async()=>{const p=empty();assert.deepEqual((await readBackup(await createBackup(p))).payload,p)})
  it('preserves released loan terms and installments',async()=>{const p=releasedPayload();const out=await readBackup(await createBackup(p));assert.equal(out.payload.session.schedules.length,12);assert.equal(out.payload.session.accounts[0].plan?.agreedPayable,13000)})
  it('preserves original workbook bytes and metadata',async()=>{const p=empty();p.admin.imports.push({id:'i',reference:'IMP-0001',recordedAt:new Date().toISOString(),file:new File(['raw workbook bytes'],'original.xlsx',{type:'application/octet-stream',lastModified:1}),fingerprint:'abc',sheet:'Loan',mode:'legacy-loans',headerRow:1,firstRow:2,lastRow:2,mapping,rows:reviewImport(sheet,'legacy-loans',mapping,2,2,[],[]),registered:0,reason:'Test review'});const out=await readBackup(await createBackup(p));assert.equal(await out.payload.admin.imports[0].file.text(),'raw workbook bytes');assert.equal(out.payload.admin.imports[0].file.name,'original.xlsx')})
  it('refuses unsupported versions',async()=>{const f=await createBackup(empty());const e=JSON.parse(await f.text());e.version=2;await assert.rejects(()=>readBackup(new File([JSON.stringify(e)],'invalid.json')))})
  it('rejects checksum mismatch',async()=>{const f=await createBackup(empty());const e=JSON.parse(await f.text());e.payload.admin.preferences.monthlyRate='99';await assert.rejects(()=>readBackup(new File([JSON.stringify(e)],'invalid.json')))})
  it('rejects valid-checksum malformed payload',async()=>{const f=await createBackup(empty());const e=JSON.parse(await f.text());e.payload.session.borrowers='invalid';e.sha256=await sha256(JSON.stringify({createdAt:e.createdAt,payload:e.payload}));await assert.rejects(()=>readBackup(new File([JSON.stringify(e)],'invalid.json')))})
  it('rejects duplicate loan identifiers',()=>{const p=releasedPayload();p.session.accounts.push(p.session.accounts[0]);assert.throws(()=>validateDemoSession(p.session))})
  it('rejects corrupted ledger component total',()=>{const p=empty();const entry=makeEntry([],{kind:'Initial Capital',effectiveDate:today,source:'manual',components:[{kind:'initialCapital',amount:10000}],description:'Test'});p.session.finance.ledger=[{...entry,cashDelta:1}];assert.throws(()=>validateDemoSession(p.session))})
  it('preserves financial attachment bytes',async()=>{const p=empty();p.session.finance.ledger=[makeEntry([],{kind:'Initial Capital',effectiveDate:today,source:'manual',components:[{kind:'initialCapital',amount:10000}],description:'Test',attachment:new File(['proof'],'proof.png')})];const out=await readBackup(await createBackup(p));assert.equal(await out.payload.session.finance.ledger[0].attachment?.text(),'proof')})
})
describe('Notifications and activity history',()=>{
  it('honors global notification toggle',()=>{const p=releasedPayload();p.admin.preferences.notifications.enabled=false;assert.deepEqual(buildAlerts(p.session,p.admin.preferences.notifications,'2027-01-05'),[])})
  it('shows due today and upcoming based on lead days',()=>{const p=releasedPayload();p.admin.preferences.notifications.leadDays=7;const alerts=buildAlerts(p.session,p.admin.preferences.notifications,'2027-01-05');assert.ok(alerts.some(a=>a.id==='due'));assert.ok(alerts.some(a=>a.id==='upcoming'))})
  it('excludes paid installments from overdue alerts',()=>{const p=releasedPayload();p.session.schedules=p.session.schedules.map(r=>({...r,status:'Paid',remainingAmount:0}));assert.ok(!buildAlerts(p.session,p.admin.preferences.notifications,'2027-01-06').some(a=>a.id==='overdue'))})
  it('derives registration and recorded loan activity',()=>{const p=releasedPayload();const rows=sessionActivity(p.session,p.admin);assert.ok(rows.some(r=>r.action==='Registered'));assert.ok(rows.some(r=>r.action==='Released'))})
  it('filters activity by Philippine date, category and search',()=>{const row:ActivityRecord={id:'1',category:'Payments',action:'Recorded',reference:'PAY-0001',recordedAt:'2026-12-28T17:00:00Z',detail:'Loan'};assert.equal(filterActivity([row],'Payments',today,today,'pay-0001').length,1);assert.equal(filterActivity([row],'Loans',today,today,'').length,0)})
})
