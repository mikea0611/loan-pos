import { useState } from 'react'

import {
  Download,
  FileText,
  FileSpreadsheet,
  AlertCircle,
  Loader2,
} from 'lucide-react'

import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'

import {
  formatCurrency,
} from '@/utils/formatters'

import {
  buildCollectionReport,
  validateCollectionReportFilters,
  collectionReportTabLabels,
  collectionReportSortLabels,
} from '../utils/collection-report.utils'

import type {
  CollectionReportFilters,
} from '../utils/collection-report.utils'

import type {
  CollectionScheduleRecord,
} from '../types/collection.types'

type ExportFormat = 'pdf' | 'excel'

interface CollectionExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void

  schedules: CollectionScheduleRecord[]

  today: string

  filters: Omit<
    CollectionReportFilters,
    'startDate' | 'endDate'
  >
}

export default function CollectionExportDialog({
  open,
  onOpenChange,
  schedules,
  today,
  filters,
}: CollectionExportDialogProps) {
  const [startDate, setStartDate] =
    useState('')

  const [endDate, setEndDate] =
    useState('')

  const [exportFormat, setExportFormat] =
    useState<ExportFormat>('excel')

  const [isExporting, setIsExporting] =
    useState(false)

  const reportFilters: CollectionReportFilters = {
    ...filters,
    startDate,
    endDate,
  }

  const validationError =
    validateCollectionReportFilters(
      reportFilters,
    )

  const report = validationError
    ? null
    : buildCollectionReport(
        schedules,
        reportFilters,
        today,
        `${today}T00:00:00+08:00`,
      )

  async function handleExport() {
    if (
      validationError ||
      !report ||
      report.rows.length === 0 ||
      isExporting
    ) {
      return
    }

    setIsExporting(true)

    try {
      const exportData =
        buildCollectionReport(
          schedules,
          reportFilters,
          today,
        )

      if (exportFormat === 'pdf') {
        const {
          exportCollectionReportPdf,
        } = await import(
          '../utils/collection-report-pdf.utils'
        )

        exportCollectionReportPdf(
          exportData,
        )
      } else {
        const {
          exportCollectionReportExcel,
        } = await import(
          '../utils/collection-report-excel.utils'
        )

        await exportCollectionReportExcel(
          exportData,
        )
      }

      toast.success(
        'Collections report prepared',
        {
          description:
            `${exportData.rows.length} installment records exported.`,
        },
      )
    } catch (error) {
      toast.error(
        'Unable to export report',
        {
          description:
            error instanceof Error
              ? error.message
              : 'Please try again.',
        },
      )
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isExporting) {
          onOpenChange(nextOpen)
        }
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="size-5 text-primary" />
            Export Collections Report
          </DialogTitle>

          <DialogDescription>
            Review your selected collection records
            and download an Excel or PDF report.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">

          {/* Existing Page Filters */}

          <div className="space-y-2 rounded-lg border bg-muted/40 p-4">
            <h3 className="text-sm font-semibold">
              Applied Collection Filters
            </h3>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">
                  Collection Tab
                </dt>

                <dd className="font-medium">
                  {collectionReportTabLabels[filters.tab]}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">
                  Selected Date
                </dt>

                <dd className="font-medium">
                  {filters.selectedDate || 'All eligible dates'}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">
                  Search
                </dt>

                <dd className="break-words font-medium">
                  {filters.searchTerm || 'None'}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">
                  Sorting
                </dt>

                <dd className="font-medium">
                  {collectionReportSortLabels[filters.sort]}
                </dd>
              </div>
            </dl>
          </div>

          {/* Custom Report Dates */}

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">
                Optional Due-Date Range
              </h3>

              <p className="text-xs text-muted-foreground">
                Further narrow the installments selected
                by your current collection filters.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="collection-report-start">
                  Start Date
                </Label>

                <Input
                  id="collection-report-start"
                  type="date"
                  value={startDate}
                  disabled={isExporting}
                  onChange={(event) =>
                    setStartDate(event.target.value)
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="collection-report-end">
                  End Date
                </Label>

                <Input
                  id="collection-report-end"
                  type="date"
                  value={endDate}
                  disabled={isExporting}
                  onChange={(event) =>
                    setEndDate(event.target.value)
                  }
                />
              </div>
            </div>

            {validationError && (
              <p
                role="alert"
                className="text-sm text-destructive"
              >
                {validationError}
              </p>
            )}
          </div>

          {/* Export Format */}

          <div className="space-y-3">
            <h3 className="text-sm font-semibold">
              File Format
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={isExporting}
                aria-pressed={exportFormat === 'excel'}
                onClick={() =>
                  setExportFormat('excel')
                }
                className={`flex items-center gap-3 rounded-lg border p-4 text-left transition-colors ${
                  exportFormat === 'excel'
                    ? 'border-primary bg-primary/5'
                    : 'hover:bg-muted'
                }`}
              >
                <FileSpreadsheet className="size-7 shrink-0 text-green-700" />

                <div>
                  <p className="text-sm font-semibold">
                    Excel (.xlsx)
                  </p>

                  <p className="text-xs text-muted-foreground">
                    Editable report and summary
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={isExporting}
                aria-pressed={exportFormat === 'pdf'}
                onClick={() =>
                  setExportFormat('pdf')
                }
                className={`flex items-center gap-3 rounded-lg border p-4 text-left transition-colors ${
                  exportFormat === 'pdf'
                    ? 'border-primary bg-primary/5'
                    : 'hover:bg-muted'
                }`}
              >
                <FileText className="size-7 shrink-0 text-red-600" />

                <div>
                  <p className="text-sm font-semibold">
                    PDF (.pdf)
                  </p>

                  <p className="text-xs text-muted-foreground">
                    Printable collection report
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Report Preview */}

          {report && (
            <div className="space-y-3 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">
                  Report Preview
                </h3>

                <span className="text-xs text-muted-foreground">
                  {report.summary.installmentCount} installments
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">
                    Unique Borrowers
                  </p>

                  <p className="font-semibold">
                    {report.summary.borrowerCount}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">
                    Scheduled Amount
                  </p>

                  <p className="font-semibold">
                    {formatCurrency(
                      report.summary.scheduledAmount,
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">
                    Credited Amount
                  </p>

                  <p className="font-semibold text-green-700">
                    {formatCurrency(
                      report.summary.creditedAmount,
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">
                    Remaining Balance
                  </p>

                  <p className="font-semibold">
                    {formatCurrency(
                      report.summary.remainingAmount,
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">
                    Applied Advances
                  </p>

                  <p className="font-semibold">
                    {formatCurrency(
                      report.summary.advanceApplied,
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">
                    Overdue Balance
                  </p>

                  <p className="font-semibold text-red-600">
                    {formatCurrency(
                      report.summary.overdueAmount,
                    )}
                  </p>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Applied advances are included in credited
                amounts and are not added again.
              </p>
            </div>
          )}

          {/* Empty Report Warning */}

          {report?.rows.length === 0 && (
            <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />

              <p>
                No eligible installments match your selected
                filters. Change the filters or date range
                before exporting.
              </p>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            This report contains demonstration data.
            Cancelled and early-settled installments are
            excluded from the collection report.
          </p>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isExporting}
            onClick={() =>
              onOpenChange(false)
            }
          >
            Cancel
          </Button>

          <Button
            type="button"
            disabled={
              isExporting ||
              !!validationError ||
              !report ||
              report.rows.length === 0
            }
            onClick={handleExport}
          >
            {isExporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}

            {isExporting
              ? 'Preparing Report...'
              : exportFormat === 'excel'
                ? 'Download Excel'
                : 'Download PDF'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}