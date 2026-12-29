// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import LiveApp from '../../src/features/database/live/LiveApp'
import { exportTable, invalidatePendingExports } from '../../src/features/database/integration/live-export'
import WorkspaceErrorBoundary from '../../src/features/database/integration/WorkspaceErrorBoundary'

const mocks=vi.hoisted(()=>{
  type Listener=(event:string,session:{user:{id:string}}|null)=>void
  let listener:Listener|undefined
  const owner='a1100000-0000-4000-8000-000000000001'
  return {
    owner,
    emit:(event:string,session:{user:{id:string}}|null=null)=>listener?.(event,session),
    signIn:vi.fn(async()=>({data:{user:{id:owner}},error:null as {message:string}|null})),
    signOut:vi.fn(async()=>({error:null as {message:string}|null})),
    isOwner:vi.fn(async()=>true),
    subscribe:vi.fn((callback:Listener)=>{
      listener=callback
      return {data:{subscription:{unsubscribe:()=>{listener=undefined}}}}
    }),
  }
})
vi.mock('../../src/features/database/live/live-client',()=>({connectLocal:()=>({
  client:{auth:{signInWithPassword:mocks.signIn,signOut:mocks.signOut,onAuthStateChange:mocks.subscribe}},
  api:{isOwner:mocks.isOwner},
})}))
vi.mock('../../src/features/database/integration/IntegratedWorkspace',()=>({default:({onLogout}:{onLogout:()=>void})=>createElement('div',null,
  createElement('h1',null,'Private QA workspace'),
  createElement('button',{onClick:onLogout},'Sign out'),
)}))
beforeEach(()=>{
  mocks.signIn.mockReset().mockResolvedValue({data:{user:{id:mocks.owner}},error:null})
  mocks.signOut.mockReset().mockResolvedValue({error:null})
  mocks.isOwner.mockReset().mockResolvedValue(true)
  Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'})
})
afterEach(()=>{cleanup();vi.restoreAllMocks()})
function fillAndSubmit(){
  fireEvent.change(screen.getByLabelText('Email'),{target:{value:'phase11-owner@example.invalid'}})
  fireEvent.change(screen.getByLabelText('Password'),{target:{value:'only-fictional-test-password'}})
  fireEvent.click(screen.getByRole('button',{name:'Sign in'}))
}
async function loggedIn(){
  render(createElement(LiveApp));fillAndSubmit()
  await screen.findByRole('heading',{name:'Private QA workspace'})
}
describe('Phase 11 owner session boundary',()=>{
  it('renders no private workspace before authentication',()=>{
    render(createElement(LiveApp))
    expect(screen.queryByText('Private QA workspace')).toBeNull()
    expect(mocks.isOwner).not.toHaveBeenCalled()
  })
  it('refuses an authenticated non-owner',async()=>{
    mocks.isOwner.mockResolvedValue(false)
    render(createElement(LiveApp));fillAndSubmit()
    expect((await screen.findByRole('alert')).textContent).toContain('not the provisioned')
    expect(screen.queryByText('Private QA workspace')).toBeNull()
    expect(mocks.signOut).toHaveBeenCalledWith({scope:'local'})
  })
  it('hides the workspace upon sign-out even when the sign-out transport fails',async()=>{
    await loggedIn()
    mocks.signOut.mockRejectedValueOnce(new Error('network unavailable'))
    fireEvent.click(screen.getByRole('button',{name:'Sign out'}))
    expect(screen.queryByText('Private QA workspace')).toBeNull()
    expect((await screen.findByRole('alert')).textContent).toContain('could not be verified')
  })
  it('cannot reopen a private workspace after sign-out during pending owner verification',async()=>{
    let resolveCheck:(value:boolean)=>void=()=>undefined
    mocks.isOwner.mockImplementationOnce(()=>new Promise<boolean>(resolve=>{resolveCheck=resolve}))
    render(createElement(LiveApp));fillAndSubmit()
    await waitFor(()=>expect(mocks.isOwner).toHaveBeenCalledTimes(1))
    act(()=>mocks.emit('SIGNED_OUT'))
    await act(async()=>resolveCheck(true))
    expect(screen.queryByText('Private QA workspace')).toBeNull()
    expect(screen.getByRole('heading',{name:'Owner sign in'})).toBeTruthy()
  })
  it('hides the workspace on a different authenticated subject',async()=>{
    await loggedIn()
    act(()=>mocks.emit('SIGNED_IN',{user:{id:'another-user'}}))
    expect(screen.queryByText('Private QA workspace')).toBeNull()
  })
  it('revalidates owner access on return to the tab',async()=>{
    await loggedIn()
    mocks.isOwner.mockResolvedValue(false)
    act(()=>document.dispatchEvent(new Event('visibilitychange')))
    expect((await screen.findByRole('alert')).textContent).toContain('could not be verified')
    expect(screen.queryByText('Private QA workspace')).toBeNull()
  })
  it('fails closed when tab reauthorization cannot reach the database',async()=>{
    await loggedIn()
    mocks.isOwner.mockRejectedValueOnce(new Error('offline'))
    act(()=>document.dispatchEvent(new Event('visibilitychange')))
    await screen.findByRole('alert')
    expect(screen.queryByText('Private QA workspace')).toBeNull()
  })
  it('discards visible private data on pagehide',async()=>{
    await loggedIn()
    act(()=>window.dispatchEvent(new Event('pagehide')))
    expect(screen.queryByText('Private QA workspace')).toBeNull()
  })
})

describe('Error and export recovery',()=>{
  it('renders a safe error page without exposing the thrown record information',()=>{
    const spy=vi.spyOn(console,'error').mockImplementation(()=>undefined)
    function Broken(): never {throw new Error('private fictional record')}
    const onLogout=vi.fn()
    render(createElement(WorkspaceErrorBoundary,{onLogout,children:createElement(Broken)}))
    expect(screen.getByRole('heading',{name:'Workspace temporarily unavailable'})).toBeTruthy()
    expect(screen.queryByText('private fictional record')).toBeNull()
    fireEvent.click(screen.getByRole('button',{name:'Sign out'}))
    expect(onLogout).toHaveBeenCalled()
    spy.mockRestore()
  })
  it('cancels an Excel generation that finishes after the owner session ends',async()=>{
    const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>undefined)
    const promise=exportTable('Fictional QA report',[{key:'money',label:'Money',money:true}],[{money:'10.00'}],'2026-12-29','excel')
    invalidatePendingExports()
    await expect(promise).rejects.toThrow('Export cancelled')
    expect(click).not.toHaveBeenCalled()
  })
})
