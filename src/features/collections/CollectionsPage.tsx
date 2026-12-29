import { useMemo, useState } from 'react'
import { CalendarDays, Search, X, RefreshCw, Plus, Bell, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import PageHeader from '@/components/shared/PageHeader'
import DemoDataNotice from '@/components/shared/DemoDataNotice'
import CollectionSummaryCards from './components/CollectionSummaryCards'
import CollectionWeekCalendar from './components/CollectionWeekCalendar'
import CollectionScheduleTable from './components/CollectionScheduleTable'
import CollectionMobileCard from './components/CollectionMobileCard'
import CollectionDetailsDialog from './components/CollectionDetailsDialog'
import CollectionReminderSummary from './components/CollectionReminderSummary'
import CollectionRemindersTable from './components/CollectionRemindersTable'
import CollectionReminderDialog from './components/CollectionReminderDialog'
import CollectionExportDialog from './components/CollectionExportDialog'
import { usePayments } from '../payments/hooks/usePayments'
import { calculateCollectionSummary, filterCollections, searchCollections, sortCollections, getCollectionToday, getCollectionWeek } from './utils/collection-dashboard.utils'
import { filterReminders, sortReminders } from './utils/collection-reminder.utils'
import type { CollectionScheduleRecord, CollectionTab, CollectionSort } from './types/collection.types'
import type { CollectionReminder, CollectionReminderStatus } from './types/collection-reminder.types'

export default function CollectionsPage() {
  const { schedules, transactions, reminders, setReminders, loanHistory } = usePayments()
  const [activeTab,setActiveTab] = useState<CollectionTab>('today')
  const [searchTerm,setSearchTerm] = useState('')
  const [sort,setSort] = useState<CollectionSort>('oldest-due')
  const [selectedDate,setSelectedDate] = useState('')
  const [selectedRecordId,setSelectedRecordId] = useState<string|null>(null)
  const [detailsOpen,setDetailsOpen] = useState(false)
  const [reminderDialogOpen,setReminderDialogOpen] = useState(false)
  const [reminderSearch,setReminderSearch] = useState('')
  const [reminderStatus,setReminderStatus] = useState<'all'|CollectionReminderStatus>('all')
  const [exportOpen,setExportOpen] = useState(false)
  const today = getCollectionToday()
  const summary = useMemo(()=>calculateCollectionSummary(schedules,today),[schedules,today])
  const calendarDays = useMemo(()=>getCollectionWeek(new Date(`${today}T12:00:00+08:00`),schedules),[schedules,today])
  const filteredCollections = useMemo(()=>{
    let records=filterCollections(schedules,activeTab,today)
    if(selectedDate)records=records.filter((r)=>r.dueDate===selectedDate)
    return sortCollections(searchCollections(records,searchTerm),sort)
  },[schedules,activeTab,today,selectedDate,searchTerm,sort])
  const filteredReminders=useMemo(()=>sortReminders(filterReminders(reminders,reminderStatus,reminderSearch)),[reminders,reminderStatus,reminderSearch])
  const selectedRecord=schedules.find((r)=>r.id===selectedRecordId)??null
  const selectedLoan=selectedRecord?loanHistory.find((l)=>l.borrowerCode===selectedRecord.borrowerCode&&l.loanCode===selectedRecord.loanCode)??null:null
  const selectedPayments=selectedRecord?transactions.filter((p)=>p.borrowerCode===selectedRecord.borrowerCode&&p.loanCode===selectedRecord.loanCode):[]
  function resetFilters(){setSearchTerm('');setSelectedDate('');setSort('oldest-due');setActiveTab('today');setReminderSearch('');setReminderStatus('all')}
  function viewDetails(record:CollectionScheduleRecord){setSelectedRecordId(record.id);setDetailsOpen(true)}
  function saveReminder(reminder:CollectionReminder){setReminders((current)=>[reminder,...current]);setReminderDialogOpen(false)}
  function changeReminderStatus(id:string,status:CollectionReminderStatus) {
    const reminder=reminders.find((r)=>r.id===id)
    if(!reminder||reminder.status===status)return
    if(status==='Sent'&&!window.confirm('Confirm that you have manually sent this reminder to the borrower.'))return
    if(status==='Cancelled'&&!window.confirm('Are you sure you want to cancel this reminder?'))return
    const now=new Date().toISOString()
    setReminders((current)=>current.map((r)=>r.id===id?{...r,status,updatedAt:now,completedAt:status==='Completed'?r.completedAt??now:null}:r))
  }
  function addReminderNote(reminder:CollectionReminder) {
    const note=window.prompt('Enter a follow-up note:')
    if(!note?.trim())return
    const now=new Date().toISOString()
    setReminders((current)=>current.map((r)=>r.id===reminder.id?{...r,followUpNotes:[...r.followUpNotes,note.trim()],updatedAt:now}:r))
  }
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader title="Collections" description="Monitor upcoming, due and overdue loan installments." actions={<div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button variant="outline" className="min-h-11" onClick={resetFilters}><RefreshCw className="size-4"/>Reset Filters</Button>
        <Button variant="outline" className="min-h-11" onClick={()=>setExportOpen(true)}><Download className="size-4"/>Export Report</Button>
        <Button className="min-h-11" onClick={()=>setReminderDialogOpen(true)}><Plus className="size-4"/>Create Reminder</Button>
      </div>}/>
      <DemoDataNotice/>
      <CollectionSummaryCards summary={summary}/>
      <CollectionWeekCalendar days={calendarDays} selectedDate={selectedDate} onDateSelect={setSelectedDate}/>
      <section className="space-y-4 min-w-0">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-lg font-semibold">Collection Schedules</h2><p className="text-sm text-muted-foreground">Review installments and remaining balances.</p></div><p className="text-sm text-muted-foreground">{filteredCollections.length} matching records</p></div>
        <Tabs value={activeTab} onValueChange={(v)=>{setActiveTab(v as CollectionTab);setSelectedDate('')}}><div className="overflow-x-auto"><TabsList className="grid h-auto min-w-[500px] grid-cols-4"><TabsTrigger value="today" className="min-h-10">Today ({summary.dueTodayCount})</TabsTrigger><TabsTrigger value="upcoming" className="min-h-10">Upcoming ({summary.upcomingCount})</TabsTrigger><TabsTrigger value="delayed" className="min-h-10">Delayed ({summary.overdueCount})</TabsTrigger><TabsTrigger value="all" className="min-h-10">All Schedules</TabsTrigger></TabsList></div></Tabs>
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input type="search" value={searchTerm} onChange={(e)=>setSearchTerm(e.target.value)} placeholder="Search borrower, loan or installment..." className="h-11 pl-9 pr-10" aria-label="Search collections"/>{searchTerm&&<Button variant="ghost" size="icon" aria-label="Clear search" className="absolute right-1 top-1/2 size-8 -translate-y-1/2" onClick={()=>setSearchTerm('')}><X className="size-4"/></Button>}</div>
          <Select value={sort} onValueChange={(v)=>setSort(v as CollectionSort)}><SelectTrigger aria-label="Sort collection schedules" className="min-h-11 w-full sm:w-[210px]"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="oldest-due">Oldest Due Date</SelectItem><SelectItem value="newest-due">Newest Due Date</SelectItem><SelectItem value="highest-balance">Highest Remaining Balance</SelectItem><SelectItem value="borrower-asc">Borrower Name A–Z</SelectItem></SelectContent></Select>
        </div>
        {selectedDate&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3"><span className="flex items-center gap-2 text-sm"><CalendarDays className="size-4 text-primary"/>Showing schedules for <strong>{selectedDate}</strong></span><Button size="sm" variant="ghost" onClick={()=>setSelectedDate('')}>Clear Date</Button></div>}
        {(searchTerm.trim()||selectedDate)&&<div className="flex justify-end"><Button variant="ghost" size="sm" onClick={()=>{setSearchTerm('');setSelectedDate('')}}>Clear Search and Date Filters</Button></div>}
        {filteredCollections.length>0?<><div className="hidden xl:block"><CollectionScheduleTable records={filteredCollections} today={today} onViewDetails={viewDetails}/></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:hidden">{filteredCollections.map((record)=><CollectionMobileCard key={record.id} record={record} today={today} onViewDetails={viewDetails}/>)}</div></>:<div className="rounded-lg border border-dashed p-10 text-center"><CalendarDays className="mx-auto mb-3 size-9 text-muted-foreground"/><h3 className="font-semibold">No collection schedules found</h3><p className="mt-1 text-sm text-muted-foreground">No installments match your selected filters.</p><Button variant="outline" className="mt-4" onClick={resetFilters}>Reset Filters</Button></div>}
      </section>
      <section aria-labelledby="collection-reminders-heading" className="min-w-0 space-y-4 border-t pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 id="collection-reminders-heading" className="flex items-center gap-2 text-lg font-semibold"><Bell className="size-5 text-primary"/>Borrower Reminders</h2><p className="text-sm text-muted-foreground">Manage manual payment reminders and borrower follow-ups.</p></div><Button variant="outline" onClick={()=>setReminderDialogOpen(true)}><Plus className="size-4"/>Create Reminder</Button></div>
        <CollectionReminderSummary reminders={reminders} today={today}/>
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input type="search" className="h-11 pl-9 pr-10" aria-label="Search reminders" placeholder="Search reminders, borrowers or loan references..." value={reminderSearch} onChange={(e)=>setReminderSearch(e.target.value)}/>{reminderSearch&&<Button variant="ghost" size="icon" aria-label="Clear reminder search" className="absolute right-1 top-1/2 size-8 -translate-y-1/2" onClick={()=>setReminderSearch('')}><X className="size-4"/></Button>}</div>
          <Select value={reminderStatus} onValueChange={(v)=>setReminderStatus(v as 'all'|CollectionReminderStatus)}><SelectTrigger aria-label="Filter reminder status" className="min-h-11 w-full sm:w-[200px]"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All Reminders</SelectItem><SelectItem value="Pending">Pending</SelectItem><SelectItem value="Sent">Sent</SelectItem><SelectItem value="Completed">Completed</SelectItem><SelectItem value="Cancelled">Cancelled</SelectItem></SelectContent></Select>
        </div>
        <CollectionRemindersTable reminders={filteredReminders} onStatusChange={changeReminderStatus} onAddNote={addReminderNote}/>
      </section>
      <CollectionDetailsDialog record={selectedRecord} loan={selectedLoan} payments={selectedPayments} today={today} open={detailsOpen} onOpenChange={(open)=>{setDetailsOpen(open);if(!open)setSelectedRecordId(null)}}/>
      <CollectionReminderDialog open={reminderDialogOpen} onOpenChange={setReminderDialogOpen} onSave={saveReminder}/>
      {exportOpen&&<CollectionExportDialog open={exportOpen} onOpenChange={setExportOpen} schedules={schedules} today={today} filters={{tab:activeTab,searchTerm,sort,selectedDate}}/>}
    </div>
  )
}
