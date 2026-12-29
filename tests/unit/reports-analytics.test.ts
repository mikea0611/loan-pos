import { describe, it } from 'vitest'
import assert from 'node:assert/strict'
import type { FinanceState, FinancialEntry } from '../../src/features/capital-cash-flow/types/finance.types'
import { emptyFinance, makeEntry } from '../../src/features/capital-cash-flow/utils/finance-ledger.utils'
import { recordCount, resolveCount } from '../../src/features/capital-cash-flow/utils/reconciliation.utils'
import type { ReportInput, ReportLoan, ReportPayment, ReportSchedule, ReportView } from '../../src/features/reports/types/report.types'
import { reportTabs } from '../../src/features/reports/types/report.types'
import { assertRange, businessFilters, closingDate, defaultFilters, inRange, loanKey, rangeForPreset, scheduleStatus } from '../../src/features/reports/utils/report-filters.utils'
import { buildBusinessReports, buildReport, financialPeriod, paymentComponentsMatch, paymentLink } from '../../src/features/reports/utils/report-data.utils'
import { chartRows, createExportSections, excelCell, exportFilename, formatReportValue, sheetLabel } from '../../src/features/reports/utils/report-presentation.utils'

const today='2026-12-29'
const filters=defaultFilters(today)
const a:ReportLoan={id:'a',loanCode:'LN-A',borrowerCode:'BR-A',source:'new-demo',status:'Active',displayStatus:'Active',
  releasedOn:'2026-12-01',releaseDate:'2026-12-01',maturityDate:'2027-01-05',principal:3000,agreedInterest:600,
  agreedPayable:3600,totalLoanPayments:1200,outstandingReceivables:2400,advanceBalance:100,totalInstallments:3,
  paidInstallments:1,nextUnpaidDueDate:today,scheduleReconciled:true}
const b:ReportLoan={...a,id:'b',loanCode:'LN-B',borrowerCode:'BR-B',source:'legacy-demo',displayStatus:'Overdue',
  releasedOn:'2026-11-01',releaseDate:'2026-11-01',principal:1000,agreedInterest:200,agreedPayable:1200,totalLoanPayments:600,
  outstandingReceivables:600,advanceBalance:0,totalInstallments:1,paidInstallments:0,nextUnpaidDueDate:'2026-12-15',scheduleReconciled:false}
const pending:ReportLoan={...a,id:'draft',loanCode:'LN-D',status:'Pending Release',displayStatus:'Pending Release',releasedOn:null,
  releaseDate:'2027-01-02',totalLoanPayments:0,outstandingReceivables:0,advanceBalance:0,paidInstallments:0,nextUnpaidDueDate:null}
const cancelled:ReportLoan={...pending,id:'cancelled',loanCode:'LN-C',releaseDate:'2026-12-20',status:'Cancelled',displayStatus:'Cancelled'}
const s=(loan:ReportLoan,id:string,date:string,credited:number,status='Upcoming'):ReportSchedule=>({
  id,installmentCode:id,borrowerCode:loan.borrowerCode,borrowerName:loan.borrowerCode==='BR-A'?'Alice':'Ben',
  loanCode:loan.loanCode,dueDate:date,scheduledAmount:1200,creditedAmount:credited,
  remainingAmount:1200-credited,advanceApplied:0,status,
})
const p1:ReportPayment={id:'p1',paymentCode:'PAY-1',borrowerCode:'BR-A',borrowerName:'Alice',loanCode:'LN-A',
  paymentDate:'2026-12-10',paymentMethod:'Cash',paymentType:'Regular',status:'Recorded',cashReceived:1320,
  regularAmount:1200,advanceAmount:100,settlementAmount:0,penaltyAmount:20}
const p2:ReportPayment={...p1,id:'p2',paymentCode:'PAY-2',borrowerCode:'BR-B',borrowerName:'Ben',loanCode:'LN-B',
  paymentDate:'2026-12-15',paymentMethod:'GCash',cashReceived:600,regularAmount:600,advanceAmount:0,penaltyAmount:0}
const pVoid:ReportPayment={...p2,id:'p3',paymentCode:'PAY-3',status:'Voided',cashReceived:500,regularAmount:500}
function fixtureFinance(): FinanceState {
  const ledger:FinancialEntry[]=[]
  const add=(draft:Parameters<typeof makeEntry>[1])=>ledger.push(makeEntry(ledger,draft))
  add({kind:'Initial Capital',effectiveDate:'2026-11-01',source:'manual',description:'Initial',components:[{kind:'initialCapital',amount:2000000}]})
  add({kind:'Loan Disbursement',effectiveDate:'2026-12-01',source:'loan',sourceId:'a',sourceReference:'LN-A',
    description:'Release',components:[{kind:'principalDisbursed',amount:300000}]})
  add({kind:'Payment Received',effectiveDate:'2026-12-10',source:'payment',sourceId:'p1',sourceReference:'PAY-1',description:'Receipt',
    components:[{kind:'principalRecovered',amount:100000},{kind:'interestRecognized',amount:20000},{kind:'advanceReceived',amount:10000},{kind:'penaltyReceived',amount:2000}]})
  add({kind:'Profit Withdrawal',effectiveDate:'2026-12-11',source:'manual',description:'Withdrawal',components:[{kind:'profitWithdrawn',amount:5000}]})
  add({kind:'Expense',effectiveDate:'2026-12-20',source:'manual',description:'Expense',components:[{kind:'expense',amount:30000}]})
  add({kind:'Salary',effectiveDate:'2026-12-21',source:'manual',description:'Salary',components:[{kind:'salary',amount:10000}]})
  add({kind:'Missing Funds',effectiveDate:'2026-12-22',source:'manual',description:'Loss',components:[{kind:'missingLoss',amount:5000}]})
  add({kind:'Missing Funds Recovery',effectiveDate:'2026-12-23',source:'manual',sourceId:ledger[6].id,description:'Recovery',components:[{kind:'missingRecovered',amount:1000}]})
  return {...emptyFinance(),ledger}
}
function fixture():ReportInput {
  return {today,finance:fixtureFinance(),futureInterest:40000,borrowers:[
    {borrowerCode:'BR-A',fullName:'Alice',status:'Active'},{borrowerCode:'BR-B',fullName:'Ben',status:'Archived'},
    {borrowerCode:'BR-C',fullName:'Cara',status:'Active'},
  ],loans:[a,b,pending,cancelled],schedules:[
    s(a,'LN-A-01','2026-12-10',1200,'Paid'),s(a,'LN-A-02',today,0),
    s(a,'LN-A-03','2027-01-05',0),s(b,'LN-B-01','2026-12-15',600),
  ],payments:[p1,p2,pVoid]}
}
const metric=(view:ReportView,label:string)=>view.metrics.find(r=>r.label===label)?.value
const table=(view:ReportView,id:string)=>view.tables.find(r=>r.id===id)!
const make=(tab:ReportView['tab'],overrides:Partial<typeof filters>={})=>buildReport(fixture(),{...filters,...overrides},tab)

describe('Report date and entity filters',()=>{
  it('defaults to the whole current calendar month with Manila date supplied by application',()=>{
    assert.deepEqual(rangeForPreset('This Month',today),{from:'2026-12-01',to:'2026-12-31'})
  })
  it('handles prior month across January and leap years',()=>{
    assert.deepEqual(rangeForPreset('Last Month','2027-01-05'),{from:'2026-12-01',to:'2026-12-31'})
    assert.deepEqual(rangeForPreset('Last Month','2028-03-01'),{from:'2028-02-01',to:'2028-02-29'})
  })
  it('includes both date bounds and open ended ranges',()=>{
    assert.equal(inRange('2026-12-01',filters),true);assert.equal(inRange('2026-12-31',filters),true)
    assert.equal(inRange('2027-01-01',filters),false);assert.equal(inRange('2027-01-01',{from:'',to:''}),true)
  })
  it('rejects reversed or invalid dates',()=>{
    assert.throws(()=>assertRange({from:'2026-12-31',to:'2026-12-01'}))
    assert.throws(()=>assertRange({from:'2026-02-30',to:''}))
  })
  it('caps financial closing date today even for future schedule ranges',()=>{
    assert.equal(closingDate(filters,today),today)
    assert.equal(closingDate({from:'',to:'2026-11-30'},today),'2026-11-30')
  })
  it('clears all entity status and method filters for complete business export',()=>{
    const result=businessFilters({from:filters.from,to:filters.to})
    assert.equal(result.borrowerCode,'all');assert.equal(result.loanCode,'all')
    assert.equal(result.loanStatus,'all');assert.equal(result.scheduleStatus,'all');assert.equal(result.paymentMethod,'all')
  })
  it('classifies overdue, due today, upcoming, paid and settled records from current data',()=>{
    assert.equal(scheduleStatus(s(a,'1','2026-12-01',0),today),'Overdue')
    assert.equal(scheduleStatus(s(a,'2',today,0),today),'Due Today')
    assert.equal(scheduleStatus(s(a,'3','2027-01-01',0),today),'Upcoming')
    assert.equal(scheduleStatus(s(a,'4',today,1200),today),'Paid')
    assert.equal(scheduleStatus(s(a,'5',today,0,'Settled Early'),today),'Settled Early')
  })
})
describe('Ledger-based reporting',()=>{
  it('rolls opening plus net selected postings to closing cash exactly',()=>{
    const f=financialPeriod(fixture(),filters)
    assert.equal(f.opening.expectedCash,2000000);assert.equal(f.movement.expectedCash,-217000)
    assert.equal(f.closing.expectedCash,1783000);assert.equal(f.check,0)
  })
  it('does not treat legacy register cash as an opening financial balance',()=>{
    const f=financialPeriod(fixture(),filters)
    assert.equal(f.inflows,133000);assert.equal(f.outflows,350000)
    assert.equal(metric(make('Overview'),'Closing expected cash'),1783000)
  })
  it('separates actual period profit, current undistributed profit and current projection',()=>{
    const view=make('Interest & Profit')
    assert.equal(metric(view,'Actual profit'),-22000);assert.equal(metric(view,'Undistributed actual profit'),-27000)
    assert.equal(metric(view,'Current projected profit'),18000);assert.equal(metric(view,'Remaining planned interest'),40000)
  })
  it('shows principal and interest waiver values unavailable rather than zero',()=>{
    const view=make('Interest & Profit')
    assert.equal(metric(view,'Principal waived'),null);assert.equal(metric(view,'Interest waived'),null)
  })
  it('keeps capital target independent of principal recovery or loan release',()=>{
    const view=make('Overview')
    assert.equal(Number(metric(view,'Cash recovery')?.toString()).toFixed(2),'89.15');assert.equal(metric(view,'Principal recovery'),5)
    assert.equal(table(view,'closing-balances').rows.find(r=>r[0]==='Lifetime invested capital')?.[1],2000000)
  })
  it('uses historical closing date without mislabeling current projections as historical',()=>{
    const view=make('Overview',{from:'2026-12-01',to:'2026-12-10'})
    assert.equal(metric(view,'Closing expected cash'),1832000)
    assert.equal(metric(view,'Actual profit'),22000)
    assert.equal(metric(view,'Projected profit'),18000)
    assert.match(view.metrics.find(r=>r.label==='Projected profit')?.note??'',/Current/)
  })
  it('returns zero flow and same opening and closing for a future-only period',()=>{
    const f=financialPeriod(fixture(),{...filters,from:'2027-01-01',to:'2027-01-31'})
    assert.equal(f.opening.expectedCash,1783000);assert.equal(f.closing.expectedCash,1783000)
    assert.equal(f.movement.expectedCash,0);assert.equal(f.check,0)
  })
  it('does not clamp negative or greater-than-100 recovery values',()=>{
    const data=fixture()
    data.finance={...emptyFinance(),ledger:[makeEntry([], {kind:'Loan Disbursement',source:'loan',sourceId:'x',effectiveDate:today,description:'Override',components:[{kind:'principalDisbursed',amount:100}]} )]}
    assert.equal(metric(buildReport(data,filters,'Overview'),'Cash recovery'),null)
    data.finance.ledger.unshift(makeEntry([],{kind:'Initial Capital',source:'manual',effectiveDate:today,description:'Initial',components:[{kind:'initialCapital',amount:50}]}))
    assert.equal(metric(buildReport(data,filters,'Overview'),'Cash recovery'),-100)
    data.finance={...emptyFinance(),ledger:[
      makeEntry([],{kind:'Initial Capital',source:'manual',effectiveDate:today,description:'Initial',components:[{kind:'initialCapital',amount:100}]}),
      makeEntry([],{kind:'Verified Excess Cash',source:'reconciliation',sourceId:'verified1',effectiveDate:today,description:'Verified excess',components:[{kind:'verifiedCashAdjustment',amount:20}]})
    ]}
    assert.equal(metric(buildReport(data,filters,'Overview'),'Cash recovery'),120)
  })
  it('includes signed reversal postings in expense and cash calculations',()=>{
    const data=fixture()
    const original=data.finance.ledger.find(r=>r.kind==='Expense')!
    const reverse=makeEntry(data.finance.ledger,{kind:'Reversal',source:'manual',effectiveDate:original.effectiveDate,
      description:'Correct',reversesId:original.id,components:[{kind:'expense',amount:-30000}]})
    data.finance={...data.finance,ledger:[...data.finance.ledger,reverse]}
    assert.equal(metric(buildReport(data,filters,'Interest & Profit'),'Actual profit'),8000)
    assert.equal(metric(buildReport(data,filters,'Overview'),'Closing expected cash'),1813000)
    assert.equal(table(buildReport(data,filters,'Overview'),'ledger-register').rows.find(r=>r[0]===original.reference)?.[3],'Reversed')
  })
  it('recognizing advance credit changes profit but never records a second cash inflow',()=>{
    const data=fixture()
    const row=makeEntry(data.finance.ledger,{kind:'Advance Recognition',source:'advance',sourceId:'advance1',effectiveDate:today,description:'Credit',
      components:[{kind:'interestRecognized',amount:10000},{kind:'advanceRecognized',amount:10000}]})
    data.finance={...data.finance,ledger:[...data.finance.ledger,row]}
    data.futureInterest-=10000
    const view=buildReport(data,filters,'Interest & Profit')
    assert.equal(row.cashDelta,0);assert.equal(metric(view,'Actual profit'),-12000)
    assert.equal(metric(view,'Current projected profit'),18000)
    assert.equal(financialPeriod(data,filters).closing.expectedCash,1783000)
  })
  it('keeps original count snapshot separately and does not sum counts as money',()=>{
    const data=fixture()
    data.finance=recordCount(data.finance,{effectiveDate:today,actualCash:1782000,breakdown:[],reason:'',relatedCountId:'',confirmed:true},today)
    const id=data.finance.counts[0].id
    data.finance=resolveCount(data.finance,id,400,'Investigated part',true,today)
    const view=buildReport(data,filters,'Overview')
    const row=table(view,'cash-counts').rows[0]
    assert.equal(row[3],1783000);assert.equal(row[4],1782000);assert.equal(row[5],-1000)
    assert.equal(row[7],400);assert.equal(row[8],600);assert.equal(metric(view,'Open cash investigations'),1)
  })
  it('does not invent a projection for empty records',()=>{
    const data={...fixture(),finance:emptyFinance(),futureInterest:0}
    const view=buildReport(data,filters,'Overview')
    assert.equal(metric(view,'Closing expected cash'),0);assert.equal(metric(view,'Cash recovery'),null);assert.equal(metric(view,'Projected profit'),0)
  })
})
describe('Loan and collection reports',()=>{
  it('filters loans by actual release date or planned date and excludes cancelled drafts from principal released',()=>{
    const view=make('Loans')
    assert.equal(metric(view,'Released accounts'),1);assert.equal(metric(view,'Principal released'),300000)
    assert.equal(table(view,'loan-register').rows.length,2)
  })
  it('distinguishes pending principal from released principal',()=>{
    const view=make('Loans',{from:'2027-01-01',to:'2027-01-31'})
    assert.equal(metric(view,'Pending release'),1);assert.equal(metric(view,'Planned principal'),300000)
    assert.equal(metric(view,'Principal released'),0)
  })
  it('uses current loan status filter and identifies incomplete legacy schedules',()=>{
    const view=make('Loans',{from:'',to:'',loanStatus:'Overdue'})
    assert.equal(metric(view,'Current overdue accounts'),1);assert.equal(metric(view,'Schedule discrepancies'),1)
    assert.equal(metric(view,'Current outstanding'),60000)
  })
  it('restricts a report to one composite borrower and loan key',()=>{
    const view=make('Loans',{from:'',to:'',borrowerCode:'BR-A',loanCode:loanKey(a)})
    assert.equal(table(view,'loan-register').rows.length,1)
    assert.equal(table(view,'loan-register').rows[0][0],a.loanCode)
  })
  it('calculates current due coverage without counting an advance twice',()=>{
    const data=fixture()
    data.schedules=data.schedules.map(r=>r.id==='LN-A-01'?{...r,advanceApplied:100}:r)
    const view=buildReport(data,filters,'Collections')
    assert.equal(metric(view,'Due scheduled'),360000);assert.equal(metric(view,'Due recognized credit'),180000)
    assert.equal(metric(view,'Due coverage'),50);assert.equal(metric(view,'Overdue balance'),60000)
  })
  it('shows N/A coverage when no due schedules match a future period',()=>{
    const view=make('Collections',{from:'2027-01-01',to:'2027-01-31'})
    assert.equal(metric(view,'Due coverage'),null);assert.equal(metric(view,'Upcoming balance'),120000)
    assert.equal(metric(view,'Recorded receipt cash'),0)
  })
  it('totals recorded receipts only and separates linked from legacy',()=>{
    const view=make('Collections')
    assert.equal(metric(view,'Recorded receipt cash'),192000);assert.equal(metric(view,'Ledger-linked receipts'),132000)
    assert.equal(metric(view,'Unlinked / review receipts'),60000);assert.equal(table(view,'payment-register').rows.length,3)
  })
  it('method and schedule status filters act independently',()=>{
    const view=make('Collections',{paymentMethod:'GCash',scheduleStatus:'Due Today'})
    assert.equal(metric(view,'Recorded receipt cash'),60000);assert.equal(metric(view,'Due scheduled'),120000)
    assert.equal(table(view,'due-schedules').rows.length,1)
  })
  it('selects receipt by payment date independently of due schedule date',()=>{
    const view=make('Collections',{from:'2026-12-10',to:'2026-12-10'})
    assert.equal(table(view,'due-schedules').rows.length,1);assert.equal(metric(view,'Recorded receipt cash'),132000)
    const next=make('Collections',{from:today,to:today})
    assert.equal(table(next,'due-schedules').rows.length,1);assert.equal(metric(next,'Recorded receipt cash'),0)
  })
  it('flags unmatched receipt components and inconsistent ledger links',()=>{
    const data=fixture()
    const mismatch={...p1,cashReceived:1321}
    assert.equal(paymentComponentsMatch(mismatch),false);assert.equal(paymentLink(data,mismatch),'Review mismatch')
    assert.equal(paymentLink(data,p2),'Legacy / unlinked')
    data.payments=[mismatch,p2]
    assert.equal(metric(buildReport(data,filters,'Collections'),'Receipt discrepancies'),1)
  })
  it('excludes cancelled and early-settled schedules from collection denominators but preserves detail',()=>{
    const data=fixture()
    data.schedules=[...data.schedules,s(a,'cancelled',today,0,'Cancelled'),s(a,'settled',today,0,'Settled Early')]
    const view=buildReport(data,filters,'Collections')
    assert.equal(metric(view,'Due scheduled'),360000);assert.equal(table(view,'due-schedules').rows.length,5)
  })
})
describe('Borrower reports and exports',()=>{
  it('includes archived and zero-loan borrowers without adding invented balances',()=>{
    const view=make('Borrowers')
    assert.equal(metric(view,'Borrowers'),3);assert.equal(metric(view,'With active loans'),2)
    const rows=table(view,'borrower-summary').rows
    assert.equal(rows.find(r=>r[0]==='BR-B')?.[2],'Archived')
    assert.equal(rows.find(r=>r[0]==='BR-C')?.[8],0)
  })
  it('selects a borrower statement including all current accounts and period receipts',()=>{
    const view=make('Borrowers',{borrowerCode:'BR-A'})
    assert.equal(metric(view,'Borrowers'),1);assert.equal(metric(view,'Current outstanding'),240000)
    assert.equal(metric(view,'Period received payments'),132000)
    assert.equal(table(view,'borrower-loan-detail').rows.length,3)
  })
  it('filters a statement to one account and preserves lifetime figures regardless of receipt date',()=>{
    const view=make('Borrowers',{borrowerCode:'BR-A',loanCode:loanKey(a),from:today,to:today})
    assert.equal(table(view,'borrower-loan-detail').rows.length,1);assert.equal(metric(view,'Period received payments'),0)
    assert.equal(metric(view,'Current outstanding'),240000);assert.equal(metric(view,'Principal released'),300000)
  })
  it('complete business export has all five reports and ignores selected borrower status filters',()=>{
    const reports=buildBusinessReports(fixture(),{...filters,borrowerCode:'BR-A',loanCode:loanKey(a),loanStatus:'Cancelled',paymentMethod:'GCash'})
    assert.deepEqual(reports.map(r=>r.tab),[...reportTabs])
    assert.equal(metric(reports[2],'Recorded receipt cash'),192000);assert.equal(metric(reports[4],'Borrowers'),3)
  })
  it('full export includes all matching rows instead of current page',()=>{
    const view=make('Collections')
    const items=createExportSections([view],'full')
    assert.equal(items.find(r=>r.title==='Payment Receipt Register')?.rows.length,3)
    assert.equal(items.find(r=>r.title==='Installments by Due Date')?.rows.length,3)
    assert.ok(items.every(r=>r.period===view.period&&r.today===today))
  })
  it('summary export retains metrics, monthly data and notes but excludes personal row detail',()=>{
    const items=createExportSections([make('Borrowers')],'summary')
    assert.equal(items.some(r=>r.title==='Borrower Summary'),false)
    assert.equal(items.some(r=>r.title==='Borrowers Report Summary'),true)
    assert.equal(items.some(r=>r.title==='Borrowers - Notes'),true)
  })
  it('exports monetary values as numeric pesos and rates as numeric fractions',()=>{
    assert.equal(excelCell(123456,'money'),1234.56);assert.equal(Number(excelCell(89.15,'percent')).toFixed(4),'0.8915')
    assert.equal(excelCell(null,'money'),null);assert.equal(excelCell('=example','text'),'=example')
    assert.equal(formatReportValue(null,'percent'),'N/A')
  })
  it('formats chart series by month and converts centavos exactly once',()=>{
    const chart=make('Collections').charts[0]
    const rows=chartRows(chart)
    assert.deepEqual(rows,[{month:'2026-12',series0:1320,series1:600}])
  })
  it('creates unique valid worksheet labels and filenames',()=>{
    assert.ok(sheetLabel('Long-/'+'x'.repeat(40),0).length<=31)
    assert.notEqual(sheetLabel('same',0),sheetLabel('same',1))
    assert.equal(exportFilename([make('Interest & Profit')]),'Loan_POS_Interest_Profit_Report')
    assert.equal(exportFilename([make('Loans'),make('Overview')]),'Loan_POS_Complete_Business_Reports')
  })
  it('does not export borrower contact details and government identification records',()=>{
    const data=fixture()
    data.borrowers=[{...data.borrowers[0],fullName:'Alice'}]
    const text=JSON.stringify(createExportSections([buildReport(data,filters,'Borrowers')],'full'))
    assert.equal(text.includes('contactNumber'),false);assert.equal(text.includes('documentType'),false)
  })
  it('preserves original source arrays and all report row lengths match their headers',()=>{
    const data=fixture()
    const original=JSON.stringify(data)
    const views=buildBusinessReports(data,filters)
    assert.equal(JSON.stringify(data),original)
    for(const view of views)for(const t of view.tables)for(const row of t.rows)assert.equal(row.length,t.columns.length)
    for(const s of createExportSections(views,'full'))for(const row of s.rows)assert.equal(row.length,s.columns.length)
  })
})
