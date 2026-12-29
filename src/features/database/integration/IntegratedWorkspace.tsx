import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { RefreshCw, LogOut } from 'lucide-react'
import AppLayout from '@/layouts/AppLayout'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { connectLocal } from '../live/live-client'
import type { Snapshot } from '../live/live-api'
import { commands, type Module } from '../live/live-commands'
import { commandDefaults, operationFor } from './live-model'
import IntegratedCommand from './IntegratedCommand'
import WorkspaceErrorBoundary from './WorkspaceErrorBoundary'
import { LiveBorrowers, LiveBorrowerProfile, LiveLoans, LiveCollections, LivePayments, LiveFinance, LiveReports, LiveSettings, type StartAction } from './LivePages'
const IntegratedDashboard = lazy(() => import('./IntegratedDashboard'))

type Connection = ReturnType<typeof connectLocal>
const errorMessage=(e:unknown)=>e instanceof Error?e.message:String(e)
const paths:Partial<Record<Module,string>>={Overview:'/',Borrowers:'/borrowers',Loans:'/loans',Collections:'/collections',Payments:'/payments','Capital & Cash Flow':'/capital-cash-flow',Reconciliation:'/capital-cash-flow',Reports:'/reports',Settings:'/settings'}
const selectionKeys=['borrower','loan','installment','payment','settlement','reminder','count','transaction','method']
function Workspace({connection,owner,onLogout}:{connection:Connection;owner:string;onLogout:()=>void}) {
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const refreshId=useRef(0)
  const [params,setParams]=useSearchParams()
  const location=useLocation()
  const navigate=useNavigate()
  useEffect(()=>{
    let active=true
    const id=++refreshId.current
    async function load(){
      try {
        if(!await connection.api.isOwner())throw new Error('Owner authorization required.')
        const data=await connection.api.snapshot()
        if(active&&refreshId.current===id){setSnapshot(data);setError('')}
      }catch(e){if(active&&refreshId.current===id){setSnapshot(null);setError(errorMessage(e))}}
      finally{if(active&&refreshId.current===id)setLoading(false)}
    }
    void load()
    return()=>{active=false}
  },[connection,owner])

  async function refresh() {
    const id=++refreshId.current
    setLoading(true);setError('')
    try {
      if(!await connection.api.isOwner())throw new Error('Owner authorization required.')
      const data=await connection.api.snapshot()
      if(refreshId.current===id)setSnapshot(data)
    }catch(e){if(refreshId.current===id){setSnapshot(null);setError('Database refresh failed: '+errorMessage(e))}}
    finally{if(refreshId.current===id)setLoading(false)}
  }
  const path=location.pathname.split('/')[1]
  const module:Module=({'borrowers':'Borrowers','loans':'Loans','collections':'Collections','payments':'Payments','capital-cash-flow':'Capital & Cash Flow','reports':'Reports','settings':'Settings'} as Record<string,Module>)[path]??'Overview'
  const operation=operationFor(module,params.get('action'))
  const command=snapshot?([...commands(module,snapshot),...(module==='Capital & Cash Flow'?commands('Reconciliation',snapshot):[])]).find(c=>c.name===operation):undefined
  const profile=snapshot&&module==='Borrowers'?snapshot.borrowers.find(b=>'/borrowers/'+encodeURIComponent(String(b.reference))===location.pathname):undefined
  const start:StartAction=(target,action,prefill={})=>{
    const destination=paths[target]??'/'
    const samePage=target===module||(target==='Reconciliation'&&module==='Capital & Cash Flow')
    const next=samePage?new URLSearchParams(params):new URLSearchParams()
    selectionKeys.forEach(k=>next.delete(k))
    next.set('action',action)
    if(target==='Reconciliation')next.set('tab','reconciliation')
    Object.entries(prefill).forEach(([k,v])=>next.set(k,v))
    setNotice('')
    navigate({pathname:samePage?location.pathname:destination,search:'?'+next.toString()})
  }
  function close(){
    const next=new URLSearchParams(params)
    next.delete('action');selectionKeys.forEach(k=>next.delete(k))
    setParams(next,{replace:true})
  }
  async function saved(id:string) {
    setNotice('Database confirmed the transaction. Record ID: '+id)
    close()
    await refresh()
  }
  const props=snapshot?{snapshot,start}:null
  return <>
    <Routes>
      <Route element={<AppLayout/>}>
        <Route element={<><div className="mb-6 space-y-3">
          <div className="flex flex-col justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3 sm:flex-row sm:items-center">
            <div><p className="text-sm font-semibold text-primary">Local database · Owner workspace</p><p className="text-xs text-muted-foreground">Fictional records only · Philippine business date {snapshot?.today??'unavailable'}</p></div>
            <div className="flex gap-2"><Button variant="outline" size="sm" disabled={loading||Boolean(command)} onClick={()=>void refresh()}><RefreshCw className="size-4"/>Refresh</Button><Button variant="outline" size="sm" disabled={Boolean(command)} onClick={onLogout}><LogOut className="size-4"/>Sign out</Button></div>
          </div>
          {notice&&<p role="status" className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
          {error&&<p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error} No demo data is substituted.</p>}
          {loading&&<p role="status" className="text-sm text-muted-foreground">Reading database…</p>}
          {!loading&&!snapshot&&<Button onClick={()=>void refresh()}>Retry connection</Button>}
          {operation&&!command&&snapshot&&<div className="rounded-md bg-amber-50 p-3 text-sm">This action is unavailable for the selected page. <Button size="sm" variant="ghost" onClick={close}>Dismiss</Button></div>}
        </div>{props&&!loading&&<Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Loading page…</p>}><Outlet/></Suspense>}</>}>
          {props&&<>
            <Route index element={<IntegratedDashboard snapshot={props.snapshot}/>}/>
            <Route path="borrowers" element={<LiveBorrowers {...props}/>}/>
            <Route path="borrowers/:borrowerCode" element={<LiveBorrowerProfile {...props}/>}/>
            <Route path="loans" element={<LiveLoans {...props}/>}/>
            <Route path="collections" element={<LiveCollections {...props}/>}/>
            <Route path="payments" element={<LivePayments {...props}/>}/>
            <Route path="capital-cash-flow" element={<LiveFinance {...props}/>}/>
            <Route path="reports" element={<LiveReports {...props}/>}/>
            <Route path="settings" element={<LiveSettings {...props}/>}/>
          </>}
          {!props&&<Route path="*" element={null}/>}
          {props&&<Route path="*" element={<Navigate to="/" replace/>}/>}
        </Route>
      </Route>
    </Routes>
    {snapshot&&command&&!loading&&<IntegratedCommand key={location.pathname+':'+params.toString()} command={command} snapshot={snapshot} defaults={commandDefaults(command,snapshot,params,profile)} connection={connection} owner={owner} onSaved={saved} onClose={close} disabled={loading}/>}
  </>
}
export default function IntegratedWorkspace(props:{connection:Connection;owner:string;onLogout:()=>void}) {
  return <WorkspaceErrorBoundary key={props.owner} onLogout={props.onLogout}><BrowserRouter><TooltipProvider><Workspace {...props}/></TooltipProvider></BrowserRouter></WorkspaceErrorBoundary>
}
