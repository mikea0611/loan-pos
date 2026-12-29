import { useMemo, useState } from 'react'

import {
  CalendarDays,
  Search,
  X,
  RefreshCw,
  Plus,
  Bell,
  Download,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import {
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs'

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

import {
  borrowerLoanHistoryMockData,
} from '../borrowers/data/borrower-loans.mock'

import {
  usePayments,
} from '../payments/hooks/usePayments'

import {
  calculateCollectionSummary,
  filterCollections,
  searchCollections,
  sortCollections,
  getCollectionToday,
  getCollectionWeek,
} from './utils/collection-dashboard.utils'

import {
  filterReminders,
  sortReminders,
} from './utils/collection-reminder.utils'

import type {
  CollectionScheduleRecord,
  CollectionTab,
  CollectionSort,
} from './types/collection.types'

import type {
  CollectionReminder,
  CollectionReminderStatus,
} from './types/collection-reminder.types'

export default function CollectionsPage() {
  const {
    schedules,
    transactions,
    reminders,
    setReminders,
  } = usePayments()

  // ========================================
  // Collection State
  // ========================================

  const [activeTab, setActiveTab] =
    useState<CollectionTab>('today')

  const [searchTerm, setSearchTerm] =
    useState('')

  const [sort, setSort] =
    useState<CollectionSort>('oldest-due')

  const [selectedDate, setSelectedDate] =
    useState('')

  const [selectedRecord, setSelectedRecord] =
    useState<CollectionScheduleRecord | null>(null)

  const [detailsOpen, setDetailsOpen] =
    useState(false)

  // ========================================
  // Reminder State
  // ========================================

  const [reminderDialogOpen, setReminderDialogOpen] =
    useState(false)

  const [reminderSearch, setReminderSearch] =
    useState('')

  const [reminderStatus, setReminderStatus] =
    useState<'all' | CollectionReminderStatus>('all')

  // ========================================
  // Export State
  // ========================================

  const [exportOpen, setExportOpen] =
    useState(false)

  const today = getCollectionToday()

  // ========================================
  // Collection Summary
  // ========================================

  const summary = useMemo(
    () =>
      calculateCollectionSummary(
        schedules,
        today,
      ),
    [schedules, today],
  )

  // ========================================
  // Collection Calendar
  // ========================================

  const calendarDays = useMemo(
    () =>
      getCollectionWeek(
        new Date(`${today}T12:00:00+08:00`),
        schedules,
      ),
    [schedules, today],
  )

  // ========================================
  // Collection Filters
  // ========================================

  const filteredCollections = useMemo(() => {
    let records = filterCollections(
      schedules,
      activeTab,
      today,
    )

    if (selectedDate) {
      records = records.filter(
        (record) =>
          record.dueDate === selectedDate,
      )
    }

    records = searchCollections(
      records,
      searchTerm,
    )

    return sortCollections(records, sort)
  }, [
    schedules,
    activeTab,
    selectedDate,
    searchTerm,
    sort,
    today,
  ])

  // ========================================
  // Reminder Filters
  // ========================================

  const filteredReminders = useMemo(
    () =>
      sortReminders(
        filterReminders(
          reminders,
          reminderStatus,
          reminderSearch,
        ),
      ),
    [
      reminders,
      reminderStatus,
      reminderSearch,
    ],
  )

  // ========================================
  // Selected Collection Details
  // ========================================

  const selectedLoan = selectedRecord
    ? borrowerLoanHistoryMockData.find(
        (loan) =>
          loan.borrowerCode ===
            selectedRecord.borrowerCode &&
          loan.loanCode ===
            selectedRecord.loanCode,
      ) ?? null
    : null

  const selectedPayments = selectedRecord
    ? transactions.filter(
        (payment) =>
          payment.borrowerCode ===
            selectedRecord.borrowerCode &&
          payment.loanCode ===
            selectedRecord.loanCode,
      )
    : []

  const hasActiveFilters =
    searchTerm.trim().length > 0 ||
    selectedDate.length > 0

  // ========================================
  // Collection Actions
  // ========================================

  function handleViewDetails(
    record: CollectionScheduleRecord,
  ) {
    setSelectedRecord(record)
    setDetailsOpen(true)
  }

  function handleDetailsOpenChange(
    open: boolean,
  ) {
    setDetailsOpen(open)

    if (!open) {
      setSelectedRecord(null)
    }
  }

  function handleResetFilters() {
    setSearchTerm('')
    setSelectedDate('')
    setSort('oldest-due')
    setActiveTab('today')
    setReminderSearch('')
    setReminderStatus('all')
  }

  // ========================================
  // Save Reminder
  // ========================================

  function handleSaveReminder(
    reminder: CollectionReminder,
  ) {
    setReminders((current) => [
      reminder,
      ...current,
    ])

    setReminderDialogOpen(false)
  }

  // ========================================
  // Update Reminder Status
  // ========================================

  function handleReminderStatusChange(
    reminderId: string,
    status: CollectionReminderStatus,
  ) {
    const reminder = reminders.find(
      (record) =>
        record.id === reminderId,
    )

    if (!reminder) {
      return
    }

    if (reminder.status === status) {
      return
    }

    if (
      status === 'Sent' &&
      !window.confirm(
        'Confirm that you have manually sent this reminder to the borrower.',
      )
    ) {
      return
    }

    if (
      status === 'Cancelled' &&
      !window.confirm(
        'Are you sure you want to cancel this reminder?',
      )
    ) {
      return
    }

    const now = new Date().toISOString()

    setReminders((current) =>
      current.map((record) =>
        record.id === reminderId
          ? {
              ...record,

              status,

              updatedAt: now,

              completedAt:
                status === 'Completed'
                  ? record.completedAt ?? now
                  : null,
            }
          : record,
      ),
    )
  }

  // ========================================
  // Add Reminder Follow-up Note
  // ========================================

  function handleAddReminderNote(
    reminder: CollectionReminder,
  ) {
    const note = window.prompt(
      'Enter a follow-up note:',
    )

    if (!note?.trim()) {
      return
    }

    const now = new Date().toISOString()

    setReminders((current) =>
      current.map((record) =>
        record.id === reminder.id
          ? {
              ...record,

              followUpNotes: [
                ...record.followUpNotes,
                note.trim(),
              ],

              updatedAt: now,
            }
          : record,
      ),
    )
  }

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Collections"
        description="Monitor upcoming, due and overdue loan installments."
        actions={
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full sm:w-auto"
              onClick={handleResetFilters}
            >
              <RefreshCw className="size-4" />
              Reset Filters
            </Button>

            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full sm:w-auto"
              onClick={() =>
                setExportOpen(true)
              }
            >
              <Download className="size-4" />
              Export Report
            </Button>

            <Button
              type="button"
              className="min-h-11 w-full sm:w-auto"
              onClick={() =>
                setReminderDialogOpen(true)
              }
            >
              <Plus className="size-4" />
              Create Reminder
            </Button>
          </div>
        }
      />

      <DemoDataNotice />

      {/* Collection Summary */}

      <CollectionSummaryCards
        summary={summary}
      />

      {/* Collection Calendar */}

      <CollectionWeekCalendar
        days={calendarDays}
        selectedDate={selectedDate}
        onDateSelect={setSelectedDate}
      />

      {/* Collection Schedules */}

      <section className="min-w-0 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">
              Collection Schedules
            </h2>

            <p className="text-sm text-muted-foreground">
              Review installments and remaining balances.
            </p>
          </div>

          <p className="text-sm text-muted-foreground">
            {filteredCollections.length} matching records
          </p>
        </div>

        {/* Collection Tabs */}

        <Tabs
          value={activeTab}
          onValueChange={(value) => {
            setActiveTab(
              value as CollectionTab,
            )

            setSelectedDate('')
          }}
        >
          <div className="overflow-x-auto">
            <TabsList className="grid h-auto min-w-[500px] grid-cols-4">
              <TabsTrigger
                value="today"
                className="min-h-10"
              >
                Today ({summary.dueTodayCount})
              </TabsTrigger>

              <TabsTrigger
                value="upcoming"
                className="min-h-10"
              >
                Upcoming ({summary.upcomingCount})
              </TabsTrigger>

              <TabsTrigger
                value="delayed"
                className="min-h-10"
              >
                Delayed ({summary.overdueCount})
              </TabsTrigger>

              <TabsTrigger
                value="all"
                className="min-h-10"
              >
                All Schedules
              </TabsTrigger>
            </TabsList>
          </div>
        </Tabs>

        {/* Search and Sorting */}

        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

            <Input
              type="search"
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
              placeholder="Search borrower, loan or installment..."
              className="h-11 pl-9 pr-10"
              aria-label="Search collections"
            />

            {searchTerm && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Clear search"
                className="absolute right-1 top-1/2 size-8 -translate-y-1/2"
                onClick={() =>
                  setSearchTerm('')
                }
              >
                <X className="size-4" />
              </Button>
            )}
          </div>

          <Select
            value={sort}
            onValueChange={(value) =>
              setSort(value as CollectionSort)
            }
          >
            <SelectTrigger
              aria-label="Sort collection schedules"
              className="min-h-11 w-full sm:w-[210px]"
            >
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="oldest-due">
                Oldest Due Date
              </SelectItem>

              <SelectItem value="newest-due">
                Newest Due Date
              </SelectItem>

              <SelectItem value="highest-balance">
                Highest Remaining Balance
              </SelectItem>

              <SelectItem value="borrower-asc">
                Borrower Name A–Z
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Selected Date */}

        {selectedDate && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
            <div className="flex items-center gap-2 text-sm">
              <CalendarDays className="size-4 text-primary" />

              <span>
                Showing schedules for{' '}
                <strong>{selectedDate}</strong>
              </span>
            </div>

            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                setSelectedDate('')
              }
            >
              Clear Date
            </Button>
          </div>
        )}

        {/* Clear Filters */}

        {hasActiveFilters && (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchTerm('')
                setSelectedDate('')
              }}
            >
              Clear Search and Date Filters
            </Button>
          </div>
        )}

        {/* Collection Records */}

        {filteredCollections.length > 0 && (
          <>
            {/* Desktop Table */}

            <div className="hidden xl:block">
              <CollectionScheduleTable
                records={filteredCollections}
                today={today}
                onViewDetails={handleViewDetails}
              />
            </div>

            {/* Mobile and Tablet Cards */}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:hidden">
              {filteredCollections.map((record) => (
                <CollectionMobileCard
                  key={record.id}
                  record={record}
                  today={today}
                  onViewDetails={handleViewDetails}
                />
              ))}
            </div>
          </>
        )}

        {/* Empty Collection State */}

        {filteredCollections.length === 0 && (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <CalendarDays className="mx-auto mb-3 size-9 text-muted-foreground" />

            <h3 className="font-semibold">
              No collection schedules found
            </h3>

            <p className="mt-1 text-sm text-muted-foreground">
              No installments match your selected tab,
              search or date.
            </p>

            <Button
              type="button"
              variant="outline"
              className="mt-4"
              onClick={handleResetFilters}
            >
              Reset Filters
            </Button>
          </div>
        )}
      </section>

      {/* Borrower Reminders */}

      <section
        aria-labelledby="collection-reminders-heading"
        className="min-w-0 space-y-4 border-t pt-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="collection-reminders-heading"
              className="flex items-center gap-2 text-lg font-semibold"
            >
              <Bell className="size-5 text-primary" />

              Borrower Reminders
            </h2>

            <p className="text-sm text-muted-foreground">
              Manage manual payment reminders and borrower follow-ups.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setReminderDialogOpen(true)
            }
          >
            <Plus className="size-4" />
            Create Reminder
          </Button>
        </div>

        {/* Reminder Summary */}

        <CollectionReminderSummary
          reminders={reminders}
          today={today}
        />

        {/* Reminder Search and Filters */}

        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

            <Input
              type="search"
              value={reminderSearch}
              onChange={(event) =>
                setReminderSearch(
                  event.target.value,
                )
              }
              placeholder="Search reminders, borrowers or loan references..."
              aria-label="Search reminders"
              className="h-11 pl-9 pr-10"
            />

            {reminderSearch && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Clear reminder search"
                className="absolute right-1 top-1/2 size-8 -translate-y-1/2"
                onClick={() =>
                  setReminderSearch('')
                }
              >
                <X className="size-4" />
              </Button>
            )}
          </div>

          <Select
            value={reminderStatus}
            onValueChange={(value) =>
              setReminderStatus(
                value as
                  | 'all'
                  | CollectionReminderStatus,
              )
            }
          >
            <SelectTrigger
              aria-label="Filter reminder status"
              className="min-h-11 w-full sm:w-[200px]"
            >
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="all">
                All Reminders
              </SelectItem>

              <SelectItem value="Pending">
                Pending
              </SelectItem>

              <SelectItem value="Sent">
                Sent
              </SelectItem>

              <SelectItem value="Completed">
                Completed
              </SelectItem>

              <SelectItem value="Cancelled">
                Cancelled
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Reminder Records */}

        <CollectionRemindersTable
          reminders={filteredReminders}
          onStatusChange={handleReminderStatusChange}
          onAddNote={handleAddReminderNote}
        />
      </section>

      {/* Collection Details Dialog */}

      <CollectionDetailsDialog
        record={selectedRecord}
        loan={selectedLoan}
        payments={selectedPayments}
        today={today}
        open={detailsOpen}
        onOpenChange={handleDetailsOpenChange}
      />

      {/* Create Reminder Dialog */}

      <CollectionReminderDialog
        open={reminderDialogOpen}
        onOpenChange={setReminderDialogOpen}
        onSave={handleSaveReminder}
      />

      {/* Collection Export Dialog */}

      {exportOpen && (
        <CollectionExportDialog
          open={exportOpen}
          onOpenChange={setExportOpen}
          schedules={schedules}
          today={today}
          filters={{
            tab: activeTab,
            searchTerm,
            sort,
            selectedDate,
          }}
        />
      )}
    </div>
  )
}