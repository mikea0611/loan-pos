import { add, cents, checked, isoDate, summarizeFinance, transactionStatus } from '../../capital-cash-flow/utils/finance-ledger.utils'
import { countStatus, currentCountBalance, resolvedAmount, unresolvedAmount } from '../../capital-cash-flow/utils/reconciliation.utils'
import type { FinancialEntry, FinancialSummary } from '../../capital-cash-flow/types/finance.types'
import { allEntities, reportTabs } from '../types/report.types'
import type {
  ReportInput, ReportFilters, ReportLoan, ReportPayment, ReportSchedule,
  ReportView, ReportTab, ReportMetric, ReportColumn, ReportTable, ReportChart, ReportValue,
} from '../types/report.types'
import {
  assertRange, businessFilters, closingDate, inRange, isReleased, loanDate,
  loanKey, matchesEntity, rangeLabel, scheduleStatus,
} from './report-filters.utils'

const money = (label: string, value: number | null, note?: string): ReportMetric => ({ label, value, note, kind: 'money' })
const count = (label: string, value: number, note?: string): ReportMetric => ({ label, value, note, kind: 'count' })
const percent = (label: string, value: number | null, note?: string): ReportMetric => ({ label, value, note, kind: 'percent' })
const t = (label: string, width?: number): ReportColumn => ({ label, kind: 'text', width })
const m = (label: string): ReportColumn => ({ label, kind: 'money', width: 1 })
const n = (label: string): ReportColumn => ({ label, kind: 'count', width: 0.65 })
const sum = <T,>(rows: readonly T[], get: (row: T) => number) => rows.reduce((total, row) => add(total, get(row)), 0)
const pct = (a: number, b: number) => b > 0 ? a / b * 100 : null
const isRecorded = (payment: ReportPayment) => payment.status === 'Recorded'
const validSchedule = (row: ReportSchedule) => row.status !== 'Cancelled' && row.status !== 'Settled Early'
const active = (r: ReportLoan) => isReleased(r) && r.status === 'Active'

function table(id: string, title: string, description: string, columns: ReportColumn[], rows: ReportValue[][]): ReportTable {
  return { id, title, description, columns, rows }
}
function borrowerMap(data: ReportInput) {
  const names = new Map(data.borrowers.map((b) => [b.borrowerCode, b.fullName]))
  for (const r of [...data.schedules, ...data.payments]) {
    if (!names.has(r.borrowerCode)) names.set(r.borrowerCode, r.borrowerName)
  }
  return names
}
function baseView(data: ReportInput, filters: ReportFilters, tab: ReportTab): ReportView {
  return { tab, title: tab === 'Interest & Profit' ? 'Interest & Profit Report' : tab + ' Report',
    period: rangeLabel(filters), scope: 'Entire business', today: data.today,
    metrics: [], charts: [], tables: [], notes: ['Demonstration only. Session records reset on reload; this is not an official accounting statement.'] }
}
function entityScope(data: ReportInput, filters: ReportFilters) {
  const borrower = filters.borrowerCode === allEntities ? 'All borrowers' :
    borrowerMap(data).get(filters.borrowerCode) ?? filters.borrowerCode
  const loan = filters.loanCode === allEntities ? 'All loan accounts' :
    data.loans.find((r) => loanKey(r) === filters.loanCode)?.loanCode ?? filters.loanCode
  return borrower + ' · ' + loan
}

/** Date-filtered ledger flow vs point-in-time cash balance. Signed reversals remain included. */
export function financialPeriod(data: ReportInput, filters: ReportFilters) {
  assertRange(filters)
  const cutoff = closingDate(filters, data.today)
  const all = data.finance.ledger.filter((r) => r.effectiveDate <= data.today)
  const periodRows = all.filter((r) => inRange(r.effectiveDate, filters))
  const before = all.filter((r) => !!filters.from && r.effectiveDate < filters.from)
  const opening = summarizeFinance(before)
  const movement = summarizeFinance(periodRows)
  const closing = summarizeFinance(all, 0, cutoff)
  const current = summarizeFinance(all, checked(data.futureInterest))
  const inflows = sum(periodRows, (r) => Math.max(0, r.cashDelta))
  const outflows = sum(periodRows, (r) => Math.max(0, -r.cashDelta))
  return { cutoff, periodRows, opening, movement, closing, current, inflows, outflows,
    check: add(add(opening.expectedCash, movement.expectedCash), -closing.expectedCash) }
}

function monthly<T>(rows: readonly T[], date: (r: T) => string, value: (r: T) => number) {
  const months = new Map<string, number>()
  for (const row of rows) {
    const month = date(row).slice(0, 7)
    months.set(month, add(months.get(month) ?? 0, value(row)))
  }
  return [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount }))
}
export function cashChart(rows: FinancialEntry[]): ReportChart {
  return { id: 'cash-movements', title: 'Monthly Cash Postings', description: 'Positive and negative ledger postings; accounting reversals are included.', style: 'bar',
    series: [
      { label: 'Positive', color: '#178058', values: monthly(rows, (r) => r.effectiveDate, (r) => Math.max(0, r.cashDelta)) },
      { label: 'Negative', color: '#dc9e46', values: monthly(rows, (r) => r.effectiveDate, (r) => Math.max(0, -r.cashDelta)) },
    ] }
}
const earning = (r: FinancialEntry) => sum(r.components, (c) =>
  c.kind === 'interestRecognized' || c.kind === 'penaltyReceived' || c.kind === 'missingRecovered' ? c.amount : 0)
const cost = (r: FinancialEntry) => sum(r.components, (c) =>
  c.kind === 'expense' || c.kind === 'salary' || c.kind === 'missingLoss' ? c.amount : 0)
function profitChart(rows: FinancialEntry[]): ReportChart {
  return { id: 'profit-trend', title: 'Monthly Actual Profit', description: 'Net recognized earnings and costs by effective month, including reversals.', style: 'line',
    series: [{ label: 'Actual profit', color: '#178058', values: monthly(rows, (r) => r.effectiveDate, (r) => add(earning(r), -cost(r))) }] }
}
function loanTable(loans: ReportLoan[], names: Map<string, string>, id = 'loan-register', title = 'Loan Register') {
  return table(id, title, 'Actual release dates or planned dates for unreleased drafts. Balances and statuses are current snapshots.',
    [t('Loan'), t('Borrower', 1.6), t('Status'), t('Source'), t('Actual / planned release'), m('Principal'),
      m('Agreed interest'), m('Agreed payable'), m('Recognized credit'), m('Outstanding'), m('Advance'), t('Schedule check')],
    loans.map((r) => [r.loanCode, names.get(r.borrowerCode) ?? r.borrowerCode, r.displayStatus, r.source,
      r.releasedOn ?? ('Planned ' + r.releaseDate), cents(r.principal), cents(r.agreedInterest), cents(r.agreedPayable),
      cents(r.totalLoanPayments), cents(r.outstandingReceivables), cents(r.advanceBalance), r.scheduleReconciled ? 'Matched' : 'Review']))
}
function loanScheduleSummary(loans: ReportLoan[]) {
  return table('loan-schedule-summary','Loan Schedule Summary','Current installment counts and due dates; incomplete legacy schedule histories are flagged.',
    [t('Loan'),t('Borrower code'),t('Current status'),t('Maturity'),t('Next unpaid due'),n('Agreed installments'),n('Paid installments'),t('Schedule check')],
    loans.map(r=>[r.loanCode,r.borrowerCode,r.displayStatus,r.maturityDate,r.nextUnpaidDueDate??'-',r.totalInstallments,r.paidInstallments,r.scheduleReconciled?'Matched':'Review']))
}
function scheduleTable(rows: ReportSchedule[], today: string, names: Map<string, string>) {
  return table('due-schedules', 'Installments by Due Date', 'Current installment amounts; due-date selection is not a receipt-date filter.',
    [t('Installment'), t('Loan'), t('Borrower', 1.5), t('Due date'), t('Current status'), m('Scheduled'),
      m('Credited'), m('Advance applied (included)'), m('Remaining')],
    rows.map((r) => [r.installmentCode, r.loanCode, names.get(r.borrowerCode) ?? r.borrowerName, r.dueDate,
      scheduleStatus(r, today), cents(r.scheduledAmount), cents(r.creditedAmount), cents(r.advanceApplied), cents(r.remainingAmount)]))
}
export function paymentComponentsMatch(r: ReportPayment) {
  return cents(r.cashReceived) === sum([r.regularAmount, r.advanceAmount, r.settlementAmount, r.penaltyAmount], cents)
}
export function paymentLink(data: ReportInput, payment: ReportPayment) {
  const entries = data.finance.ledger.filter((r) => r.source === 'payment' && r.sourceId === payment.id && r.kind === 'Payment Received')
  if (entries.length === 0) return 'Legacy / unlinked'
  return entries.length === 1 && entries[0].cashDelta === cents(payment.cashReceived) &&
    transactionStatus(data.finance.ledger, entries[0]) === 'Recorded' && isRecorded(payment)
    ? 'Ledger linked' : 'Review mismatch'
}
function receiptTable(data: ReportInput, rows: ReportPayment[], names: Map<string, string>) {
  return table('payment-register', 'Payment Receipt Register', 'Receipts selected by received-payment date. Non-recorded rows remain visible for review, but are excluded from receipt totals.',
    [t('Payment'), t('Date'), t('Borrower', 1.5), t('Loan'), t('Status'), t('Method'), m('Cash received'), m('Regular'),
      m('Advance'), m('Settlement'), m('Penalty'), t('Ledger source'), t('Component check')],
    rows.map((r) => [r.paymentCode, r.paymentDate, names.get(r.borrowerCode) ?? r.borrowerName, r.loanCode,
      r.status, r.paymentMethod ?? 'Unavailable', cents(r.cashReceived), cents(r.regularAmount), cents(r.advanceAmount),
      cents(r.settlementAmount), cents(r.penaltyAmount), paymentLink(data, r), paymentComponentsMatch(r) ? 'Matched' : 'Review']))
}
function ledgerTable(data: ReportInput, rows: FinancialEntry[]) {
  return table('ledger-register', 'Financial Ledger', 'Signed cash entries and their component amounts; no legacy opening cash is invented.',
    [t('Reference'), t('Effective date'), t('Category / type', 1.4), t('Status'), t('Source'), t('Source reference'), m('Cash delta'),
      t('Components', 2.2), t('Description / reason', 2)],
    rows.map((r) => [r.reference, r.effectiveDate, r.kind, transactionStatus(data.finance.ledger,r), r.source,
      r.sourceReference ?? '', r.cashDelta, r.components.map((c) => c.kind + ': PHP ' + (c.amount/100).toFixed(2)).join('; '),
      [r.description,r.reason].filter(Boolean).join(' | ')]))
}
function reconciliationTable(data: ReportInput, filters: ReportFilters) {
  return table('cash-counts', 'Cash Reconciliation History', 'Original count and current recalculated historical balance. Resolution status is current; linked repeats are not independent discrepancies.',
    [t('Count'), t('Date'), t('Current status'), m('Expected snapshot'), m('Actual count'), m('Original difference'),
      m('Recalculated date balance'), m('Resolved'), m('Unresolved'), t('Reason', 1.5)],
    [...data.finance.counts].filter((r) => inRange(r.effectiveDate,filters)).sort((a,b) => b.effectiveDate.localeCompare(a.effectiveDate))
      .map((r) => [r.reference,r.effectiveDate,countStatus(data.finance,r),r.expectedCash,r.actualCash,r.difference,
        currentCountBalance(data.finance,r),resolvedAmount(data.finance,r.id),unresolvedAmount(data.finance,r),r.reason]))
}
function balanceTable(s: FinancialSummary, cutoff: string) {
  return table('closing-balances','Closing Financial Position','Ledger-based balances through ' + cutoff + '. Not actual counted business cash.',
    [t('Balance',2),m('Amount')],
    [['Initial investment',s.initialCapital],['Additional capital',s.additionalCapital],['Lifetime invested capital',s.investedCapital],
      ['Capital withdrawals',s.capitalWithdrawn],['Net contributed capital',s.netCapital],['Outstanding known principal',s.outstandingPrincipal],
      ['Cumulative principal recovered',s.principalRecovered],['Unrecognized advances',s.unrecognizedAdvance],
      ['Unclassified legacy session credits',s.unclassifiedCredit],['Verified cash adjustments (non-profit)',s.verifiedCashAdjustment],
      ['Undistributed profit',s.undistributedProfit],['Expected cash',s.expectedCash],['Target minus expected cash',s.remainingBreakEven],
      ['Ledger consistency difference',s.consistencyDifference]])
}
function overview(data: ReportInput, filters: ReportFilters): ReportView {
  const view = baseView(data,filters,'Overview')
  const f = financialPeriod(data,filters)
  const portfolio = data.loans.filter(isReleased)
  const currentLoans = portfolio.filter(active)
  const due = data.schedules.filter((r) => validSchedule(r) && r.dueDate <= data.today)
  const openCounts = data.finance.counts.filter((r) => unresolvedAmount(data.finance,r) > 0)
  view.metrics = [
    money('Opening expected cash',f.opening.expectedCash,'Before selected start date'),
    money('Positive cash postings',f.inflows,'Selected period'),
    money('Negative cash postings',f.outflows,'Selected period'),
    money('Closing expected cash',f.closing.expectedCash,'Through '+f.cutoff),
    money('Actual profit',f.movement.actualProfit,'Selected period'),
    money('Projected profit',f.current.projectedProfit,'Current known session projection'),
    money('Outstanding receivables',sum(currentLoans,r=>cents(r.outstandingReceivables)),'Current portfolio, including legacy records'),
    money('Due & overdue remaining',sum(due,r=>cents(r.remainingAmount)),'Current known installment records only'),
    count('Active loan accounts',currentLoans.length,'Current portfolio'),
    count('Open cash investigations',openCounts.length,'Current independent discrepancies'),
    percent('Cash recovery',f.closing.cashRecoveryPercent,'Through '+f.cutoff),
    percent('Principal recovery',f.closing.principalRecoveryPercent,'Through '+f.cutoff),
  ]
  view.charts = [cashChart(f.periodRows),profitChart(f.periodRows)]
  view.tables = [balanceTable(f.closing,f.cutoff),ledgerTable(data,f.periodRows),reconciliationTable(data,filters)]
  view.notes.push('Financial figures use the known session ledger only; legacy opening loans and receipts are not posted as opening cash.',
    'Projection is current, not a reconstruction of historical expectations. Loan and schedule snapshot metrics include legacy records and may have incomplete history.',
    'Net period cash movement = closing cash minus opening cash. Check difference: PHP ' + (f.check/100).toFixed(2) + '.',
    'Cash count totals are not summed as balances across different count dates.')
  if (f.closing.expectedCash < 0) view.notes.push('Funding warning: closing expected cash is negative.')
  if (f.closing.consistencyDifference !== 0 || f.check !== 0) view.notes.push('Review the ledger consistency difference before using this report.')
  return view
}
function loansReport(data: ReportInput, filters: ReportFilters): ReportView {
  const view = baseView(data,filters,'Loans')
  const rows = data.loans.filter((r) => matchesEntity(r,filters) && inRange(loanDate(r),filters) &&
    (filters.loanStatus === allEntities || r.displayStatus === filters.loanStatus)).sort((a,b)=>loanDate(b).localeCompare(loanDate(a)))
  const released = rows.filter(isReleased)
  const live = released.filter(active)
  const planned = rows.filter((r) => r.status === 'Pending Release')
  view.scope = entityScope(data,filters) + ' · Status: ' + filters.loanStatus
  view.metrics = [
    count('Released accounts',released.length),
    money('Principal released',sum(released,r=>cents(r.principal)),'Release-date cohort, includes legacy unless filtered by borrower/loan'),
    money('Agreed interest',sum(released,r=>cents(r.agreedInterest))),
    money('Agreed payable',sum(released,r=>cents(r.agreedPayable))),
    money('Current outstanding',sum(live,r=>cents(r.outstandingReceivables)),'Current balances of selected released accounts'),
    count('Current overdue accounts',live.filter(r=>r.displayStatus==='Overdue').length),
    count('Pending release',planned.length),
    money('Planned principal',sum(planned,r=>cents(r.principal)),'Not yet disbursed'),
    count('Schedule discrepancies',released.filter(r=>!r.scheduleReconciled).length),
    count('Completed / settled',released.filter(r=>r.status==='Completed'||r.status==='Settled Early').length),
  ]
  view.charts = [{ id:'loan-release', title:'Monthly Loan Releases', description:'Principal of selected released accounts by original actual release date. Legacy accounts remain labelled in the register.',style:'bar',
    series:[{label:'Released principal',color:'#178058',values:monthly(released,r=>r.releasedOn??r.releaseDate,r=>cents(r.principal))}] }]
  view.tables = [loanTable(rows,borrowerMap(data)),loanScheduleSummary(rows)]
  view.notes.push('Report selects actual release date or planned release date for unreleased records. Pending and cancelled drafts do not enter released principal totals.',
    'Outstanding amounts and loan status are current snapshots, not historical period-end balances. Legacy records are not evidence of the session cash ledger.')
  return view
}
export function receiptMetrics(data: ReportInput, receipts: ReportPayment[]) {
  const recorded = receipts.filter(isRecorded)
  return {
    recorded, cash:sum(recorded,r=>cents(r.cashReceived)), regular:sum(recorded,r=>cents(r.regularAmount)),
    advance:sum(recorded,r=>cents(r.advanceAmount)), settlement:sum(recorded,r=>cents(r.settlementAmount)),
    penalty:sum(recorded,r=>cents(r.penaltyAmount)),
    linked:sum(recorded.filter(r=>paymentLink(data,r)==='Ledger linked'),r=>cents(r.cashReceived)),
    unlinked:sum(recorded.filter(r=>paymentLink(data,r)!=='Ledger linked'),r=>cents(r.cashReceived)),
    mismatches:recorded.filter(r=>!paymentComponentsMatch(r)||paymentLink(data,r)==='Review mismatch').length,
  }
}
function receiptsSelected(data: ReportInput, filters: ReportFilters, applyMethod: boolean) {
  return data.payments.filter(r=>r.paymentDate<=data.today&&inRange(r.paymentDate,filters)&&matchesEntity(r,filters)&&
    (!applyMethod||filters.paymentMethod===allEntities||(r.paymentMethod??'Unavailable')===filters.paymentMethod))
    .sort((a,b)=>b.paymentDate.localeCompare(a.paymentDate))
}
function collections(data: ReportInput, filters: ReportFilters): ReportView {
  const view = baseView(data,filters,'Collections')
  const schedules = data.schedules.filter(r=>inRange(r.dueDate,filters)&&matchesEntity(r,filters)&&
    (filters.scheduleStatus===allEntities||scheduleStatus(r,data.today)===filters.scheduleStatus)).sort((a,b)=>a.dueDate.localeCompare(b.dueDate))
  const collectible = schedules.filter(validSchedule)
  const due = collectible.filter(r=>r.dueDate<=data.today)
  const overdue = collectible.filter(r=>r.dueDate<data.today)
  const future = collectible.filter(r=>r.dueDate>data.today)
  const dueScheduled = sum(due,r=>cents(r.scheduledAmount))
  const dueCredit = sum(due,r=>cents(r.creditedAmount))
  const receipts = receiptsSelected(data,filters,true)
  const totals = receiptMetrics(data,receipts)
  view.scope = entityScope(data,filters) + ' · Schedule: ' + filters.scheduleStatus + ' · Method: ' + filters.paymentMethod
  view.metrics = [
    money('Due scheduled',dueScheduled,'Selected due-date cohort through today'),
    money('Due recognized credit',dueCredit,'Current credit; includes recognized advances once'),
    percent('Due coverage',pct(dueCredit,dueScheduled),'Not a historical on-time collection rate'),
    money('Overdue balance',sum(overdue,r=>cents(r.remainingAmount))),
    money('Due today remaining',sum(due.filter(r=>r.dueDate===data.today),r=>cents(r.remainingAmount))),
    money('Upcoming balance',sum(future,r=>cents(r.remainingAmount))),
    money('Recorded receipt cash',totals.cash,'Received-date register; not added to ledger cash'),
    money('Ledger-linked receipts',totals.linked),
    money('Unlinked / review receipts',totals.unlinked,'Legacy or source mismatch'),
    money('Regular received',totals.regular),
    money('Advance received',totals.advance),
    money('Penalties received',totals.penalty),
    money('Settlement receipts',totals.settlement),
    count('Receipt discrepancies',totals.mismatches),
  ]
  view.charts = [
    {id:'collection-flow',title:'Monthly Receipt Register',description:'Recorded receipts by received-payment date; unlinked receipts appear separately.',style:'bar',
      series:[{label:'Ledger linked',color:'#178058',values:monthly(totals.recorded,r=>r.paymentDate,r=>paymentLink(data,r)==='Ledger linked'?cents(r.cashReceived):0)},
        {label:'Legacy / review',color:'#94a3b8',values:monthly(totals.recorded,r=>r.paymentDate,r=>paymentLink(data,r)!=='Ledger linked'?cents(r.cashReceived):0)}]},
    {id:'due-coverage',title:'Installment Coverage by Due Month',description:'Current credits against selected due schedules (paid or remaining); excludes cancelled and early-settled rows.',style:'bar',
      series:[{label:'Scheduled',color:'#94a3b8',values:monthly(due,r=>r.dueDate,r=>cents(r.scheduledAmount))},
        {label:'Credited',color:'#178058',values:monthly(due,r=>r.dueDate,r=>cents(r.creditedAmount))}]},
  ]
  view.tables = [scheduleTable(schedules,data.today,borrowerMap(data)),receiptTable(data,receipts,borrowerMap(data))]
  view.notes.push('The schedule status filter affects only installments. The payment method filter affects only the receipt register.',
    'Received payments, scheduled amounts, and advance recognition are different measures. Do not add them together. Cancelled and early-settled installments are excluded from coverage totals.',
    'Zero scheduled due amount gives N/A coverage. Ratios are not clamped, so any source inconsistency remains visible.')
  return view
}
function profit(data: ReportInput, filters: ReportFilters): ReportView {
  const view = baseView(data,filters,'Interest & Profit')
  const f=financialPeriod(data,filters)
  const s=f.movement
  const c=f.current
  view.metrics=[
    money('Recognized interest',s.interestRecognized,'Selected period'),
    money('Penalties received',s.penaltyReceived),
    money('Actual profit',s.actualProfit,'Selected period'),
    money('Undistributed actual profit',f.closing.undistributedProfit,'Through '+f.cutoff),
    money('Current actual profit',c.actualProfit,'Lifetime known session through today'),
    money('Remaining planned interest',data.futureInterest,'Current released new loans only'),
    money('Current projected profit',c.projectedProfit,'Current actual plus remaining planned interest'),
    money('Profit withdrawals',s.profitWithdrawn,'Not an operating expense'),
    money('Principal waived',null,'Waiver records not implemented'),
    money('Interest waived',null,'Waiver records not implemented'),
  ]
  view.charts=[profitChart(f.periodRows)]
  view.tables=[
    table('profit-breakdown','Period Earnings and Deductions','Signed net components include corrections. Capital and loan principal are not earnings.',
      [t('Component',2),m('Amount')],
      [['Recognized interest',s.interestRecognized],['Penalties received',s.penaltyReceived],['Expenses',-s.expense],['Salaries',-s.salary],
        ['Confirmed missing funds',-s.missingLoss],['Recovered missing funds',s.missingRecovered],['Actual profit',s.actualProfit],
        ['Profit withdrawals',-s.profitWithdrawn],['Undistributed profit movement',s.undistributedProfit],
        ['Principal recovered (not profit)',s.principalRecovered],['Advance cash received (not profit)',s.advanceReceived],
        ['Advance recognized (not new cash)',s.advanceRecognized],['Unclassified credits (not profit)',s.unclassifiedCredit]]),
    table('profit-postings','Profit-Related Postings','Effective dated earnings, deductions and profit withdrawals, including signed reversals.',
      [t('Transaction'),t('Effective date'),t('Type'),t('Component'),m('Signed amount'),t('Category / recipient',1.5)],
      f.periodRows.flatMap(r=>r.components.filter(c=>['interestRecognized','penaltyReceived','expense','salary','missingLoss','missingRecovered','profitWithdrawn'].includes(c.kind)).map(c=>[r.reference,r.effectiveDate,r.kind,c.kind,c.amount,r.category??r.recipient??'']))),
  ]
  view.notes.push('Actual profit = recognized interest + penalties − expenses − salaries − confirmed loss + recoveries.',
    'Undistributed profit = actual profit minus profit withdrawals. Projected profit is a current estimate: session actual profit plus remaining verified planned interest; no unverified legacy interest, waiver estimates, or future expense assumptions are invented.',
    'Waivers and early settlements require their original approved workflow and are shown as unavailable rather than zero.')
  return view
}
function borrowersReport(data: ReportInput, filters: ReportFilters): ReportView {
  const view = baseView(data,filters,'Borrowers')
  const names = borrowerMap(data)
  const known = new Map(data.borrowers.map(b=>[b.borrowerCode,b]))
  const received=receiptsSelected(data,filters,false)
  const selectedLoans=data.loans.filter(r=>matchesEntity(r,filters))
  const selectedCodes=new Set([...known.keys(),...selectedLoans.map(r=>r.borrowerCode),...received.map(r=>r.borrowerCode)])
  const codes=[...selectedCodes].filter(code=>(filters.borrowerCode===allEntities||code===filters.borrowerCode)&&
    (filters.loanCode===allEntities||selectedLoans.some(r=>r.borrowerCode===code)||received.some(r=>r.borrowerCode===code)))
    .sort((a,b)=>(names.get(a)??a).localeCompare(names.get(b)??b,'en-PH'))
  const activeLoans=selectedLoans.filter(active)
  const released=selectedLoans.filter(isReleased)
  const totals=receiptMetrics(data,received)
  view.scope=entityScope(data,filters)
  view.metrics=[
    count('Borrowers',codes.length,'Includes active and archived directory records'),
    count('With active loans',new Set(activeLoans.map(r=>r.borrowerCode)).size),
    count('Released accounts',released.length),
    money('Principal released',sum(released,r=>cents(r.principal)),'Lifetime current accounts'),
    money('Current outstanding',sum(activeLoans,r=>cents(r.outstandingReceivables))),
    money('Current unapplied advance',sum(activeLoans,r=>cents(r.advanceBalance))),
    money('Period received payments',totals.cash,'Received-date register'),
    money('Period ledger-linked receipts',totals.linked),
  ]
  view.tables=[
    table('borrower-summary','Borrower Summary','Current portfolio of selected borrowers; receipt totals are limited to selected received-payment dates.',
      [t('Borrower code'),t('Borrower',1.7),t('Directory status'),n('Released loans'),n('Active loans'),m('Released principal'),m('Recognized credit'),
        m('Outstanding'),m('Unapplied advance'),m('Period receipts'),m('Unlinked / review receipts')],
      codes.map(code=>{
        const own=released.filter(r=>r.borrowerCode===code)
        const open=own.filter(active)
        const payments=receiptMetrics(data,received.filter(r=>r.borrowerCode===code))
        return [code,names.get(code)??code,known.get(code)?.status??'Directory record missing',own.length,open.length,
          sum(own,r=>cents(r.principal)),sum(own,r=>cents(r.totalLoanPayments)),sum(open,r=>cents(r.outstandingReceivables)),
          sum(open,r=>cents(r.advanceBalance)),payments.cash,payments.unlinked]
      })),
    loanTable(selectedLoans,names,'borrower-loan-detail','Borrower Loan Statement — Current Accounts'),loanScheduleSummary(selectedLoans),
    receiptTable(data,received,names),
  ]
  view.notes.push('The date range selects receipts only; current account balances and lifetime released principal do not change when a receipt-date filter changes.',
    'Select one borrower and optionally one account to preview and export an individual statement. Archived borrowers remain available. No address, contact or ID documents are exported.',
    'A statement based on legacy or incomplete account data remains a demonstration, not an official historical balance certificate.')
  return view
}

export function buildReport(data: ReportInput, filters: ReportFilters, tab: ReportTab): ReportView {
  assertRange(filters)
  if (!isoDate(data.today)) throw new Error('Invalid report date.')
  switch(tab) {
    case 'Overview': return overview(data,filters)
    case 'Loans': return loansReport(data,filters)
    case 'Collections': return collections(data,filters)
    case 'Interest & Profit': return profit(data,filters)
    case 'Borrowers': return borrowersReport(data,filters)
  }
}
export function buildBusinessReports(data: ReportInput, filters: ReportFilters): ReportView[] {
  const all=businessFilters({from:filters.from,to:filters.to})
  return reportTabs.map(tab=>buildReport(data,all,tab))
}
