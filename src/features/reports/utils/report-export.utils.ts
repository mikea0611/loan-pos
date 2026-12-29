import type { ExportDetail, ExportFormat, ReportColumn, ReportValue, ReportView } from '../types/report.types'
import { createExportSections, excelCell, exportFilename, formatReportValue, sheetLabel } from './report-presentation.utils'

function download(blob: Blob, filename: string) {
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url
  a.download=filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function headerLabel(column: ReportColumn) {
  return column.label+(column.kind==='money'?' (PHP)':column.kind==='percent'?' (%)':'')
}
function pdfText(value: ReportValue, column: ReportColumn) {
  if (value===null) return '-'
  if (typeof value==='number' && column.kind==='money') return value===0?'0.00':(value/100).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2})
  return formatReportValue(value,column.kind)
}
/** Standard PDF font is limited; XLSX and print preview retain original Unicode. */
function safePdf(value: string) {
  return value.replace(/[\u2013\u2014]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"')
    .replace(/₱/g,'PHP ').replace(/[^\x20-\x7E\xA0-\xFF]/g,'?')
}
export async function exportReport(views: readonly ReportView[], detail: ExportDetail, format: ExportFormat) {
  const sections=createExportSections(views,detail)
  const filename=exportFilename(views)
  if (!views.length) throw new Error('Choose a report to export.')
  if (format==='excel') {
    const ExcelJS=(await import('exceljs')).default
    const workbook=new ExcelJS.Workbook()
    const index=workbook.addWorksheet('Report Index')
    index.addRow(['Loan POS — DEMONSTRATION ONLY'])
    index.addRow(['Date basis','See each worksheet for period and current snapshot date.'])
    index.addRow(['Amounts','PHP; money and percentage columns are numeric.'])
    index.addRow(['Export detail',detail])
    for (const view of views) index.addRow([view.title,view.period,view.scope,'Snapshot: '+view.today])
    index.getColumn(1).width=44
    index.getColumn(2).width=60
    index.getColumn(3).width=65
    index.getColumn(4).width=24
    for (const [i,section] of sections.entries()) {
      const sheet=workbook.addWorksheet(sheetLabel(section.title,i))
      sheet.addRow([section.title])
      sheet.addRow([section.report,section.period,section.scope,'Snapshot: '+section.today])
      sheet.addRow([section.description])
      sheet.addRow(section.columns.map(headerLabel))
      const head=sheet.getRow(4)
      head.font={bold:true,color:{argb:'FFFFFFFF'}}
      head.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF14664A'}}
      head.alignment={vertical:'middle',wrapText:true}
      head.height=34
      for (const row of section.rows) sheet.addRow(section.columns.map((column,i)=>excelCell(row[i]??null,column.kind)))
      section.columns.forEach((column,j)=>{
        const c=sheet.getColumn(j+1)
        c.width=column.kind==='text'?Math.min(70,Math.max(16,(column.width??1)*23)):Math.max(18,column.label.length+5)
        if (column.kind==='money') c.numFmt='#,##0.00;[Red]-#,##0.00'
        if (column.kind==='percent') c.numFmt='0.00%;[Red]-0.00%'
      })
      sheet.views=[{state:'frozen',ySplit:4}]
    }
    const buffer=await workbook.xlsx.writeBuffer()
    download(new Blob([new Uint8Array(buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),filename+'.xlsx')
    return
  }
  const {jsPDF}=await import('jspdf')
  const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'})
  const left=9
  const right=9
  const pageWidth=297
  const contentWidth=pageWidth-left-right
  const contentBottom=194
  let y=17
  let page=0
  function wrap(value: string,width: number): string[] {
    return doc.splitTextToSize(safePdf(value),Math.max(width,5)) as string[]
  }
  function startPage() {
    if (page>0) doc.addPage()
    page+=1
    doc.setFontSize(14)
    doc.setTextColor(20,102,74)
    doc.text('Loan POS | Reports & Analytics',left,10)
    doc.setFontSize(8)
    doc.setTextColor(80)
    doc.text('DEMONSTRATION ONLY | Amounts in PHP | Page '+page,left,15)
    doc.text('Use Excel for full Unicode text and numeric data.',left,202)
    y=21
  }
  for (const section of sections) {
    startPage()
    const weights=section.columns.map(c=>c.width??1)
    const totalWeight=weights.reduce((s,v)=>s+v,0)
    const widths=weights.map(w=>contentWidth*w/totalWeight)
    const offsets=widths.map((_,i)=>left+widths.slice(0,i).reduce((s,v)=>s+v,0))
    function heading(continued=false) {
      doc.setTextColor(28,38,33)
      doc.setFontSize(11)
      doc.text(safePdf(section.title+(continued?' (continued)':'')),left,y)
      y+=5
      doc.setFontSize(8)
      for (const line of wrap('Period: '+section.period+' | '+section.scope+' | Current snapshot: '+section.today,contentWidth-2)) {
        doc.text(line,left,y); y+=3.6
      }
      if (!continued) for (const line of wrap(section.description,contentWidth-2)) { doc.text(line,left,y); y+=3.6 }
      y+=2
      const heads=section.columns.map((c,i)=>wrap(headerLabel(c),widths[i]-3))
      const height=Math.max(...heads.map(r=>r.length))*3.4+3
      doc.setFillColor(20,102,74)
      doc.rect(left,y,contentWidth,height,'F')
      doc.setTextColor(255,255,255)
      heads.forEach((lines,i)=>doc.text(lines,offsets[i]+1.5,y+3.5,{lineHeightFactor:1.12}))
      doc.setTextColor(25,35,30)
      y+=height
    }
    heading()
    if (!section.rows.length) {
      doc.setFontSize(9)
      doc.text('No matching records.',left,y+5)
      continue
    }
    for (const [rowIndex,row] of section.rows.entries()) {
      doc.setFontSize(7.5)
      let lines=section.columns.map((c,i)=>wrap(pdfText(row[i]??null,c),widths[i]-3))
      let remaining=Math.max(...lines.map(r=>r.length),1)
      while (remaining>0) {
        if (y+8>contentBottom) { startPage(); heading(true); doc.setFontSize(7.5) }
        const available=Math.max(1,Math.floor((contentBottom-y-3)/3.3))
        const used=Math.min(remaining,available)
        const height=used*3.3+3
        if (rowIndex%2===0) { doc.setFillColor(243,247,245); doc.rect(left,y,contentWidth,height,'F') }
        lines.forEach((cell,i)=>{ const chunk=cell.slice(0,used); if(chunk.length) doc.text(chunk,offsets[i]+1.5,y+3.5,{lineHeightFactor:1.18}) })
        doc.setDrawColor(223,232,227)
        doc.line(left,y+height,left+contentWidth,y+height)
        y+=height
        remaining-=used
        lines=lines.map(cell=>cell.slice(used))
        if (remaining>0) { startPage(); heading(true); doc.setFontSize(7.5) }
      }
    }
  }
  doc.save(filename+'.pdf')
}
