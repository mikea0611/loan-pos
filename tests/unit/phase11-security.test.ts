import { describe, expect, it, vi } from 'vitest'
import { canonicalArgs, createLiveApi, csvCell, csvText, getIntent, intentKey, parseReview, type StorageLike, type Review } from '../../src/features/database/live/live-api'
import { excelMoney } from '../../src/features/database/integration/live-export'
import { borrowerDirectory, borrowerSummary, schedules, ledgerPeriod } from '../../src/features/database/integration/live-model'
import { fixture, OWNER, LOAN, BORROWER } from '../fixtures/phase10-snapshot'

const request='a1100000-0000-4000-8000-000000000010'
const review:Review={token:'a'.repeat(32),revision:'1',before:{},after:{},effect:{},replayed:false}
function storage():StorageLike {
  const data=new Map<string,string>()
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>{data.set(key,value)},removeItem:key=>{data.delete(key)}}
}

describe('Phase 11 fail-closed request boundary',()=>{
  it('rejects malformed request identifier before review transport',async()=>{
    const transport=vi.fn(async()=>({data:review,error:null}))
    await expect(createLiveApi(transport).review('record_payment',{},'bad')).rejects.toThrow('Invalid request identifier')
    expect(transport).not.toHaveBeenCalled()
  })
  it('rejects malformed request identifier before commit transport',async()=>{
    const transport=vi.fn(async()=>({data:request,error:null}))
    await expect(createLiveApi(transport).commit('record_payment',{},'bad',review,true)).rejects.toThrow('Invalid request identifier')
    expect(transport).not.toHaveBeenCalled()
  })
  it('does not accept a truthy string as confirmation',async()=>{
    const transport=vi.fn(async()=>({data:request,error:null}))
    await expect(createLiveApi(transport).commit('record_payment',{},request,review,'true' as unknown as boolean)).rejects.toThrow('Explicit confirmation')
    expect(transport).not.toHaveBeenCalled()
  })
  it('rejects a malformed result instead of treating it as a successful save',async()=>{
    await expect(createLiveApi(async()=>({data:'-'.repeat(36),error:null})).commit('record_payment',{},request,review,true)).rejects.toThrow('No database record identifier')
  })
  it('rejects an invalid review token before commit transport',async()=>{
    const transport=vi.fn(async()=>({data:request,error:null}))
    await expect(createLiveApi(transport).commit('record_payment',{},request,{...review,token:'invalid'},true)).rejects.toThrow('Invalid review')
    expect(transport).not.toHaveBeenCalled()
  })
  it.each(['allocations','advance_reservations','settlement_allocations','adjustment_items'])('rejects invalid %s in financial review',field=>{
    expect(()=>parseReview({...review,effect:{[field]:[null]}})).toThrow('Invalid review allocation')
    expect(()=>parseReview({...review,effect:{[field]:{}}})).toThrow('Invalid review allocation')
  })
  it('does not replace a corrupted unresolved request ID',()=>{
    const s=storage();s.setItem('test','corrupted')
    expect(()=>getIntent(s,'test',()=>request)).toThrow('Stored transaction identifier')
    expect(s.getItem('test')).toBe('corrupted')
  })
  it('does not persist invalid generated request IDs',()=>{
    const s=storage()
    expect(()=>getIntent(s,'test',()=>'-'.repeat(36))).toThrow('valid transaction identifier')
    expect(s.getItem('test')).toBeNull()
  })
  it('fails closed if durable storage refuses to persist',()=>{
    const s:StorageLike={getItem:()=>null,setItem:()=>undefined,removeItem:()=>undefined}
    expect(()=>getIntent(s,'test',()=>request)).toThrow('Could not persist')
  })
  it('keeps an existing Phase 10 request key compatible',async()=>{
    const args={loan:LOAN,breakdown:[{label:'Cash',amount:'100.00'}],date:'2026-12-29'}
    const original=JSON.stringify(Object.fromEntries(Object.entries(args).sort(([a],[b])=>a.localeCompare(b))))
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([OWNER,'cash_count',original])))
    const previous='loan-pos-local-v8:'+Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
    expect(canonicalArgs(args)).toBe(original)
    expect(await intentKey(OWNER,'cash_count',args)).toBe(previous)
    const s=storage();s.setItem(previous,request)
    expect(getIntent(s,previous,()=>{throw new Error('must not allocate new retry ID')})).toBe(request)
  })
})

describe('Spreadsheet export safety',()=>{
  it.each(['=SUM(A1:A2)',' +1+1','\t=1+1','\r@SUM(A1)','\uFEFF-1+1','\u0000=1+1','\u007f+1+1'])('neutralizes formula-like cell %j',value=>{
    expect(csvCell(value)).toBe('"\''+value+'"')
  })
  it('retains exact signed numeric values',()=>expect(csvCell('-123.45')).toBe('"-123.45"'))
  it('escapes quotes and comma delimiters in text',()=>expect(csvCell('A,"B"')).toBe('"A,""B"""'))
  it('uses selected columns and neutralizes both headings and cells',()=>{
    expect(csvText([{key:'name',label:'=Heading'}],[{name:'=1+1',private_note:'not exported'}])).toBe('\uFEFF"\'=Heading"\r\n"\'=1+1"')
  })
  it('uses numeric cells for normal money',()=>expect(excelMoney('123456789012.34')).toBe(123456789012.34))
  it('keeps large decimal text rather than losing precision in Excel',()=>expect(excelMoney('12345678901234.56')).toBe('12345678901234.56'))
  it('does not convert missing or formula-like values into numeric cells',()=>{
    expect(excelMoney(undefined)).toBe('—')
    expect(excelMoney('=1+1')).toBe('=1+1')
  })
})

describe('Indexed projections preserve the existing dashboard values',()=>{
  it('does not count pending or archived loans in outstanding directory debt',()=>{
    const s=fixture()
    expect(borrowerSummary(s)).toMatchObject({withActiveLoans:1,archivedBorrowers:1})
    expect(borrowerDirectory(s).find(b=>b.id===BORROWER)).toMatchObject({active_count:1,loan_count:1,outstanding:'850.00'})
  })
  it('retains borrower names, dates and exact balances when indexing schedules',()=>{
    const s=fixture();const original=JSON.stringify(s)
    expect(schedules(s)[0]).toMatchObject({borrower_name:'Fictional Owner Test Borrower',loan_reference:'LN-TEST-1',remaining_amount:'300.00'})
    expect(JSON.stringify(s)).toBe(original)
  })
  it('returns the expected results for 5000 independent borrowers and schedules',()=>{
    const s=fixture()
    const loan=s.loans[0],borrower=s.borrowers[0],balance=s.lp_loan_balances[0],installment=s.installments[0]
    s.borrowers=[];s.loans=[];s.installments=[];s.lp_loan_balances=[]
    for(let i=0;i<5000;i++){
      s.borrowers.push({...borrower,id:'b'+i,full_name:'Fictional QA '+i})
      s.loans.push({...loan,id:'l'+i,borrower_id:'b'+i,reference:'LN-QA-'+i})
      s.lp_loan_balances.push({...balance,id:'l'+i,borrower_id:'b'+i})
      s.installments.push({...installment,id:'i'+i,loan_id:'l'+i})
    }
    expect(borrowerSummary(s).withActiveLoans).toBe(5000)
    expect(borrowerDirectory(s)[4999].outstanding).toBe('850.00')
    expect(schedules(s)[4999].borrower_name).toBe('Fictional QA 4999')
  })
  it('only subtracts reversals of receipts from collections',()=>{
    const s=fixture()
    s.financial_transactions.push({id:'reverse-capital',kind:'reversal',effective_date:s.today,cash_delta:'-10000.00',reverses_id:'capital'})
    expect(ledgerPeriod(s,['','']).collections).toBe(40000n)
  })
})
