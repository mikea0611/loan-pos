import { useState } from 'react'
import type { ReactNode } from 'react'
import { Search, Download, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import EmptyState from '@/components/shared/EmptyState'
import { display, peso, type Row, type Snapshot } from '../live/live-api'
import type { Column } from '../live/live-commands'
import { displayDate } from '../../settings/utils/settings.utils'
import { snapshotDateFormat } from './live-model'
import { exportTable, type ExportFormat } from './live-export'

function resolve(row:Row,c:Column,s:Snapshot) {
  if(c.link) {
    const linked=s[c.link].find(r=>r.id===row[c.key])
    if(linked) return display(linked.reference??linked.due_date??linked.name??linked.id)+(linked.full_name?' · '+display(linked.full_name):'')
  }
  return row[c.key]
}
function cell(row:Row,c:Column,s:Snapshot) {
  const value=resolve(row,c,s)
  return c.money?peso(value):typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&c.key.endsWith('_date')?displayDate(value,snapshotDateFormat(s)):display(value)
}
function statusColor(value:unknown) {
  const key=String(value).toLowerCase()
  if(['active','recorded','paid','completed','matched','resolved','settled_early','closed by settlement'].includes(key))return 'border-green-200 bg-green-50 text-green-700'
  if(['overdue','delayed','overdue–partial','unresolved'].includes(key))return 'border-red-200 bg-red-50 text-red-700'
  if(['partial','pending','due today'].includes(key))return 'border-amber-200 bg-amber-50 text-amber-800'
  return 'bg-muted text-muted-foreground'
}
export default function LiveTable({title,description,columns,rows,snapshot,actions,extra,exportable=true,firstCell}:{title:string;description?:string;columns:Column[];rows:Row[];snapshot:Snapshot;actions?:(row:Row)=>ReactNode;extra?:ReactNode;exportable?:boolean;firstCell?:(row:Row)=>ReactNode}) {
  const [search,setSearch]=useState('')
  const [from,setFrom]=useState('')
  const [to,setTo]=useState('')
  const [page,setPage]=useState(1)
  const [size,setSize]=useState(10)
  const [format,setFormat]=useState<ExportFormat>('excel')
  const [exporting,setExporting]=useState(false)
  const [error,setError]=useState('')
  const term=search.trim().toLowerCase()
  const dateColumn=columns.find(c=>['effective_date','payment_date','due_date','reminder_date','count_date','created_at','release_date','settlement_date'].includes(c.key))
  const badRange=Boolean(from&&to&&from>to)
  const matching=rows.filter(row=>{
    const date=dateColumn?String(row[dateColumn.key]??'').slice(0,10):''
    return !badRange&&(!from||date>=from)&&(!to||date<=to)&&columns.some(c=>cell(row,c,snapshot).toLowerCase().includes(term))
  })
  const totalPages=Math.max(1,Math.ceil(matching.length/size))
  const current=Math.min(page,totalPages)
  const visible=matching.slice((current-1)*size,current*size)
  async function runExport() {
    setExporting(true);setError('')
    try {
      await exportTable(title,columns,matching.map(row=>Object.fromEntries(columns.map(c=>[c.key,resolve(row,c,snapshot)]))),snapshot.today,format)
    } catch(e) {setError(e instanceof Error?e.message:String(e))}
    finally {setExporting(false)}
  }
  return <Card className="min-w-0 shadow-sm">
    <CardHeader><CardTitle className="text-lg">{title}</CardTitle>{description&&<CardDescription>{description}</CardDescription>}</CardHeader>
    <CardContent className="min-w-0 space-y-4">
      {extra}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input type="search" className="h-11 pl-9" value={search} aria-label={'Search '+title} placeholder="Search records..." onChange={e=>{setSearch(e.target.value);setPage(1)}}/></div>
        {exportable&&<div className="flex gap-2"><select aria-label="Export format" value={format} onChange={e=>setFormat(e.target.value as ExportFormat)} className="h-11 rounded-md border bg-background px-3 text-sm"><option value="excel">Excel</option><option value="pdf">PDF</option><option value="csv">CSV</option></select><Button variant="outline" className="min-h-11" disabled={!matching.length||exporting} onClick={()=>void runExport()}><Download className="size-4"/>{exporting?'Exporting…':'Export'}</Button></div>}
      </div>
      {dateColumn&&<div className="flex flex-wrap items-end gap-2"><label className="text-xs text-muted-foreground">From<Input aria-label={'From date for '+title} type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(1)}}/></label><label className="text-xs text-muted-foreground">To<Input aria-label={'To date for '+title} type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(1)}}/></label>{(from||to)&&<Button size="sm" variant="ghost" onClick={()=>{setFrom('');setTo('');setPage(1)}}>Clear dates</Button>}</div>}
      {badRange&&<p role="alert" className="text-destructive">The end date must follow the start date.</p>}
      {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
      {!visible.length?<EmptyState icon={FileText} title="No records found" description="No database records match the current filters."/>:<>
        <div className="hidden xl:block">
          <Table><TableHeader><TableRow>{columns.map(c=><TableHead key={c.key} className={c.money?'text-right':''}>{c.label}</TableHead>)}{actions&&<TableHead>Actions</TableHead>}</TableRow></TableHeader>
            <TableBody>{visible.map((row,i)=><TableRow key={String(row.id??row.source_id??row.key??i)}>
              {columns.map((c,j)=><TableCell key={c.key} className={c.money?'text-right tabular-nums':'max-w-[260px] whitespace-normal break-words'}>{j===0&&firstCell?firstCell(row):c.key.includes('status')?<Badge variant="outline" className={statusColor(row[c.key])}>{cell(row,c,snapshot).replace(/_/g,' ')}</Badge>:cell(row,c,snapshot)}</TableCell>)}
              {actions&&<TableCell>{actions(row)}</TableCell>}</TableRow>)}</TableBody>
          </Table>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:hidden">{visible.map((row,i)=><div className="space-y-3 rounded-lg border p-4" key={String(row.id??row.source_id??row.key??i)}>
          <p className="break-words font-semibold">{firstCell?firstCell(row):cell(row,columns[0],snapshot)}</p>
          <dl className="grid grid-cols-2 gap-3">{columns.slice(1).map(c=><div key={c.key}><dt className="text-xs text-muted-foreground">{c.label}</dt><dd className="break-words text-sm">{c.key.includes('status')?<Badge variant="outline" className={statusColor(row[c.key])}>{cell(row,c,snapshot).replace(/_/g,' ')}</Badge>:cell(row,c,snapshot)}</dd></div>)}</dl>
          {actions&&<div className="border-t pt-3">{actions(row)}</div>}
        </div>)}</div>
      </>}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"><span>{matching.length} records · Page {current} of {totalPages}</span>
        <div className="flex flex-wrap gap-2"><select aria-label="Rows per page" className="rounded-md border bg-background px-2" value={size} onChange={e=>{setSize(Number(e.target.value));setPage(1)}}>{[10,25,50].map(n=><option key={n} value={n}>{n} per page</option>)}</select><Button size="sm" variant="outline" disabled={current<=1} onClick={()=>setPage(current-1)}>Previous</Button><Button size="sm" variant="outline" disabled={current>=totalPages} onClick={()=>setPage(current+1)}>Next</Button></div>
      </div>
    </CardContent>
  </Card>
}
