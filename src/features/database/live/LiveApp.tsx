import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { connectLocal } from './live-client'
import { invalidatePendingExports } from '../integration/live-export'
import './live.css'

const IntegratedWorkspace = lazy(() => import('../integration/IntegratedWorkspace'))

const message=(e:unknown)=>e instanceof Error?e.message:String(e)
const setup=(()=>{
  try {return {connection:connectLocal(),error:null}}
  catch(e){return {connection:null,error:message(e)}}
})()
type Connection=ReturnType<typeof connectLocal>

function Login({connection}:{connection:Connection}) {
  const [email,setEmail]=useState(''),[password,setPassword]=useState('')
  const [owner,setOwner]=useState<string|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const locked=useRef(false)
  const epoch=useRef(0)
  const activeOwner=useRef<string|null>(null)

  useEffect(()=>{
    function clearSession() {
      epoch.current++
      activeOwner.current=null
      invalidatePendingExports()
      setOwner(null)
      setPassword('')
    }
    const {data:{subscription}}=connection.client.auth.onAuthStateChange((event,session)=>{
      if(event==='SIGNED_OUT' || (activeOwner.current!==null && session?.user.id!==activeOwner.current)) clearSession()
    })
    // A restored browser history entry must not restore a private owner workspace.
    const pageHide=()=>clearSession()
    const pageShow=(event:PageTransitionEvent)=>{if(event.persisted)window.location.reload()}
    window.addEventListener('pagehide',pageHide)
    window.addEventListener('pageshow',pageShow)
    return ()=>{
      subscription.unsubscribe()
      window.removeEventListener('pagehide',pageHide)
      window.removeEventListener('pageshow',pageShow)
    }
  },[connection])

  // Recheck owner authorization when returning to this tab, without discarding
  // an in-progress form for a successful check. The server checks every RPC too.
  useEffect(()=>{
    if(!owner)return
    let active=true
    async function check() {
      try {
        if(await connection.api.isOwner())return
      } catch { /* fail closed if the owner cannot be verified */ }
      if(!active || activeOwner.current!==owner)return
      epoch.current++
      activeOwner.current=null
      invalidatePendingExports()
      setOwner(null)
      setPassword('')
      setError('Owner access could not be verified. Please sign in again.')
    }
    const onVisible=()=>{if(document.visibilityState==='visible')void check()}
    document.addEventListener('visibilitychange',onVisible)
    return()=>{active=false;document.removeEventListener('visibilitychange',onVisible)}
  },[connection,owner])

  async function login(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if(locked.current)return
    locked.current=true;setBusy(true);setError('')
    const attempt=++epoch.current
    try {
      const result=await connection.client.auth.signInWithPassword({email:email.trim(),password})
      if(result.error)throw new Error('Sign-in failed. Check your local email and password.')
      if(!result.data.user||!await connection.api.isOwner()) {
        throw new Error('This account is not the provisioned Loan POS owner.')
      }
      if(epoch.current!==attempt)return
      activeOwner.current=result.data.user.id
      setOwner(result.data.user.id)
    }catch(e){
      if(epoch.current!==attempt)return
      await connection.client.auth.signOut({scope:'local'}).catch(()=>undefined)
      invalidatePendingExports()
      setError(message(e))
    }
    finally{setPassword('');setBusy(false);locked.current=false}
  }
  async function logout() {
    if(locked.current)return
    locked.current=true
    setBusy(true)
    epoch.current++
    activeOwner.current=null
    invalidatePendingExports()
    setOwner(null)
    setPassword('')
    setError('')
    try {
      const {error}=await connection.client.auth.signOut({scope:'local'})
      if(error)setError('Local workspace closed, but sign-out could not be verified. Reload before signing in again.')
    }catch{
      setError('Local workspace closed, but sign-out could not be verified. Reload before signing in again.')
    }finally{locked.current=false;setBusy(false)}
  }
  if(owner)return <Suspense fallback={<p className="p-8" role="status">Loading owner workspace…</p>}><IntegratedWorkspace connection={connection} owner={owner} onLogout={()=>void logout()}/></Suspense>
  return <div className="lp-login"><section className="lp-panel">
    <div className="lp-brand"><span>LP</span><div>Loan POS<small>Local database</small></div></div>
    <h1>Owner sign in</h1><p>Sign in with the verified owner account created in local Supabase Studio.</p>
    {error&&<p className="lp-error" role="alert">{error}</p>}
    <form onSubmit={login}><label>Email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></label>
      <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label>
      <button type="submit" className="lp-primary" disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form>
    <p className="lp-muted">No public sign-up. Your session is held in memory and ends when the page is reloaded.</p>
  </section></div>
}
export default function LiveApp() {
  if(!setup.connection)return <div className="lp-login"><section className="lp-panel"><h1>Local database mode unavailable</h1><p role="alert" className="lp-error">{setup.error}</p><p>Check the Phase 10 local setup instructions. No demo fallback or hosted database connection is attempted.</p></section></div>
  return <Login connection={setup.connection}/>
}
