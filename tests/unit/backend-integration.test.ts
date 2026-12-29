import { describe,it,expect } from 'vitest'
import { canonicalArgs,createLiveApi,csvCell,getIntent,intentKey,parseReview,parseSnapshot,peso,tableNames,validateLocalConfig,type Row,type StorageLike } from '../../src/features/database/live/live-api'
import { buildArgs,commands,initialValues } from '../../src/features/database/live/live-commands'
const request='88000000-0000-4000-8000-000000000001'
const token='a'.repeat(32)
const data={token,revision:'2026-12-29:0',before:{expected_cash:'0'},after:{expected_cash:'100'},effect:{},replayed:false}
function fixture() {
  return parseSnapshot({...Object.fromEntries(tableNames.map(t=>[t,[]])),today:'2026-12-29',revision:'0',lp_financial_summary:[{expected_cash:'0'}],borrowers:[{id:request,reference:'BR-0001',full_name:'Test',status:'active'}],loans:[{id:request,reference:'LN-0001',status:'active'}],payment_methods:[{id:request,name:'Cash',active:true}]})
}
function storage():StorageLike {
  const map=new Map<string,string>()
  return {getItem:key=>map.get(key)??null,setItem:(key,value)=>{map.set(key,value)},removeItem:key=>{map.delete(key)}}
}
describe('Local connection safety',()=>{
  const key='sb_publishable_'+ 'x'.repeat(24)
  it('accepts only local public development configuration',()=>expect(()=>validateLocalConfig('http://127.0.0.1:54321',key,'localhost',true)).not.toThrow())
  it('rejects hosted URL',()=>expect(()=>validateLocalConfig('https://example.supabase.co',key,'localhost',true)).toThrow())
  it('rejects production mode',()=>expect(()=>validateLocalConfig('http://127.0.0.1:54321',key,'localhost',false)).toThrow())
  it('rejects nonlocal browser host',()=>expect(()=>validateLocalConfig('http://127.0.0.1:54321',key,'192.168.0.2',true)).toThrow())
  it('rejects secret keys',()=>expect(()=>validateLocalConfig('http://127.0.0.1:54321','sb_secret_xyz','localhost',true)).toThrow())
  it('rejects service-role JWT',()=>expect(()=>validateLocalConfig('http://127.0.0.1:54321','x.'+btoa('{"role":"service_role"}')+'.x','localhost',true)).toThrow())
  it('accepts anon JWT',()=>expect(()=>validateLocalConfig('http://127.0.0.1:54321','x.'+btoa('{"role":"anon"}')+'.x','localhost',true)).not.toThrow())
})
describe('RPC review, authorization and retry',()=>{
  it('denies non-boolean owner response',async()=>expect(await createLiveApi(async()=>({data:'true',error:null})).isOwner()).toBe(false))
  it('rejects malformed snapshot',()=>expect(()=>parseSnapshot({today:'2026-12-29'})).toThrow())
  it('rejects empty financial summary',()=>expect(()=>parseSnapshot({...fixture(),lp_financial_summary:[]})).toThrow())
  it('rejects malformed review',()=>expect(()=>parseReview({...data,token:'bad'})).toThrow())
  it('does not write during client review',async()=>{
    const calls:string[]=[]
    const api=createLiveApi(async(name)=>{calls.push(name);return {data,error:null}})
    await api.review('record_payment',{regular:'1.00'},request)
    expect(calls).toEqual(['lp_preview_command'])
  })
  it('blocks unconfirmed save before transport',async()=>{
    const calls:string[]=[]
    const api=createLiveApi(async(name)=>{calls.push(name);return {data:request,error:null}})
    await expect(api.commit('record_payment',{},request,data,false)).rejects.toThrow()
    expect(calls.length).toBe(0)
  })
  it('sends exact original request and review token on commit',async()=>{
    const calls:Row[]=[]
    const api=createLiveApi(async(name,args)=>{calls.push({name,...args});return {data:request,error:null}})
    expect(await api.commit('record_payment',{regular:'1.00'},request,data,true)).toBe(request)
    expect(calls[0]).toMatchObject({name:'lp_commit_command',p_request:request,p_token:token,p_args:{regular:'1.00'},p_confirm:true})
  })
  it('propagates errors instead of mocked success',async()=>expect(createLiveApi(async()=>({data:null,error:{message:'Owner access required'}})).snapshot()).rejects.toThrow('Owner access required'))
  it('rejects invalid commit response',async()=>expect(createLiveApi(async()=>({data:null,error:null})).commit('record_payment',{},request,data,true)).rejects.toThrow())
  it('canonicalizes field order',()=>expect(canonicalArgs({b:2,a:1})).toBe(canonicalArgs({a:1,b:2})))
  it('reuses persisted request ID',()=>{const s=storage();expect(getIntent(s,'test',()=>request)).toBe(request);expect(getIntent(s,'test',()=>{throw new Error('unexpected new ID')})).toBe(request)})
  it('handles new intent after completion',()=>{const s=storage();getIntent(s,'test',()=>request);s.removeItem('test');expect(getIntent(s,'test',()=>request.replace(/1$/,'2'))).not.toBe(request)})
  it('scopes request keys to owner, action and payload',async()=>{
    const a=await intentKey(request,'record_payment',{regular:'100.00'})
    expect(a).not.toBe(await intentKey(request,'record_payment',{regular:'101.00'}))
    expect(a).not.toBe(await intentKey(request,'record_finance',{regular:'100.00'}))
    expect(a).not.toBe(await intentKey(request.replace(/1$/,'2'),'record_payment',{regular:'100.00'}))
  })
})
describe('Form contracts and exact display',()=>{
  it('allows penalty-only payments without regular or advance components',()=>{
    const cmd=commands('Payments',fixture())[0]
    const args=buildArgs(cmd,{...initialValues(cmd),loan:request,method:request,penalty:'25'})
    expect(args).toMatchObject({regular:'0.00',advance:'0.00',penalty:'25.00',method:request,manual_method:null})
  })
  it('allows advance-only payment',()=>{
    const cmd=commands('Payments',fixture())[0]
    expect(buildArgs(cmd,{...initialValues(cmd),loan:request,method:request,advance:'10.25'}).advance).toBe('10.25')
  })
  it('rejects sub-centavo inputs',()=>{
    const cmd=commands('Payments',fixture())[0]
    expect(()=>buildArgs(cmd,{...initialValues(cmd),loan:request,method:request,regular:'0.001'})).toThrow()
  })
  it('rejects fake selected IDs',()=>{
    const cmd=commands('Payments',fixture())[0]
    expect(()=>buildArgs(cmd,{...initialValues(cmd),loan:'fake',method:request})).toThrow()
  })
  it('selects a custom weekly agreement without monthly fields',()=>{
    const cmd=commands('Loans',fixture())[0]
    expect(buildArgs(cmd,{...initialValues(cmd),borrower:request,mode:'custom-weekly',principal:'5000',custom_interest:'200',first_due:'2027-01-05'})).toMatchObject({months:null,rate:null,weeks:12,custom_interest:'200.00'})
  })
  it('requires first due after release',()=>{
    const cmd=commands('Loans',fixture())[0]
    expect(()=>buildArgs(cmd,{...initialValues(cmd),borrower:request,principal:'5000',first_due:'2026-12-29'})).toThrow()
  })
  it('uses exact breakdown amounts',()=>{
    const cmd=commands('Reconciliation',fixture())[0]
    expect(buildArgs(cmd,{...initialValues(cmd),actual:'100.50',breakdown:'Cash | 100.50'}).breakdown).toEqual([{label:'Cash',amount:'100.50'}])
  })
  it('rejects malformed breakdown',()=>{
    const cmd=commands('Reconciliation',fixture())[0]
    expect(()=>buildArgs(cmd,{...initialValues(cmd),actual:'1',breakdown:'invalid'})).toThrow()
  })
  it('does not round large decimal strings via floating point',()=>expect(peso('999999999999.99')).toBe('₱999,999,999,999.99'))
  it('shows negative and zero exact money',()=>{expect(peso('-0.01')).toBe('-₱0.01');expect(peso('0')).toBe('₱0.00')})
  it('prevents formula injection while preserving numeric negatives',()=>{expect(csvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');expect(csvCell('-10.25')).toBe('"-10.25"')})
  it('keeps unsupported partial refunds, unrestricted posting edits and rescheduling gated',()=>expect((['Loans','Payments','Capital & Cash Flow','Settings'] as const).flatMap(m=>commands(m,fixture())).some(c=>['partial_refund','edit_ledger','reschedule_loan','refund_settlement'].includes(c.name))).toBe(false))
})
