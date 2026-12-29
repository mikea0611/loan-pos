// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import IntegratedWorkspace from '../../src/features/database/integration/IntegratedWorkspace'
import type { connectLocal } from '../../src/features/database/live/live-client'
import { fixture, OWNER, LOAN } from '../fixtures/phase10-snapshot'
import type { Row } from '../../src/features/database/live/live-api'

beforeEach(()=>{
  localStorage.clear()
  vi.stubGlobal('ResizeObserver',class {observe(){} unobserve(){} disconnect(){}})
  vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false,addListener:vi.fn(),removeListener:vi.fn(),addEventListener:vi.fn(),removeEventListener:vi.fn()})))
  // jsdom WebCrypto does not expose subtle in every version.
  if(!crypto.subtle)vi.stubGlobal('crypto',{randomUUID:()=> '00000000-0000-4000-8000-000000000010',subtle:{digest:async()=>new Uint8Array(32).buffer}})
})
afterEach(()=>{cleanup();vi.unstubAllGlobals()})
function harness(path:string, owner=true) {
  window.history.replaceState({},'',path)
  const snapshot=fixture()
  const api={
    isOwner:vi.fn(async()=>owner),
    snapshot:vi.fn(async()=>snapshot),
    review:vi.fn(async()=>({token:'0'.repeat(32),revision:'revision-1',before:snapshot.lp_financial_summary[0],after:snapshot.lp_financial_summary[0],effect:{regular_amount:'100.00'},replayed:false})),
    commit:vi.fn(async()=> '00000000-0000-4000-8000-000000000011'),
  }
  const connection={api} as unknown as ReturnType<typeof connectLocal>
  const onLogout=vi.fn()
  render(createElement(IntegratedWorkspace,{connection,owner:OWNER,onLogout}))
  return {api,onLogout,snapshot}
}

describe('Phase 10 original shell with database-backed routes',()=>{
  it('loads the original dashboard and quick actions using the owner snapshot',async()=>{
    const {api}=harness('/')
    // The first visit imports the dashboard and charts asynchronously.
    // Allow time for cold module loading on slower Windows workers.
    expect(await screen.findByRole('heading',{name:'Dashboard',level:1},{timeout:10_000})).toBeTruthy()
    expect(await screen.findByRole('button',{name:'Add Borrower'},{timeout:10_000})).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(api.isOwner).toHaveBeenCalled()
    expect(api.snapshot).toHaveBeenCalledTimes(1)
  },25_000)
  it('does not load any snapshot for an unauthorized session',async()=>{
    const {api}=harness('/borrowers',false)
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(api.snapshot).not.toHaveBeenCalled()
    expect(screen.queryByText('Fictional Owner Test Borrower')).toBeNull()
  })
  it('shows real borrower records, and no mock substitution',async()=>{
    harness('/borrowers')
    expect(await screen.findByRole('heading',{name:'Borrowers',level:1})).toBeTruthy()
    expect(screen.getAllByText('Fictional Owner Test Borrower').length).toBeGreaterThan(0)
    expect(screen.queryByText('Archived Test Borrower')).toBeNull()
  })
  it('supports a real borrower profile deep link',async()=>{
    harness('/borrowers/BR-TEST-1')
    expect(await screen.findByRole('heading',{name:'Fictional Owner Test Borrower',level:1})).toBeTruthy()
    expect(screen.getByText('Original note')).toBeTruthy()
  })
  it('prefills the database loan and requires review before committing',async()=>{
    const {api}=harness('/payments?action=record&loan=LN-TEST-1')
    const dialog=await screen.findByRole('dialog')
    const loan=screen.getByText('Released loan *').querySelector('select') as HTMLSelectElement
    expect(loan.value).toBe(LOAN)
    expect(api.commit).not.toHaveBeenCalled()
    const regular=screen.getByText('Regular payment (PHP) *').querySelector('input') as HTMLInputElement
    fireEvent.change(regular,{target:{value:'100.00'}})
    const method=screen.getByText('Payment method').querySelector('select') as HTMLSelectElement
    fireEvent.change(method,{target:{value:'cash-method'}})
    fireEvent.click(screen.getByRole('button',{name:'Review before saving'}))
    expect(await screen.findByText('Review database result')).toBeTruthy()
    expect(api.review).toHaveBeenCalledTimes(1)
    expect((api.review.mock.calls as unknown as [string,Row,string][])[0][1]).toMatchObject({loan:LOAN,regular:'100.00'})
    const save=screen.getByRole('button',{name:'Confirm and save'}) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(save)
    await waitFor(()=>expect(api.commit).toHaveBeenCalledTimes(1))
    await waitFor(()=>expect(api.snapshot).toHaveBeenCalledTimes(2))
    await waitFor(()=>expect(dialog.isConnected).toBe(false))
  })
  it('clears stale records on refresh failure and reports the error',async()=>{
    const {api}=harness('/borrowers')
    await screen.findByRole('heading',{name:'Borrowers',level:1})
    api.snapshot.mockRejectedValueOnce(new Error('Database unavailable'))
    fireEvent.click(screen.getByRole('button',{name:'Refresh'}))
    expect(await screen.findByRole('alert')).toBeTruthy()
    await waitFor(()=>expect(screen.queryByText('Fictional Owner Test Borrower')).toBeNull())
    expect(screen.getByText(/Database refresh failed: Database unavailable/)).toBeTruthy()
  })
  it.each([
    ['/loans','Loans'],
    ['/collections','Collections'],
    ['/capital-cash-flow','Capital & Cash Flow'],
    ['/capital-cash-flow?tab=reconciliation','Capital & Cash Flow'],
    ['/reports','Reports & Analytics'],
    ['/reports?tab=loans','Reports & Analytics'],
  ])('renders the database route %s',async(path,title)=>{
    harness(path)
    expect(await screen.findByRole('heading',{name:title,level:1},{timeout:10_000})).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  },15_000)
  it('sign-out control invokes the existing session boundary',async()=>{
    const {onLogout}=harness('/settings')
    expect(await screen.findByRole('heading',{name:'Settings',level:1})).toBeTruthy()
    fireEvent.click(screen.getByRole('button',{name:'Sign out'}))
    expect(onLogout).toHaveBeenCalledTimes(1)
  })
})

describe('Phase 11 transaction recovery in the original payment dialog',()=>{
  it('keeps the exact request ID and inputs after uncertain commit and requires a new confirmation',async()=>{
    const {api}=harness('/payments?action=record&loan=LN-TEST-1')
    await screen.findByRole('dialog')
    fireEvent.change(screen.getByText('Regular payment (PHP) *').querySelector('input')!,{target:{value:'100.00'}})
    fireEvent.change(screen.getByText('Payment method').querySelector('select')!,{target:{value:'cash-method'}})
    fireEvent.click(screen.getByRole('button',{name:'Review before saving'}))
    await screen.findByText('Review database result')
    api.commit.mockRejectedValueOnce(new Error('Connection lost after submission'))
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button',{name:'Confirm and save'}))
    await screen.findByText(/Connection lost after submission/)
    expect(api.commit).toHaveBeenCalledTimes(1)
    expect(api.snapshot).toHaveBeenCalledTimes(1)
    expect(localStorage.length).toBe(1)
    expect((screen.getByRole('button',{name:'Confirm and save'}) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button',{name:'Confirm and save'}))
    await waitFor(()=>expect(api.commit).toHaveBeenCalledTimes(2))
    expect(api.commit.mock.calls[1]).toEqual(api.commit.mock.calls[0])
    await waitFor(()=>expect(api.snapshot).toHaveBeenCalledTimes(2))
    await waitFor(()=>expect(localStorage.length).toBe(0))
    expect(await screen.findByText(/Database confirmed the transaction/)).toBeTruthy()
  })
  it('revoked owner access blocks the payment review before transport',async()=>{
    const {api}=harness('/payments?action=record&loan=LN-TEST-1')
    await screen.findByRole('dialog')
    fireEvent.change(screen.getByText('Regular payment (PHP) *').querySelector('input')!,{target:{value:'100.00'}})
    fireEvent.change(screen.getByText('Payment method').querySelector('select')!,{target:{value:'cash-method'}})
    api.isOwner.mockResolvedValue(false)
    fireEvent.click(screen.getByRole('button',{name:'Review before saving'}))
    expect((await screen.findByRole('alert')).textContent).toContain('Owner authorization required')
    expect(api.review).not.toHaveBeenCalled()
    expect(api.commit).not.toHaveBeenCalled()
  })
})
