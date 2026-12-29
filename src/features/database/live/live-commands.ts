import { display, validateAmount, type Args, type Row, type Snapshot, type TableName } from './live-api'
import { validateBusinessDate } from '../api/loan-pos-api'

export type Module = 'Overview' | 'Borrowers' | 'Loans' | 'Collections' | 'Payments' | 'Capital & Cash Flow' | 'Reconciliation' | 'Reports' | 'Settings'
export interface Option { value: string; label: string }
type Values = Record<string,string>
export interface Field {
  key: string; label: string; kind?: 'text'|'textarea'|'date'|'money'|'integer'|'boolean'|'select'|'breakdown'
  options?: Option[]; initial?: string; required?: boolean; positive?: boolean; when?: (values: Values) => boolean
}
export interface Command { name:string; label:string; fields:Field[]; note?:string }
const option = (value:string,label = value):Option => ({value,label})
const select = (key:string,label:string,options:Option[],required=true,initial=''):Field => ({key,label,kind:'select',options,required,initial})
const input = (key:string,label:string,required=false,initial=''):Field => ({key,label,required,initial})
const date = (key:string,label:string,initial=''):Field => ({key,label,kind:'date',required:true,initial})
const money = (key:string,label:string,positive=false,initial='0'):Field => ({key,label,kind:'money',required:true,positive,initial})
const bool = (key:string,label:string,initial=false):Field => ({key,label,kind:'boolean',initial:String(initial)})
const integer = (key:string,label:string,initial:string):Field => ({key,label,kind:'integer',required:true,initial})
const notes = (key:string,label:string,required=false):Field => ({key,label,kind:'textarea',required})
const ref = (rows:Row[],name='reference'):Option[] => rows.map(row => option(String(row.id),display(row[name]) + (row.full_name ? ' — '+row.full_name : '')))
const active = (s:Snapshot) => s.borrowers.filter(r=>r.status==='active')
const released = (s:Snapshot) => s.loans.filter(r=>r.status==='active')
const setting = (s:Snapshot,key:string) => s.settings.find(r=>r.key===key)?.value
const when = (field:Field,predicate:(v:Values)=>boolean):Field => ({...field,when:predicate})
const commonBorrower = [input('name','Full name',true),input('contact','Contact number'),notes('address','Address'),notes('remarks','Remarks'),bool('duplicate_reviewed','I reviewed similar existing borrowers')]
export function commands(module:Module,s:Snapshot):Command[] {
  const borrower = select('borrower','Borrower',ref(active(s)))
  const loan = select('loan','Released loan',ref(released(s)))
  const pending = select('loan','Pending loan',ref(s.loans.filter(r=>r.status==='pending')))
  const reason = notes('reason','Reason (required for historical dates)')
  const requiredReason = notes('reason','Reason / investigation details',true)
  const method = select('method','Payment method',ref(s.payment_methods.filter(r=>r.active===true),'name'),false)
  const pendingSettlements=s.early_settlements.filter(r=>r.status==='pending')
  const correctionAction=select('action','Adjustment',[option('void','Void erroneous record'),option('correction','Replace incorrect record')],true,'void')
  const isCorrection=(v:Values)=>v.action==='correction'
  const book=bool('book_correction','This is a bookkeeping correction, not an actual cash movement')
  const cashCounts = s.lp_reconciliation_status.filter(r=>['unresolved','partial'].includes(String(r.resolution_status)))
  switch(module) {
    case 'Borrowers': return [
      {name:'register_borrower',label:'Register borrower',fields:commonBorrower},
      {name:'update_borrower',label:'Edit borrower',fields:[borrower,...commonBorrower,requiredReason],note:'Enter the complete replacement contact, address and remarks. Blank optional fields clear them.'},
      {name:'archive_borrower',label:'Archive / restore borrower',fields:[select('borrower','Borrower',ref(s.borrowers)),bool('archive','Archive (No = restore)',true),requiredReason]},
    ]
    case 'Loans': return [
      {name:'create_loan',label:'Create loan draft',fields:[borrower,money('principal','Principal (PHP)',true,''),select('mode','Loan agreement',[option('monthly','Monthly flat interest'),option('custom-weekly','Custom weekly')],true,'monthly'),when(integer('months','Term in months','3'),v=>v.mode==='monthly'),when(input('rate','Monthly interest (%)',true,String(setting(s,'default_monthly_rate')??10)),v=>v.mode==='monthly'),when(integer('weeks','Term in weeks','12'),v=>v.mode==='custom-weekly'),when(money('custom_interest','Agreed interest (PHP)'),v=>v.mode==='custom-weekly'),date('release','Proposed release date',s.today),date('first_due','First due date'),notes('remarks','Remarks')]},
      {name:'release_loan',label:'Release approved loan',fields:[pending,date('date','Actual release date',s.today),reason],note:'Release date must match the reviewed draft. Sufficient cash is required; no funding override.'},
      {name:'cancel_loan',label:'Cancel pending loan',fields:[pending,requiredReason]},
      {name:'plan_settlement',label:'Prepare early settlement agreement',fields:[loan,money('principal_waiver','Principal waiver (PHP)'),money('interest_waiver','Interest waiver (PHP)'),requiredReason],note:'Preparing an agreement freezes routine loan payments and recognition. Waivers are not posted until completion.'},
      {name:'complete_settlement',label:'Complete reviewed settlement',fields:[select('settlement','Pending agreement',pendingSettlements.map(r=>option(String(r.id),display(r.reference)+' — Cash required '+display(r.cash_required)))),money('cash','Exact cash actually received (PHP)'),bool('zero_confirmed','Explicitly confirm zero-cash settlement'),when(method,v=>Number(v.cash)>0),when(input('manual_method','Manual payment method',true),v=>Number(v.cash)>0&&!v.method),requiredReason],note:'Pay the exact agreed cash, including any separate penalty. Reserved advance is recognized once, not received again.'},
      {name:'cancel_settlement',label:'Cancel pending settlement agreement',fields:[select('settlement','Pending agreement',ref(pendingSettlements)),requiredReason]},
      {name:'reverse_settlement',label:'Reverse erroneous settlement posting',fields:[select('settlement','Completed agreement',ref(s.early_settlements.filter(r=>r.status==='completed'&&r.completed_effective_date))),book,requiredReason],note:'Book correction only; does not represent returning cash. Dependent counts and unsupported adjustments are blocked.'},
    ]
    case 'Collections': return [
      {name:'assess_penalty',label:'Assess overdue penalty',fields:[select('installment','Overdue unpaid installment',s.installments.filter(r=>String(r.due_date)<s.today && Number(r.remaining_amount)>0 && released(s).some(l=>l.id===r.loan_id)).map(r=>option(String(r.id),display(s.loans.find(l=>l.id===r.loan_id)?.reference)+' · '+display(r.due_date)+' · #'+display(r.sequence_no)))),money('amount','Penalty (PHP)',true,''),requiredReason]},
      {name:'recognize_advances',label:'Recognize eligible advances',fields:[],note:'Recognize eligible reserved credits for all active loans through the current Philippine business date. Creates no additional cash receipt.'},
      {name:'create_reminder',label:'Create manual reminder',fields:[borrower,select('loan','Related released loan (optional)',ref(released(s)),false),select('installment','Related installment (optional)',s.installments.filter(r=>released(s).some(l=>l.id===r.loan_id)).map(r=>option(String(r.id),display(s.loans.find(l=>l.id===r.loan_id)?.reference)+' · '+display(r.due_date))),false),date('date','Reminder date',s.today),input('method','Contact method',true,'SMS'),notes('message','Reminder message',true)],note:'Saves a reminder only. Nothing is sent automatically.'},
      {name:'update_reminder',label:'Update reminder',fields:[select('reminder','Reminder',ref(s.reminders.filter(r=>!['completed','cancelled'].includes(String(r.status))))),select('status','Status',['pending','sent','completed','cancelled'].map(v=>option(v)),true,'sent'),notes('note','Follow-up note')]},
    ]
    case 'Payments': return [
      {name:'record_payment',label:'Record received payment',fields:[loan,date('date','Date received',s.today),money('regular','Regular payment (PHP)'),money('advance','Advance payment (PHP)'),money('penalty','Penalty payment (PHP)'),method,when(input('manual_method','Manual payment method',true),v=>!v.method),input('external_reference','External reference (optional)'),reason,bool('duplicate_reviewed','I reviewed similar existing payments'),bool('confirm_future_advance','Allow reviewed overflow to be classified as advance')],note:'Review displays the database-calculated regular allocations, advance reservations and penalty components. Future payments remain advances until recognition.'},
      {name:'recognize_advances',label:'Recognize eligible advances',fields:[],note:'No new cash inflow. The database uses the original reserved installments and effective due dates.'},
      {name:'adjust_payment',label:'Void, correct or refund ordinary payment',fields:[select('payment','Original payment',ref(s.payments.filter(r=>r.status==='recorded'&&Number(r.settlement_amount??0)===0&&!s.early_settlements.some(x=>x.payment_id===r.id)))),select('action','Adjustment',[option('void','Void erroneous posting'),option('correction','Correct with replacement'),option('refund','Actual full cash refund')],true,'void'),when(book,v=>v.action!=='refund'),when(bool('refund_confirmed','The ENTIRE original cash receipt has actually been returned'),v=>v.action==='refund'),when(money('regular','Corrected regular amount (PHP)'),isCorrection),when(money('advance','Corrected advance amount (PHP)'),isCorrection),when(money('penalty','Corrected penalty amount (PHP)'),isCorrection),when(method,isCorrection),when(input('manual_method','Manual payment method',true),v=>isCorrection(v)&&!v.method),when(input('external_reference','Replacement external reference'),isCorrection),when(bool('duplicate_reviewed','Similar payments reviewed'),isCorrection),when(bool('confirm_future_advance','Allow reviewed overflow as advance'),isCorrection),requiredReason],note:'Only independent latest ordinary payments can be adjusted. Full refund records an actual cash outflow today. Partial refunds and recognized/dependent advances are blocked.'},
    ]
    case 'Capital & Cash Flow': return [
      {name:'record_finance',label:'Record financial transaction',fields:[select('kind','Transaction type',[option('initial_capital','Initial capital'),option('additional_capital','Additional capital'),option('capital_withdrawal','Capital withdrawal'),option('profit_withdrawal','Profit withdrawal'),option('expense','Expense'),option('salary','Salary'),option('missing_funds_recovery','Recover confirmed missing funds')],true,'initial_capital'),date('date','Effective date',s.today),money('amount','Amount (PHP)',true,''),notes('description','Description',true),reason,when(select('category','Expense category',ref(s.expense_categories.filter(r=>r.active===true),'name')),v=>v.kind==='expense'),when(input('recipient','Salary recipient',true),v=>v.kind==='salary'),when(input('salary_period','Salary period'),v=>v.kind==='salary'),when(select('loss','Confirmed loss',ref(s.financial_transactions.filter(r=>r.kind==='missing_funds'))),v=>v.kind==='missing_funds_recovery')],note:'Loan disbursements, payment inflows and missing-funds recognition come from their originating workflows only.'},
      {name:'adjust_finance',label:'Reverse or correct manual transaction',fields:[select('transaction','Original manual transaction',ref(s.financial_transactions.filter(r=>r.source_type==='manual'&&['additional_capital','capital_withdrawal','profit_withdrawal','expense','salary'].includes(String(r.kind))&&!s.financial_adjustments.some(a=>a.original_transaction_id===r.id)))),correctionAction,book,when(money('amount','Replacement amount (PHP)',true,''),isCorrection),when(notes('description','Replacement description',true),isCorrection),requiredReason],note:'Retains the original date, category and recipient. Independent manual transactions only; source-linked and initial capital corrections are blocked.'},
    ]
    case 'Reconciliation': return [
      {name:'cash_count',label:'Record cash count',fields:[date('date','Count date',s.today),money('actual','Actual cash counted (PHP)',false,''),{key:'breakdown',label:'Optional breakdown: one label | amount per line',kind:'breakdown'},select('related','Related unresolved count',ref(cashCounts),false),reason]},
      {name:'resolve_count',label:'Resolve investigated discrepancy',fields:[select('count','Original unresolved count',ref(cashCounts)),money('amount','Verified resolution amount (PHP)',true,''),requiredReason],note:'Confirm only after investigation. Shortages create missing-funds losses; verified excess is not profit.'},
      {name:'adjust_count',label:'Void or correct independent cash count',fields:[select('count','Original recorded count',ref(s.lp_reconciliation_status.filter(r=>r.status==='recorded'&&!r.related_count_id&&!s.reconciliation_resolutions.some(x=>x.reconciliation_id===r.id)))),correctionAction,when(money('actual','Corrected actual cash (PHP)',false,''),isCorrection),when({key:'breakdown',label:'Optional corrected breakdown: label | amount per line',kind:'breakdown'},isCorrection),requiredReason],note:'Keeps the original snapshot. Counts with resolutions, links or subsequent counts require a separate investigation.'},
    ]
    case 'Settings': {
      const preferences=s.notification_preferences[0]??{}
      return [
        {name:'change_setting',label:'Update editable setting',fields:[select('key','Setting',[option('date_format','Date format'),option('default_monthly_rate','Default monthly rate'),option('allow_manual_method','Allow manual payment method')],true,'default_monthly_rate'),input('value','New value',true),notes('reason','Change reason')],note:'Use a numeric rate, true/false, or one of MMM D, YYYY; DD/MM/YYYY; MM/DD/YYYY; YYYY-MM-DD. Currency and timezone are fixed.'},
        {name:'payment_method',label:'Add / activate / deactivate method',fields:[select('method','Existing method (blank = add)',ref(s.payment_methods,'name'),false),input('name','Method name (existing name must match exactly)',true),bool('active','Enabled',true)]},
        {name:'expense_category',label:'Add expense category',fields:[input('name','Category name',true)]},
        {name:'notification_preferences',label:'Save notification preferences',fields:[...['enabled','due_today','upcoming','overdue','reminders','financial','reconciliation'].map(k=>bool(k,k.replace(/_/g,' '),preferences[k]===true)),integer('lead_days','Upcoming reminder lead days',String(preferences.lead_days??3))],note:'Preferences persist; automatic delivery and notification generation are not enabled.'},
      ]
    }
    default: return []
  }
}
export function initialValues(command:Command):Values { return Object.fromEntries(command.fields.map(f=>[f.key,f.initial??''])) }
export function buildArgs(command:Command,values:Values):Args {
  const args:Args={}
  for(const field of command.fields) {
    if(field.when && !field.when(values)) { args[field.key]=null;continue }
    const raw=(values[field.key]??'').trim()
    if(field.required && !raw) throw new Error(field.label+' is required.')
    if(field.kind==='boolean') args[field.key]=raw==='true'
    else if(field.kind==='money') args[field.key]=validateAmount(raw,field.positive)
    else if(field.kind==='date') args[field.key]=validateBusinessDate(raw)
    else if(field.kind==='integer') {
      const number=Number(raw)
      if(!/^\d+$/.test(raw)||!Number.isSafeInteger(number)) throw new Error(field.label+' must be a whole number.')
      args[field.key]=number
    } else if(field.kind==='breakdown') {
      args[field.key]=raw?raw.split(/\r?\n/).map(line=>{
        const [label,amount,...extra]=line.split('|').map(v=>v.trim())
        if(!label||!amount||extra.length) throw new Error('Use label | amount on each breakdown line.')
        return {label,amount:validateAmount(amount)}
      }):[]
    } else if(field.kind==='select') {
      if(raw&&!field.options?.some(o=>o.value===raw)) throw new Error('Select a valid '+field.label+'.')
      args[field.key]=raw||null
    } else args[field.key]=raw||null
  }
  if(command.name==='create_loan') {
    if(args.mode==='monthly' && !/^\d{1,6}(\.\d{1,4})?$/.test(String(args.rate))) throw new Error('Invalid monthly rate.')
    if(args.mode==='monthly' && (Number(args.months)<1||Number(args.months)>1300)) throw new Error('Invalid monthly term.')
    if(args.mode==='custom-weekly' && (Number(args.weeks)<1||Number(args.weeks)>5200)) throw new Error('Invalid weekly term.')
    if(String(args.first_due)<=String(args.release)) throw new Error('First due date must follow release date.')
  }
  if(command.name==='change_setting') {
    const v=String(args.value)
    if(args.key==='default_monthly_rate') {
      if(!/^\d{1,6}(\.\d{1,4})?$/.test(v)) throw new Error('Invalid rate.')
      args.value=Number(v)
    }
    if(args.key==='allow_manual_method') {
      if(v!=='true'&&v!=='false') throw new Error('Enter true or false.')
      args.value=v==='true'
    }
  }
  if(command.name==='complete_settlement' && args.cash==='0.00' && args.zero_confirmed!==true) throw new Error('Explicit zero-cash confirmation required.')
  if(['reverse_settlement','adjust_finance'].includes(command.name)&&args.book_correction!==true) throw new Error('Confirm the accounting correction.')
  if(command.name==='adjust_payment' && (args.action==='refund'?args.refund_confirmed!==true:args.book_correction!==true)) throw new Error('Confirm the selected adjustment type.')
  return args
}

export interface Column { key:string;label:string; money?:boolean; link?:TableName }
export interface Section { table:TableName; title:string; columns:Column[] }
const c=(key:string,label:string,money=false,link?:TableName):Column=>({key,label,money,link})
const id=(key:string,label:string,link:TableName)=>c(key,label,false,link)
const tables:Record<Module,Section[]> = {
  Overview: [
    {table:'lp_loan_balances',title:'Loan accounts',columns:[c('reference','Loan'),id('borrower_id','Borrower','borrowers'),c('display_status','Status'),c('loan_balance','Outstanding',true),c('unrecognized_advance','Advance',true)]},
  ],
  Borrowers:[{table:'borrowers',title:'Borrower directory',columns:[c('reference','Reference'),c('full_name','Name'),c('contact_number','Contact'),c('address','Address'),c('status','Status'),c('remarks','Remarks')]}],
  Loans:[{table:'lp_loan_balances',title:'Loan accounts',columns:[c('reference','Loan'),id('borrower_id','Borrower','borrowers'),c('display_status','Status'),c('principal','Principal',true),c('agreed_interest','Interest',true),c('agreed_payable','Payable',true),c('loan_balance','Outstanding',true),c('release_date','Released'),c('first_due_date','First due'),c('maturity_date','Maturity')]},
    {table:'installments',title:'Installment schedules (including pending drafts)',columns:[id('loan_id','Loan','loans'),c('sequence_no','No.'),c('due_date','Due'),c('principal_due','Principal',true),c('interest_due','Interest',true),c('scheduled_amount','Scheduled',true),c('remaining_amount','Remaining',true)]},
    {table:'early_settlements',title:'Early settlement agreements',columns:[c('reference','Settlement'),id('loan_id','Loan','loans'),c('settlement_date','Agreement date'),c('principal_waiver','Principal waived',true),c('interest_waiver','Interest waived',true),c('advance_applied','Advance applied',true),c('penalty_due','Penalty',true),c('cash_required','Cash required',true),c('status','Status')]},
    {table:'settlement_adjustments',title:'Settlement reversal history',columns:[id('settlement_id','Settlement','early_settlements'),c('effective_date','Effective'),c('reason','Reason')]},
    {table:'settlement_items',title:'Settlement installment breakdown (historical)',columns:[id('settlement_id','Settlement','early_settlements'),id('installment_id','Due','installments'),c('principal_waived','Principal waived',true),c('interest_waived','Interest waived',true),c('principal_paid','Principal paid',true),c('interest_paid','Interest paid',true),c('penalty_paid','Penalty paid',true)]}],
  Collections:[{table:'installments',title:'Released loan installments',columns:[id('loan_id','Loan','loans'),c('due_date','Due date'),c('scheduled_amount','Scheduled',true),c('remaining_amount','Remaining',true),c('penalty_assessed','Penalty assessed',true),c('penalty_paid','Penalty paid',true)]},
    {table:'reminders',title:'Manual reminders',columns:[c('reference','Reference'),id('borrower_id','Borrower','borrowers'),c('reminder_date','Date'),c('method','Method'),c('message','Message'),c('status','Status'),c('follow_up_notes','Follow-up notes')]}],
  Payments:[{table:'payments',title:'Received payments',columns:[c('reference','Payment'),id('loan_id','Loan','loans'),c('payment_date','Date'),c('regular_amount','Regular',true),c('advance_amount','Advance',true),c('penalty_amount','Penalty',true),c('settlement_amount','Settlement',true),c('total_received','Received',true),c('method_label','Method'),c('status','Status')]},
    {table:'payment_receipts',title:'Receipt issuance history',columns:[c('reference','Receipt'),id('payment_id','Payment','payments'),c('status','Status'),c('issued_at','Issued')]},
    {table:'payment_allocations',title:'Regular and penalty allocations',columns:[id('payment_id','Payment','payments'),id('loan_id','Loan','loans'),id('installment_id','Due','installments'),c('principal_amount','Principal',true),c('interest_amount','Interest',true),c('penalty_amount','Penalty',true)]},
    {table:'advance_allocations',title:'Original advance reservations',columns:[id('payment_id','Payment','payments'),id('loan_id','Loan','loans'),id('installment_id','Due','installments'),c('amount','Reserved',true)]},
    {table:'advance_recognitions',title:'Advance recognition history',columns:[id('loan_id','Loan','loans'),c('effective_date','Effective'),c('principal_amount','Principal',true),c('interest_amount','Interest',true),c('recognized_amount','Recognized',true)]},
    {table:'settlement_advance_recognitions',title:'Settlement advance recognition history',columns:[id('settlement_id','Settlement','early_settlements'),id('installment_id','Due','installments'),c('effective_date','Effective'),c('principal_amount','Principal',true),c('interest_amount','Interest',true)]},
    {table:'payment_adjustments',title:'Payment adjustment and refund history',columns:[id('payment_id','Original','payments'),id('replacement_payment_id','Replacement','payments'),c('adjustment_type','Action'),c('effective_date','Effective'),c('actual_refund','Actual cash refunded',true),c('reason','Reason')]}],
  'Capital & Cash Flow':[{table:'financial_transactions',title:'Cash movement ledger',columns:[c('reference','Reference'),c('effective_date','Effective date'),c('kind','Type'),c('description','Description'),c('cash_delta','Cash movement',true),c('source_type','Source')]},
    {table:'financial_transaction_items',title:'Ledger components',columns:[id('transaction_id','Transaction','financial_transactions'),c('component','Component'),c('amount','Amount',true)]},
    {table:'financial_adjustments',title:'Manual financial adjustment history',columns:[id('original_transaction_id','Original','financial_transactions'),id('reversal_transaction_id','Reversal','financial_transactions'),id('replacement_transaction_id','Replacement','financial_transactions'),c('reason','Reason')]}],
  Reconciliation:[{table:'lp_reconciliation_status',title:'Cash count history',columns:[c('reference','Reference'),c('count_date','Date'),c('expected_cash','Original expected',true),c('actual_cash','Counted',true),c('discrepancy','Discrepancy',true),c('recalculated_expected_cash','Recalculated',true),c('remaining_discrepancy','Unresolved',true),c('resolution_status','Status')]},
    {table:'reconciliation_resolutions',title:'Resolution history',columns:[id('reconciliation_id','Count','lp_reconciliation_status'),c('resolution_type','Type'),c('effective_date','Effective'),c('amount','Amount',true),c('reason','Reason')]},
    {table:'reconciliation_adjustments',title:'Cash count adjustment history',columns:[id('reconciliation_id','Original','lp_reconciliation_status'),id('replacement_id','Replacement','lp_reconciliation_status'),c('action','Action'),c('reason','Reason')]}],
  Reports:[{table:'lp_source_checks',title:'Source-to-ledger consistency',columns:[c('reference','Source'),c('source_type','Type'),c('expected_cash','Expected',true),c('ledger_cash','Posted',true),c('regular_difference','Regular difference',true),c('advance_difference','Advance difference',true),c('penalty_difference','Penalty difference',true)]},
    {table:'lp_financial_summary',title:'Financial report (all-time as of today)',columns:[c('lifetime_invested','Invested',true),c('expected_cash','Cash',true),c('principal_recovered','Principal recovered',true),c('outstanding_principal','Outstanding principal',true),c('actual_profit','Actual profit',true),c('projected_profit','Projected profit',true),c('undistributed_profit','Undistributed',true),c('consistency_difference','Consistency difference',true)]}],
  Settings:[{table:'settings',title:'General and loan settings',columns:[c('key','Setting'),c('value','Value'),c('updated_at','Updated')]},
    {table:'payment_methods',title:'Payment methods',columns:[c('name','Method'),c('active','Enabled')]},
    {table:'expense_categories',title:'Expense categories',columns:[c('name','Category'),c('active','Enabled')]},
    {table:'activity_logs',title:'Database activity history',columns:[c('reference','Reference'),c('created_at','Recorded'),c('action','Action'),c('entity_type','Entity'),c('detail','Detail')]}],
}
export const sections = (module:Module) => tables[module]
