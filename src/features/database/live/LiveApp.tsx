import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { connectLocal } from './live-client'
import IntegratedWorkspace from '../integration/IntegratedWorkspace'
import './live.css'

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
  useEffect(()=>{
    const {data:{subscription}}=connection.client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){setOwner(null);setPassword('')}})
    return ()=>subscription.unsubscribe()
  },[connection])
  async function login(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if(locked.current)return
    locked.current=true;setBusy(true);setError('')
    try {
      const result=await connection.client.auth.signInWithPassword({email:email.trim(),password})
      if(result.error)throw result.error
      if(!result.data.user||!await connection.api.isOwner()) {
        throw new Error('This account is not the provisioned Loan POS owner.')
      }
      setOwner(result.data.user.id)
    }catch(e){
      await connection.client.auth.signOut({scope:'local'}).catch(()=>undefined)
      setError(message(e))
    }
    finally{setPassword('');setBusy(false);locked.current=false}
  }
  async function logout() {
    setOwner(null)
    const {error}=await connection.client.auth.signOut({scope:'local'})
    if(error)setError('Sign out: '+error.message)
  }
  if(owner)return <IntegratedWorkspace connection={connection} owner={owner} onLogout={()=>void logout()}/>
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
