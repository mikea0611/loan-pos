import { useState } from 'react'
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { ExportDetail, ExportFormat, ExportScope, ReportView } from '../types/report.types'

export type ReportOutput = ExportFormat | 'print'

interface Props {
  view: ReportView
  busy:boolean
  onClose:()=>void
  onExport:(scope:ExportScope,detail:ExportDetail,format:ReportOutput)=>void
}
export default function ReportExportDialog({view,busy,onClose,onExport}:Props) {
  const [scope,setScope]=useState<ExportScope>('current')
  const [detail,setDetail]=useState<ExportDetail>('full')
  const [format,setFormat]=useState<ReportOutput>('excel')
  return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose()}}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader><DialogTitle>Export Report</DialogTitle><DialogDescription>{view.period}. Select report scope, detail and output format.</DialogDescription></DialogHeader>
      <div className="space-y-5">
        <fieldset className="space-y-2" disabled={busy}>
          <legend className="mb-1 text-sm font-medium">Report scope</legend>
          <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm"><input type="radio" name="report-scope" checked={scope==='current'} onChange={()=>setScope('current')}/><div><p className="font-medium">{view.tab} — current selection</p><p className="mt-1 text-xs text-muted-foreground">{view.scope}</p></div></label>
          <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm"><input type="radio" name="report-scope" checked={scope==='business'} onChange={()=>setScope('business')}/><div><p className="font-medium">Complete business report</p><p className="mt-1 text-xs text-muted-foreground">All five reports. Keeps the date range, ignores entity, status and method filters.</p></div></label>
        </fieldset>
        <fieldset className="space-y-2" disabled={busy}>
          <legend className="mb-1 text-sm font-medium">Report detail</legend>
          <label className="flex items-center gap-2 text-sm"><input type="radio" name="report-detail" checked={detail==='full'} onChange={()=>setDetail('full')}/>Summary, chart data and all matching detail records</label>
          <label className="flex items-center gap-2 text-sm"><input type="radio" name="report-detail" checked={detail==='summary'} onChange={()=>setDetail('summary')}/>Summary and chart data only</label>
        </fieldset>
        <fieldset className="space-y-2" disabled={busy}>
          <legend className="mb-1 text-sm font-medium">Format</legend>
          <div className="grid grid-cols-3 gap-2">
            {([{id:'excel',label:'Excel',Icon:FileSpreadsheet},{id:'pdf',label:'PDF',Icon:FileText},{id:'print',label:'Print',Icon:Printer}] as const).map(({id,label,Icon})=>
              <button type="button" key={id} aria-pressed={format===id} onClick={()=>setFormat(id)} className={'flex flex-col items-center justify-center gap-2 rounded-md border p-3 text-sm '+(format===id?'border-primary bg-primary/10 text-primary':'hover:bg-muted')}><Icon className="size-5"/>{label}</button>)}
          </div>
        </fieldset>
        <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">Demo-only report. Exports preserve the displayed date basis and limitations. Full exports include all matching rows, not just the current page.</p>
        <div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={()=>onExport(scope,detail,format)}>{format==='print'?<Printer className="size-4"/>:<Download className="size-4"/>}{busy?'Preparing…':format==='print'?'Open Print Preview':'Export Report'}</Button></div>
      </div>
    </DialogContent>
  </Dialog>
}
