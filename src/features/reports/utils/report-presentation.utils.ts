import type { ReportChart, ReportColumn, ReportValue, ReportView, ValueKind, ExportDetail } from '../types/report.types'

const php = new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',minimumFractionDigits:2,maximumFractionDigits:2})
const integer = new Intl.NumberFormat('en-PH',{maximumFractionDigits:0})
export function formatReportValue(value: ReportValue, kind: ValueKind): string {
  if (value === null) return 'N/A'
  if (typeof value === 'string') return value
  if (kind === 'money') return php.format(value/100)
  if (kind === 'percent') return value.toFixed(2)+'%'
  if (kind === 'count') return integer.format(value)
  return String(value)
}
export function chartRows(chart: ReportChart) {
  const months=[...new Set(chart.series.flatMap(s=>s.values.map(r=>r.month)))].sort()
  const maps=chart.series.map(s=>new Map(s.values.map(r=>[r.month,r.amount])))
  return months.map(month=>({
    month,
    ...Object.fromEntries(maps.map((values,i)=>['series'+i,(values.get(month)??0)/100])),
  }))
}

export interface ExportSection {
  title: string
  description: string
  columns: ReportColumn[]
  rows: ReportValue[][]
  report: string
  period: string
  scope: string
  today: string
}
export function createExportSections(views: readonly ReportView[], detail: ExportDetail): ExportSection[] {
  const sections: ExportSection[]=[]
  for (const view of views) {
    const metadata={report:view.tab,period:view.period,scope:view.scope,today:view.today}
    // Each metric keeps its own unit; the display string is backed by a typed numeric column.
    const metricColumns: ReportColumn[]=[
      {label:'Metric',kind:'text',width:2},
      {label:'Amount',kind:'money',width:1.2},
      {label:'Count',kind:'count',width:0.8},
      {label:'Percentage',kind:'percent',width:1},
      {label:'Other / unavailable',kind:'text',width:1},
      {label:'Basis',kind:'text',width:2},
    ]
    sections.push({
      ...metadata,title:view.title+' Summary',description:'Report metrics and calculation basis.',
      columns:metricColumns,rows:view.metrics.map(r=>[r.label,r.kind==='money'?r.value:null,r.kind==='count'?r.value:null,
        r.kind==='percent'?r.value:null,r.value===null?'N/A':r.kind==='text'?r.value:'',r.note??'']),
    })
    for (const chart of view.charts) {
      const months=[...new Set(chart.series.flatMap(s=>s.values.map(r=>r.month)))].sort()
      const maps=chart.series.map(s=>new Map(s.values.map(r=>[r.month,r.amount])))
      sections.push({...metadata,title:chart.title,description:chart.description,
        columns:[{label:'Effective / due month',kind:'text'},...chart.series.map(r=>({label:r.label,kind:'money' as const}))],
        rows:months.map(month=>[month,...maps.map(map=>map.get(month)??0)])})
    }
    if (detail==='full') for (const t of view.tables) sections.push({...metadata,title:t.title,description:t.description,columns:t.columns,rows:t.rows})
    sections.push({...metadata,title:view.tab+' - Notes',description:'Limitations and interpretation.',
      columns:[{label:'Report notes',kind:'text'}],rows:view.notes.map(note=>[note])})
  }
  return sections
}
export function excelCell(value: ReportValue, kind: ValueKind): string|number|null {
  if (value===null) return null
  if (typeof value==='number'&&kind==='money') return value/100
  if (typeof value==='number'&&kind==='percent') return value/100
  return value
}
export function exportFilename(views: readonly ReportView[]) {
  if (views.length>1) return 'Loan_POS_Complete_Business_Reports'
  const view=views[0]
  const name=(view?.tab??'Report').replace(/[^A-Za-z0-9]+/g,'_').replace(/_+$/,'')
  return 'Loan_POS_'+name+'_Report'
}
export function sheetLabel(title: string, index: number) {
  return (String(index+1).padStart(2,'0')+' '+title.replace(/[\\/*?:[\]]/g,' ')).slice(0,31)
}
