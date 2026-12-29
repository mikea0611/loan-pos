import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ReportChart } from '../types/report.types'
import { chartRows } from '../utils/report-presentation.utils'

const pesos = new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:2})
const compact = new Intl.NumberFormat('en-PH',{notation:'compact',maximumFractionDigits:1})

function ReportChartCard({chart}:{chart:ReportChart}) {
  const rows=chartRows(chart)
  return <Card className="min-w-0">
    <CardHeader className="pb-3"><CardTitle className="text-base">{chart.title}</CardTitle><CardDescription>{chart.description}</CardDescription></CardHeader>
    <CardContent>
      {rows.length===0?<div className="flex h-52 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">No dated records to chart.</div>:
        <div className="w-full overflow-x-auto">
          <div style={{minWidth:Math.max(320,rows.length*65),height:260}}>
            <ResponsiveContainer width="100%" height="100%">
              {chart.style==='line'?
                <LineChart data={rows} margin={{top:10,right:15,left:4,bottom:4}}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e0e7e3"/>
                  <XAxis dataKey="month" tick={{fontSize:11}}/><YAxis tick={{fontSize:11}} tickFormatter={v=>compact.format(Number(v))} width={58}/>
                  <Tooltip formatter={v=>typeof v==='number'?pesos.format(v):String(v??'')}/><Legend wrapperStyle={{fontSize:12}}/>
                  {chart.series.map((series,i)=><Line key={series.label} name={series.label} dataKey={'series'+i} stroke={series.color} type="linear" dot={{r:3}} strokeWidth={2.4} isAnimationActive={false}/>)}
                </LineChart>:
                <BarChart data={rows} margin={{top:10,right:15,left:4,bottom:4}}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e0e7e3"/>
                  <XAxis dataKey="month" tick={{fontSize:11}}/><YAxis tick={{fontSize:11}} tickFormatter={v=>compact.format(Number(v))} width={58}/>
                  <Tooltip formatter={v=>typeof v==='number'?pesos.format(v):String(v??'')}/><Legend wrapperStyle={{fontSize:12}}/>
                  {chart.series.map((series,i)=><Bar key={series.label} name={series.label} dataKey={'series'+i} fill={series.color} radius={[3,3,0,0]} maxBarSize={36} isAnimationActive={false}/>)}
                </BarChart>}
            </ResponsiveContainer>
          </div>
        </div>}
      <p className="mt-1 text-xs text-muted-foreground">PHP · Months with matching records. Exact figures are available in exported chart data.</p>
    </CardContent>
  </Card>
}
export default function ReportCharts({charts}:{charts:ReportChart[]}) {
  if(!charts.length)return null
  return <div className={'grid min-w-0 gap-4 '+(charts.length>1?'xl:grid-cols-2':'')}>{charts.map(chart=><ReportChartCard key={chart.id} chart={chart}/>)}</div>
}
