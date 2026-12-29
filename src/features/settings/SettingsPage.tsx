import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Settings,Landmark,Wallet,Bell,Database,History } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import DemoDataNotice from '@/components/shared/DemoDataNotice'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card,CardHeader,CardTitle,CardContent } from '@/components/ui/card'
import { usePayments } from '../payments/hooks/usePayments'
import { getLoanToday } from '../loans/utils/loan-calculations.utils'
import { dateFormats } from './types/settings.types'
import type { DateFormat,NotificationSettings,Preferences } from './types/settings.types'
import { useAdminSettings } from './hooks/useAdminSettings'
import { getPreferenceStorageAvailable,savePreferences } from './utils/settings.store'
import { addMethod,displayDate,validateRate } from './utils/settings.utils'
import { buildAlerts,sessionActivity } from './utils/activity.utils'
import BackupPanel from './components/BackupPanel'
import ImportWizard from './components/ImportWizard'
import ActivityHistory from './components/ActivityHistory'
const tabs=[{name:'General',icon:Settings},{name:'Loan Configuration',icon:Landmark},{name:'Payment Settings',icon:Wallet},{name:'Notifications',icon:Bell},{name:'Data & Backup',icon:Database},{name:'Activity History',icon:History}] as const
type Tab=typeof tabs[number]['name']
const notificationLabels:Record<Exclude<keyof NotificationSettings,'leadDays'>,string>={enabled:'Enable in-system notifications',dueToday:'Installments due today',upcoming:'Upcoming collections',overdue:'Overdue installments',reminders:'Manual borrower reminders',financial:'Funding warnings',reconciliation:'Unresolved cash counts'}
function PreferencesPanel({preferences,tab}:{preferences:Preferences;tab:Tab}) {
  const [draft,setDraft]=useState(()=>structuredClone(preferences))
  const [newMethod,setNewMethod]=useState('')
  const {captureSession}=usePayments()
  const alerts=buildAlerts(captureSession(),preferences.notifications,getLoanToday())
  function update<K extends keyof Preferences>(key:K,value:Preferences[K]) {setDraft(p=>({...p,[key]:value}))}
  function save() {
    try {
      savePreferences({...draft,monthlyRate:validateRate(draft.monthlyRate)},tab)
      toast.success('Settings saved.',{description:getPreferenceStorageAvailable()?'Preferences are stored in this browser.':'Browser storage is unavailable; preferences apply to this session only.'})
    } catch(e){toast.error(e instanceof Error?e.message:'Unable to save settings.')}
  }
  return <div className="space-y-4"><Card><CardHeader><CardTitle>{tab}</CardTitle></CardHeader><CardContent className="space-y-5">
    {tab==='General'&&<><div className="grid gap-4 sm:grid-cols-3">{[['Application','Loan POS'],['Currency','PHP — Philippine peso'],['Time zone','Asia/Manila']].map(([label,value])=><div key={label} className="rounded-md border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="font-medium">{value}</p></div>)}</div><label className="block max-w-sm space-y-2 text-sm">Date display format<select className="h-10 w-full rounded-md border bg-background px-3" value={draft.dateFormat} onChange={e=>update('dateFormat',e.target.value as DateFormat)}>{dateFormats.map(f=><option key={f}>{f}</option>)}</select></label><p className="text-sm">Preview: <span className="font-semibold">{displayDate(getLoanToday(),draft.dateFormat)}</span></p><p className="text-xs text-muted-foreground">Applied to shared date formatting; native date inputs, stored ISO dates and some legacy report columns keep their original formats. Branding and accounting currency are fixed.</p></>}
    {tab==='Loan Configuration'&&<><label className="block max-w-sm space-y-2 text-sm">Default flat monthly interest (%)<Input inputMode="decimal" value={draft.monthlyRate} onChange={e=>update('monthlyRate',e.target.value)}/></label><p className="text-sm text-muted-foreground">Used when opening a new standard monthly loan draft. Existing agreements and drafts remain unchanged.</p><h3 className="font-semibold">Approved calculation and allocation rules</h3><dl className="grid gap-3 sm:grid-cols-2">{[['Installments','4 weekly installments per standard month; custom weekly terms supported'],['Interest','Flat agreed interest, not compounding'],['Rounding','Whole-peso regular installments; exact remaining final installment'],['Allocation','Oldest due installment first; future credits are advances'],['Penalty','Separate from loan balance'],['Early settlement','Remaining interest first; waivers from final outstanding installment backward (approved design)']].map(([label,value])=><div className="rounded-md border p-3" key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="text-sm font-medium">{value}</dd></div>)}</dl></>}
    {tab==='Payment Settings'&&<><p className="text-sm text-muted-foreground">Disable a method rather than deleting it. Historical payment labels remain intact.</p>{draft.paymentMethods.map(m=><div className="flex items-center justify-between rounded-md border p-3" key={m.id}><div><p className="font-medium">{m.name}</p><p className="text-xs text-muted-foreground">{m.active?'Enabled':'Disabled'}</p></div><Button variant="outline" size="sm" onClick={()=>update('paymentMethods',draft.paymentMethods.map(r=>r.id===m.id?{...r,active:!r.active}:r))}>{m.active?'Disable':'Enable'}</Button></div>)}<div className="flex gap-2"><Input aria-label="New payment method" placeholder="New payment method" value={newMethod} onChange={e=>setNewMethod(e.target.value)}/><Button variant="outline" onClick={()=>{try{update('paymentMethods',addMethod(draft.paymentMethods,newMethod));setNewMethod('')}catch(e){toast.error(e instanceof Error?e.message:'Invalid method.')}}}>Add</Button></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.allowManualMethod} onChange={e=>update('allowManualMethod',e.target.checked)}/>Allow manual payment method entry</label></>}
    {tab==='Notifications'&&<><p className="text-sm text-muted-foreground">In-system alerts only. Borrower reminders are managed manually in Collections. No automatic SMS, email or external delivery.</p>{Object.entries(notificationLabels).map(([k,label])=>{const key=k as keyof typeof notificationLabels;return <label key={k} className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" checked={draft.notifications[key]} disabled={key!=='enabled'&&!draft.notifications.enabled} onChange={e=>update('notifications',{...draft.notifications,[key]:e.target.checked})}/>{label}</label>})}<label className="block max-w-xs space-y-2 text-sm">Upcoming reminder lead time (days)<Input type="number" min={0} max={30} value={Number.isNaN(draft.notifications.leadDays)?'':draft.notifications.leadDays} onChange={e=>update('notifications',{...draft.notifications,leadDays:e.target.value===''?NaN:Number(e.target.value)})}/></label></>}
    <div className="flex flex-wrap justify-end gap-2 border-t pt-4"><Button variant="outline" onClick={()=>setDraft(structuredClone(preferences))}>Discard changes</Button><Button onClick={save}>Save changes</Button></div>
  </CardContent></Card>{tab==='Notifications'&&<Card><CardHeader><CardTitle>Current in-system alerts</CardTitle></CardHeader><CardContent className="space-y-2">{alerts.length?alerts.map(a=><div key={a.id} className="flex items-center justify-between gap-3 rounded-md border p-3"><div><p className="font-medium">{a.title}</p><p className="text-xs text-muted-foreground">{a.description}</p></div><Button asChild size="sm" variant="outline"><Link to={a.href}>Review</Link></Button></div>):<p className="text-sm text-muted-foreground">No enabled alerts currently require attention.</p>}</CardContent></Card>}</div>
}
export default function SettingsPage() {
  const [tab,setTab]=useState<Tab>('General')
  const admin=useAdminSettings()
  const {captureSession}=usePayments()
  return <div className="min-w-0 space-y-6"><PageHeader title="Settings & Administration" description="Manage lending preferences, data safeguards and activity history."/><DemoDataNotice/><div className="flex flex-wrap gap-2" role="group" aria-label="Settings sections">{tabs.map(t=><Button key={t.name} variant={tab===t.name?'default':'outline'} aria-pressed={tab===t.name} onClick={()=>setTab(t.name)}><t.icon className="size-4" aria-hidden="true"/>{t.name}</Button>)}</div>
    {tab==='Data & Backup'?<div className="space-y-4"><BackupPanel/><ImportWizard/></div>:tab==='Activity History'?<ActivityHistory records={sessionActivity(captureSession(),admin)}/>:<PreferencesPanel key={tab+JSON.stringify(admin.preferences)} tab={tab} preferences={admin.preferences}/>}
  </div>
}
