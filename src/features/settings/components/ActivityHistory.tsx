import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card,CardContent,CardHeader,CardTitle } from '@/components/ui/card'
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { formatDateTime } from '@/utils/formatters'
import type { ActivityRecord } from '../types/settings.types'
import { categories,filterActivity } from '../utils/activity.utils'
import { getLoanToday } from '../../loans/utils/loan-calculations.utils'
import type { ReportView } from '../../reports/types/report.types'
export default function ActivityHistory({records}:{records:ActivityRecord[]}) {
  const [category,setCategory]=useState('all'),[from,setFrom]=useState(''),[to,setTo]=useState(''),[search,setSearch]=useState('')
  const [page,setPage]=useState(1),[selected,setSelected]=useState<ActivityRecord|null>(null),[busy,setBusy]=useState(false)
  const valid=!from||!to||from<=to
  const rows=valid?filterActivity(records,category,from,to,search):[]
  const last=Math.max(1,Math.ceil(rows.length/15)), current=Math.min(page,last)
  async function exportHistory(format:'pdf'|'excel') {
    setBusy(true)
    try {
      const view:ReportView={tab:'Overview',title:'Activity History',period:(from||'Beginning')+' to '+(to||'Today'),scope:category==='all'?'All categories':category,today:getLoanToday(),metrics:[],charts:[],
        notes:['Session-derived history, not a tamper-proof production audit log.'],tables:[{id:'activity',title:'Activity History',description:'Filtered activity records. Date filters use Philippine time.',columns:['Recorded at','Category','Action','Reference','Details'].map(label=>({label,kind:'text' as const,width:label==='Details'?3:1})),rows:rows.map(r=>[r.recordedAt,r.category,r.action,r.reference,r.detail])}]}
      const {exportReport}=await import('../../reports/utils/report-export.utils')
      await exportReport([view],'full',format);toast.success('Activity export prepared.')
    }catch(e){toast.error(e instanceof Error?e.message:'Export failed.')}finally{setBusy(false)}
  }
  return <Card><CardHeader><CardTitle>Activity history</CardTitle><p className="text-sm text-muted-foreground">Recorded source events and administration actions in this demo session. Older events are available only if present in the source records.</p></CardHeader><CardContent className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-4"><label className="space-y-1 text-sm">Category<select className="h-10 w-full rounded-md border bg-background px-2" value={category} onChange={e=>{setCategory(e.target.value);setPage(1)}}><option value="all">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label className="space-y-1 text-sm">From<Input type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(1)}}/></label><label className="space-y-1 text-sm">To<Input type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(1)}}/></label><label className="space-y-1 text-sm">Search<Input value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}} placeholder="Reference or action"/></label></div>
    {!valid&&<p role="alert" className="text-sm text-destructive">Start date must not follow end date.</p>}
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-muted-foreground">{rows.length} matching records</span><div className="flex gap-2"><Button variant="outline" disabled={busy||!rows.length} onClick={()=>void exportHistory('excel')}>Excel</Button><Button variant="outline" disabled={busy||!rows.length} onClick={()=>void exportHistory('pdf')}>PDF</Button></div></div>
    <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead className="bg-muted/50"><tr>{['Date & time','Category','Action','Reference','Details'].map(h=><th className="p-3 text-left font-medium" key={h}>{h}</th>)}</tr></thead><tbody className="divide-y">{rows.slice((current-1)*15,current*15).map(r=><tr key={r.id}><td className="p-3">{formatDateTime(r.recordedAt)}</td><td className="p-3">{r.category}</td><td className="p-3">{r.action}</td><td className="p-3">{r.reference}</td><td className="p-3"><Button size="sm" variant="outline" onClick={()=>setSelected(r)}>View</Button></td></tr>)}</tbody></table>{!rows.length&&<p className="p-5 text-center text-sm text-muted-foreground">No matching activity.</p>}</div>
    <div className="flex items-center justify-end gap-2"><Button variant="outline" size="sm" disabled={current===1} onClick={()=>setPage(current-1)}>Previous</Button><span className="text-sm">{current} / {last}</span><Button variant="outline" size="sm" disabled={current===last} onClick={()=>setPage(current+1)}>Next</Button></div>
    <Dialog open={!!selected} onOpenChange={open=>{if(!open)setSelected(null)}}><DialogContent className="max-h-[85dvh] overflow-auto"><DialogHeader><DialogTitle>{selected?.action}</DialogTitle><DialogDescription>{selected?.reference}</DialogDescription></DialogHeader><p className="whitespace-pre-wrap break-words text-sm">{selected?.detail}</p></DialogContent></Dialog>
  </CardContent></Card>
}
