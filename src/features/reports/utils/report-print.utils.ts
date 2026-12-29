import type { ExportDetail, ReportView } from '../types/report.types'
import { createExportSections, formatReportValue } from './report-presentation.utils'

/** Open synchronously inside a real click so popup blocking does not lose the print action. */
export function printReports(views: readonly ReportView[], detail: ExportDetail) {
  if (!views.length) throw new Error('No report selected.')
  const preview=window.open('about:blank','_blank')
  if (!preview) throw new Error('Allow popups for the report print preview.')
  preview.opener=null
  const d=preview.document
  d.title='Loan POS - Report Preview'
  const style=d.createElement('style')
  style.textContent=`
    *{box-sizing:border-box} body{font-family:Arial,sans-serif;margin:16px;color:#17251d;background:white}
    @page{size:A4 landscape;margin:9mm}
    h1{color:#14664a;font-size:20px;margin:0 0 8px} h2{font-size:15px;margin:0 0 6px}
    p{font-size:11px;margin:0 0 8px;overflow-wrap:anywhere} .report{margin:18px 0;break-before:page}
    .report:first-of-type{break-before:auto} table{border-collapse:collapse;width:100%;font-size:10px;table-layout:auto}
    th,td{border:1px solid #d9e2dd;padding:5px;vertical-align:top;overflow-wrap:anywhere}
    th{background:#e5f2e9;text-align:left} td.num{text-align:right;white-space:nowrap}
    thead{display:table-header-group} tr{break-inside:avoid} .notice{color:#8d560e;font-weight:bold}
    button{padding:9px 14px;margin-bottom:14px;cursor:pointer}
    @media print{button{display:none} body{margin:0} .report{margin:0}}
  `
  d.head.appendChild(style)
  function addText<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement,tag: K,value: string) {
    const element=d.createElement(tag)
    element.textContent=value
    parent.appendChild(element)
    return element
  }
  const root=d.body
  const print=addText(root,'button','Print / Save as PDF')
  print.addEventListener('click',()=>preview.print())
  addText(root,'h1','Loan POS — Reports & Analytics')
  addText(root,'p','DEMONSTRATION ONLY. All monetary values are in PHP.').className='notice'
  for (const section of createExportSections(views,detail)) {
    const article=d.createElement('section')
    article.className='report'
    root.appendChild(article)
    addText(article,'h2',section.title)
    addText(article,'p',section.period+' | '+section.scope+' | Current snapshot: '+section.today)
    addText(article,'p',section.description)
    if (!section.rows.length) { addText(article,'p','No matching records.'); continue }
    const table=d.createElement('table')
    const head=table.createTHead().insertRow()
    for (const col of section.columns) addText(head,'th',col.label+(col.kind==='money'?' (PHP)':''))
    const body=table.createTBody()
    for (const row of section.rows) {
      const tr=body.insertRow()
      section.columns.forEach((col,i)=>{
        const cell=addText(tr,'td',row[i]===null||row[i]===undefined?'-':formatReportValue(row[i],col.kind))
        if(col.kind!=='text') cell.className='num'
      })
    }
    article.appendChild(table)
  }
  preview.focus()
}
