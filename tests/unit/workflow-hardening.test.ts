import { describe, expect, it } from 'vitest'
import { parseSnapshot, tableNames } from '../../src/features/database/live/live-api'
import { buildArgs, commands, initialValues, sections, type Module } from '../../src/features/database/live/live-commands'

const id='99000000-0000-4000-8000-000000000001'
const second='99000000-0000-4000-8000-000000000002'
const snapshot=()=>parseSnapshot({
  ...Object.fromEntries(tableNames.map(t=>[t,[]])),
  today:'2026-12-29',revision:'2026-12-29:0',lp_financial_summary:[{expected_cash:'1000.00'}],
  borrowers:[{id,status:'active',reference:'BR-0001'}],loans:[{id,status:'active',reference:'LN-0001'}],
  payment_methods:[{id,name:'Cash',active:true}],
  early_settlements:[{id,reference:'STL-0001',status:'pending',cash_required:'100.00'},{id:second,reference:'STL-0002',status:'completed',completed_effective_date:'2026-12-29',payment_id:second}],
  payments:[{id,reference:'PAY-0001',status:'recorded',settlement_amount:'0.00'},{id:second,reference:'PAY-0002',status:'recorded',settlement_amount:'100.00'}],
  financial_transactions:[{id,reference:'TXN-0001',source_type:'manual',kind:'expense'},{id:second,source_type:'loan',kind:'loan_disbursement'}],
  lp_reconciliation_status:[{id,reference:'REC-0001',status:'recorded',related_count_id:null},{id:second,status:'voided'}],
})
function action(module:Module,name:string) {
  const command=commands(module,snapshot()).find(c=>c.name===name)
  if(!command)throw new Error('Action unavailable: '+name)
  return command
}
describe('Phase 9 form and history contracts',()=>{
  it('exposes all seven guarded operations',()=>{
    const names=(['Loans','Payments','Capital & Cash Flow','Reconciliation'] as Module[]).flatMap(m=>commands(m,snapshot()).map(c=>c.name))
    for(const name of ['plan_settlement','complete_settlement','cancel_settlement','reverse_settlement','adjust_payment','adjust_finance','adjust_count'])expect(names.includes(name)).toBe(true)
  })
  it('builds exact centavo waivers',()=>{
    const c=action('Loans','plan_settlement')
    expect(buildArgs(c,{...initialValues(c),loan:id,principal_waiver:'20.1',interest_waiver:'0.25',reason:'Agreed'})).toMatchObject({principal_waiver:'20.10',interest_waiver:'0.25'})
  })
  it('rejects sub-centavo waiver',()=>{
    const c=action('Loans','plan_settlement')
    expect(()=>buildArgs(c,{...initialValues(c),loan:id,principal_waiver:'0.001',reason:'Agreed'})).toThrow()
  })
  it('requires settlement reason',()=>{
    const c=action('Loans','plan_settlement')
    expect(()=>buildArgs(c,{...initialValues(c),loan:id})).toThrow()
  })
  it('selects only pending settlements for completion',()=>{
    const c=action('Loans','complete_settlement')
    expect(c.fields.find(f=>f.key==='settlement')?.options?.map(o=>o.value)).toEqual([id])
  })
  it('rejects unconfirmed zero-cash completion',()=>{
    const c=action('Loans','complete_settlement')
    expect(()=>buildArgs(c,{...initialValues(c),settlement:id,cash:'0',reason:'Full waiver'})).toThrow()
  })
  it('allows confirmed zero-cash completion without payment method',()=>{
    const c=action('Loans','complete_settlement')
    expect(buildArgs(c,{...initialValues(c),settlement:id,cash:'0',zero_confirmed:'true',reason:'Full waiver'})).toMatchObject({cash:'0.00',zero_confirmed:true,method:null,manual_method:null})
  })
  it('requires method for cash settlement',()=>{
    const c=action('Loans','complete_settlement')
    expect(()=>buildArgs(c,{...initialValues(c),settlement:id,cash:'100',reason:'Received'})).toThrow()
  })
  it('blocks unconfirmed settlement reversal',()=>{
    const c=action('Loans','reverse_settlement')
    expect(()=>buildArgs(c,{...initialValues(c),settlement:second,reason:'Incorrect posting'})).toThrow()
  })
  it('excludes settlement payments from ordinary adjustments',()=>{
    const c=action('Payments','adjust_payment')
    expect(c.fields.find(f=>f.key==='payment')?.options?.map(o=>o.value)).toEqual([id])
  })
  it('requires full actual cash refund confirmation',()=>{
    const c=action('Payments','adjust_payment')
    expect(()=>buildArgs(c,{...initialValues(c),payment:id,action:'refund',reason:'Cash returned'})).toThrow()
  })
  it('clears correction fields for actual refunds',()=>{
    const c=action('Payments','adjust_payment')
    expect(buildArgs(c,{...initialValues(c),payment:id,action:'refund',refund_confirmed:'true',reason:'Cash returned',regular:'999'})).toMatchObject({action:'refund',regular:null,method:null,book_correction:null,refund_confirmed:true})
  })
  it('validates correction amounts and clears refund confirmation',()=>{
    const c=action('Payments','adjust_payment')
    expect(buildArgs(c,{...initialValues(c),payment:id,action:'correction',book_correction:'true',regular:'80.25',method:id,reason:'Corrected amount'})).toMatchObject({regular:'80.25',advance:'0.00',penalty:'0.00',refund_confirmed:null})
  })
  it('does not allow source-linked finance adjustment',()=>{
    const c=action('Capital & Cash Flow','adjust_finance')
    expect(c.fields.find(f=>f.key==='transaction')?.options?.map(o=>o.value)).toEqual([id])
  })
  it('requires finance correction confirmation',()=>{
    const c=action('Capital & Cash Flow','adjust_finance')
    expect(()=>buildArgs(c,{...initialValues(c),transaction:id,reason:'Wrong posting'})).toThrow()
  })
  it('builds corrected count breakdown',()=>{
    const c=action('Reconciliation','adjust_count')
    expect(buildArgs(c,{...initialValues(c),count:id,action:'correction',actual:'100',breakdown:'Notes | 80\nCoins | 20',reason:'Recounted'})).toMatchObject({actual:'100.00',breakdown:[{label:'Notes',amount:'80.00'},{label:'Coins',amount:'20.00'}]})
  })
  it('requires new snapshot tables',()=>{
    expect(()=>parseSnapshot({...snapshot(),payment_adjustments:undefined})).toThrow()
  })
  it('shows adjustment histories and settlement acknowledgments',()=>{
    expect(sections('Loans').some(s=>s.table==='early_settlements')).toBe(true)
    expect(sections('Payments').some(s=>s.table==='payment_adjustments')).toBe(true)
    expect(sections('Capital & Cash Flow').some(s=>s.table==='financial_adjustments')).toBe(true)
    expect(sections('Reconciliation').some(s=>s.table==='reconciliation_adjustments')).toBe(true)
  })
})
