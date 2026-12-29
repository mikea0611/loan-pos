import { csvText, display, type Row } from '../live/live-api'
import type { Column } from '../live/live-commands'

let exportEpoch = 0
// Invalidate any report still being generated when the owner leaves the workspace.
export function invalidatePendingExports() { exportEpoch++ }
function download(blob: Blob, name: string, epoch: number) {
  if (epoch !== exportEpoch) throw new Error('Export cancelled because the owner session ended.')
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  try { link.click() }
  finally {
    link.remove()
    window.setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
}
// Excel only preserves 15 significant decimal digits. Keep larger money as exact text.
export function excelMoney(value: unknown): number | string {
  const raw = String(value)
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(raw)) return display(value)
  const digits = raw.replace(/[-.]/g,'').replace(/^0+/,'')
  return digits.length <= 15 ? Number(raw) : raw
}
export type ExportFormat = 'csv' | 'excel' | 'pdf'
export async function exportTable(title: string, columns: Column[], rows: Row[], today:string, format: ExportFormat) {
  const epoch = exportEpoch
  const name = 'Loan_POS_Local_' + title.replace(/[^a-zA-Z0-9]+/g,'_') + '_' + today
  const labels = columns.map(c=>({...c,label:c.label+(c.money?' (PHP)':'')}))
  if(format==='csv') {
    download(new Blob([csvText(labels,rows)],{type:'text/csv;charset=utf-8'}),name+'.csv',epoch)
    return
  }
  if(format==='excel') {
    const ExcelJS=(await import('exceljs')).default
    const workbook=new ExcelJS.Workbook()
    const sheet=workbook.addWorksheet('Local report')
    sheet.addRow([title+' — LOCAL TEST ONLY'])
    sheet.addRow(['Snapshot date',today])
    sheet.addRow(labels.map(c=>c.label))
    sheet.getRow(3).font={bold:true,color:{argb:'FFFFFFFF'}}
    sheet.getRow(3).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF14664A'}}
    for(const row of rows) sheet.addRow(labels.map(c=>c.money ? excelMoney(row[c.key]) : display(row[c.key])))
    labels.forEach((c,i)=>{ const col=sheet.getColumn(i+1);col.width=Math.max(18,Math.min(35,c.label.length+6));if(c.money)col.numFmt='#,##0.00;[Red]-#,##0.00' })
    sheet.views=[{state:'frozen',ySplit:3}]
    const buffer=await workbook.xlsx.writeBuffer()
    download(new Blob([new Uint8Array(buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),name+'.xlsx',epoch)
    return
  }
  const {jsPDF}=await import('jspdf')
  const {autoTable}=await import('jspdf-autotable')
  const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'})
  const safe=(v:unknown)=>display(v).replace(/₱/g,'PHP ').replace(/[^\u0020-\u007e\u00a0-\u00ff]/g,'?')
  doc.setFontSize(15)
  doc.text(safe(title),14,13)
  doc.setFontSize(10)
  doc.text('LOCAL TEST ONLY | Snapshot: '+today,14,20)
  autoTable(doc,{startY:25,head:[labels.map(c=>safe(c.label))],body:rows.map(row=>labels.map(c=>safe(row[c.key]))),styles:{fontSize:8,overflow:'linebreak'},headStyles:{fillColor:[20,102,74]},horizontalPageBreak:true})
  download(doc.output('blob'),name+'.pdf',epoch)
}
