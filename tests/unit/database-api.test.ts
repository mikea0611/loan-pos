import { describe, it } from 'vitest'
import assert from 'node:assert/strict'
import { createLoanPosApi, validateMoneyInput, validateBusinessDate, newRequestId, LoanPosRpcError } from '../../src/features/database/api/loan-pos-api'

const requestId='81000000-0000-4000-8000-000000000001'
const recordId='82000000-0000-4000-8000-000000000001'
const confirmed={requestId,confirmed:true}
const date='2026-12-29'
function client() {
  const calls: { name: string; args: Record<string,unknown> }[]=[]
  const api=createLoanPosApi(async(name,args)=>{
    calls.push({name,args})
    return {data:name==='lp_is_owner'?true:name==='lp_recognize_due_advances'?2:recordId,error:null}
  })
  return {api,calls}
}
describe('Exact-money database transport',()=>{
  it('normalizes centavo strings without floating point',()=>assert.equal(validateMoneyInput('00012.3'),'12.30'))
  it('accepts maximum NUMERIC(14,2) amount',()=>assert.equal(validateMoneyInput('999999999999.99'),'999999999999.99'))
  it('rejects overprecision, signs and scientific notation',()=>{ for(const v of ['1.001','-1','1e2','Infinity','NaN','1,000','']) assert.throws(()=>validateMoneyInput(v)) })
  it('rejects values exceeding database precision',()=>assert.throws(()=>validateMoneyInput('1000000000000')))
  it('requires positive amount when requested',()=>assert.throws(()=>validateMoneyInput('0',true)))
  it('validates exact dates',()=>{assert.equal(validateBusinessDate(date),date);assert.throws(()=>validateBusinessDate('2026-02-30'))})
  it('creates distinct persistent request identifiers',()=>assert.notEqual(newRequestId(),newRequestId()))
})
describe('Guarded database API',()=>{
  it('checks owner from server response',async()=>assert.equal(await client().api.isOwner(),true))
  it('requires confirmation before making network write',async()=>{const {api,calls}=client();await assert.rejects(()=>api.registerBorrower({...confirmed,confirmed:false,name:'A'}));assert.equal(calls.length,0)})
  it('rejects invalid request identifiers',async()=>{const {api,calls}=client();await assert.rejects(()=>api.registerBorrower({...confirmed,requestId:'bad',name:'A'}));assert.equal(calls.length,0)})
  it('forwards caller UUID unchanged on retry',async()=>{const {api,calls}=client();await api.registerBorrower({...confirmed,name:'A'});await api.registerBorrower({...confirmed,name:'A'});assert.deepEqual(calls[0],calls[1])})
  it('maps nullable borrower fields and duplicate review',async()=>{const {api,calls}=client();await api.registerBorrower({...confirmed,name:'A',duplicateReviewed:true});assert.equal(calls[0].args.p_contact,null);assert.equal(calls[0].args.p_duplicate_reviewed,true)})
  it('maps monthly loan with exact string principal and rate',async()=>{const {api,calls}=client();await api.createLoan({...confirmed,borrowerId:recordId,principal:'10000',term:{mode:'monthly',months:3,monthlyRate:'10.0001'},proposedReleaseDate:date,firstDueDate:'2027-01-05'});assert.equal(calls[0].args.p_principal,'10000.00');assert.equal(calls[0].args.p_rate,'10.0001');assert.equal(calls[0].args.p_weeks,null)})
  it('keeps custom interest separate from monthly rate',async()=>{const {api,calls}=client();await api.createLoan({...confirmed,borrowerId:recordId,principal:'10000',term:{mode:'custom-weekly',weeks:8,interest:'250'},proposedReleaseDate:date,firstDueDate:'2027-01-05'});assert.equal(calls[0].args.p_custom_interest,'250.00');assert.equal(calls[0].args.p_rate,null)})
  it('preserves explicit regular/advance/penalty components',async()=>{const {api,calls}=client();await api.recordPayment({...confirmed,loanId:recordId,date,regular:'1084',advance:'16',penalty:'25',manualMethod:'GCash',externalReference:'proof',confirmFutureAdvance:true});assert.equal(calls[0].name,'lp_record_payment');assert.equal(calls[0].args.p_regular,'1084.00');assert.equal(calls[0].args.p_advance,'16.00');assert.equal(calls[0].args.p_penalty,'25.00');assert.equal(calls[0].args.p_confirm_future_advance,true)})
  it('sends no automatic advance-overflow confirmation',async()=>{const {api,calls}=client();await api.recordPayment({...confirmed,loanId:recordId,date,regular:'100',advance:'0',penalty:'0'});assert.equal(calls[0].args.p_confirm_future_advance,false)})
  it('recognition uses separate idempotent due operation',async()=>{const {api,calls}=client();assert.equal(await api.recognizeDueAdvances(true),2);assert.equal(calls[0].name,'lp_recognize_due_advances')})
  it('sends exact count breakdown',async()=>{const {api,calls}=client();await api.recordCashCount({...confirmed,date,actual:'50.05',breakdown:[{label:'Cash',amount:'50.05'}]});assert.deepEqual(calls[0].args.p_breakdown,[{label:'Cash',amount:'50.05'}])})
  it('preserves server error, without simulating success',async()=>{const api=createLoanPosApi(async()=>({data:null,error:{message:'Owner access required',code:'42501'}}));await assert.rejects(()=>api.isOwner(),e=>e instanceof LoanPosRpcError&&e.code==='42501')})
  it('rejects malformed successful write response',async()=>{const api=createLoanPosApi(async()=>({data:null,error:null}));await assert.rejects(()=>api.registerBorrower({...confirmed,name:'A'}),/record UUID/)})
})
