import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ReportTable as ReportTableData } from '../types/report.types'
import { formatReportValue } from '../utils/report-presentation.utils'

export default function ReportTable({table}:{table:ReportTableData}) {
  const [page,setPage]=useState(1)
  const [pageSize,setPageSize]=useState(10)
  const pageCount=Math.max(1,Math.ceil(table.rows.length/pageSize))
  const current=Math.min(page,pageCount)
  const start=(current-1)*pageSize
  const rows=table.rows.slice(start,start+pageSize)
  return <Card className="min-w-0">
    <CardHeader className="pb-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0"><CardTitle className="text-base">{table.title}</CardTitle><CardDescription className="mt-1">{table.description}</CardDescription></div>
        <span className="text-xs font-medium text-muted-foreground">{table.rows.length} records</span>
      </div>
    </CardHeader>
    <CardContent className="space-y-3">
      {!rows.length?<div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No records match this report.</div>:
        <div className="max-w-full overflow-x-auto rounded-md border">
          <table className="w-full border-collapse text-sm" style={{minWidth:Math.max(530,table.columns.length*115)}}>
            <thead className="bg-muted/70">
              <tr>{table.columns.map((c,i)=><th scope="col" key={i} className={'px-3 py-3 text-xs font-semibold whitespace-normal '+(c.kind==='text'?'text-left':'text-right')}>{c.label}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row,i)=><tr key={start+i} className="border-t last:border-b-0 even:bg-muted/20">
                {table.columns.map((col,j)=>{
                  const value=row[j]??null
                  const negative=typeof value==='number'&&value<0&&col.kind!=='text'
                  return <td key={j} className={'px-3 py-3 align-top '+(col.kind==='text'?'min-w-24 max-w-64 break-words':'text-right whitespace-nowrap tabular-nums')+(negative?' text-red-600':'')}>{formatReportValue(value,col.kind)}</td>
                })}
              </tr>)}
            </tbody>
          </table>
        </div>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{table.rows.length?start+1:0}–{Math.min(start+pageSize,table.rows.length)} of {table.rows.length} · Exports include all matching rows.</p>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs">Rows
            <select aria-label={'Rows per page - '+table.title} className="h-8 rounded-md border bg-background px-2" value={pageSize} onChange={e=>{setPageSize(Number(e.target.value));setPage(1)}}>
              {[10,25,50].map(size=><option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <Button variant="outline" size="sm" aria-label="Previous report page" disabled={current<=1} onClick={()=>setPage(current-1)}><ChevronLeft className="size-4"/></Button>
          <span className="text-xs tabular-nums">{current} / {pageCount}</span>
          <Button variant="outline" size="sm" aria-label="Next report page" disabled={current>=pageCount} onClick={()=>setPage(current+1)}><ChevronRight className="size-4"/></Button>
        </div>
      </div>
    </CardContent>
  </Card>
}
