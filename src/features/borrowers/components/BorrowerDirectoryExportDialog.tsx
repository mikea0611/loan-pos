
import { useMemo, useState } from 'react'

import {
  FileSpreadsheet,
  FileText,
  Search,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import type {
  BorrowerDirectoryRecord,
} from '../types/borrower.types'

import type {
  BorrowerDirectoryExportFilters,
} from '../types/borrower-statement.types'

import {
  generateBorrowerDirectoryExport,
} from '../utils/borrower-directory-export.utils'

import {
  downloadBorrowerDirectoryPdf,
} from '../utils/borrower-directory-pdf.utils'

import {
  downloadBorrowerDirectoryExcel,
} from '../utils/borrower-directory-excel.utils'

import {
  formatCurrency,
  formatNumber,
} from '@/utils/formatters'

// ========================================
// Component Props
// ========================================

interface BorrowerDirectoryExportDialogProps {
  borrowers: BorrowerDirectoryRecord[]
  open: boolean
  onOpenChange: (open: boolean) => void
  initialFilters: BorrowerDirectoryExportFilters
}

// ========================================
// Component
// ========================================

export default function BorrowerDirectoryExportDialog({
  borrowers,
  open,
  onOpenChange,
  initialFilters,
}: BorrowerDirectoryExportDialogProps) {
  const [filters, setFilters] =
    useState<BorrowerDirectoryExportFilters>(
      initialFilters,
    )

  const [loadingFormat, setLoadingFormat] =
    useState<'pdf' | 'excel' | null>(null)

  // ======================================
  // Generate Matching Export Data
  // ======================================

  const exportData = useMemo(() => {
    try {
      return generateBorrowerDirectoryExport(
        borrowers,
        filters,
      )
    } catch (error) {
      console.error(
        'Unable to generate borrower directory data:',
        error,
      )

      return null
    }
  }, [borrowers, filters])

  const records = exportData?.rows ?? []

  const summary = exportData?.summary

  // ======================================
  // Update Filters
  // ======================================

  function updateFilter(
    field: keyof BorrowerDirectoryExportFilters,
    value: string,
  ) {
    setFilters((current) => ({
      ...current,
      [field]: value,
    }))
  }

  // ======================================
  // Reset Filters
  // ======================================

  function resetFilters() {
    setFilters({
      ...initialFilters,
    })
  }

  // ======================================
  // Export PDF
  // ======================================

  function handleExportPdf() {
    if (!exportData || records.length === 0) {
      return
    }

    try {
      setLoadingFormat('pdf')

      downloadBorrowerDirectoryPdf(
        exportData,
      )

      toast.success(
        'Borrower directory PDF download started.',
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to generate directory PDF.',
      )
    } finally {
      setLoadingFormat(null)
    }
  }

  // ======================================
  // Export Excel
  // ======================================

  async function handleExportExcel() {
    if (!exportData || records.length === 0) {
      return
    }

    try {
      setLoadingFormat('excel')

      await downloadBorrowerDirectoryExcel(
        exportData,
      )

      toast.success(
        'Borrower directory Excel download started.',
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to generate directory Excel.',
      )
    } finally {
      setLoadingFormat(null)
    }
  }

  // ======================================
  // Render
  // ======================================

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!loadingFormat) {
          onOpenChange(nextOpen)
        }
      }}
    >
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-[760px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="size-5 text-primary" />

            Export Borrowers
          </DialogTitle>

          <DialogDescription>
            Review matching borrower records
            before exporting.
          </DialogDescription>
        </DialogHeader>

        {/* Export Filters */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="export-borrower-filter">
              Borrower Category
            </Label>

            <Select
              value={filters.filter}
              onValueChange={(value) =>
                updateFilter(
                  'filter',
                  value,
                )
              }
            >
              <SelectTrigger
                id="export-borrower-filter"
              >
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">
                  All Borrowers
                </SelectItem>

                <SelectItem value="with-active-loans">
                  With Active Loans
                </SelectItem>

                <SelectItem value="no-active-loans">
                  No Active Loans
                </SelectItem>

                <SelectItem value="archived">
                  Archived
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="export-borrower-sort">
              Sort By
            </Label>

            <Select
              value={filters.sort}
              onValueChange={(value) =>
                updateFilter(
                  'sort',
                  value,
                )
              }
            >
              <SelectTrigger
                id="export-borrower-sort"
              >
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="newest">
                  Newest Registered
                </SelectItem>

                <SelectItem value="oldest">
                  Oldest Registered
                </SelectItem>

                <SelectItem value="name-asc">
                  Name A–Z
                </SelectItem>

                <SelectItem value="name-desc">
                  Name Z–A
                </SelectItem>

                <SelectItem value="balance-desc">
                  Highest Outstanding
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Search */}

        <div className="space-y-2">
          <Label htmlFor="export-borrower-search">
            Search Borrowers
          </Label>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

            <Input
              id="export-borrower-search"
              value={filters.searchTerm}
              onChange={(event) =>
                updateFilter(
                  'searchTerm',
                  event.target.value,
                )
              }
              className="pl-9"
              placeholder="Search name, reference or contact..."
            />
          </div>
        </div>

        {/* Export Summary */}

        <div className="space-y-3">
          <h3 className="font-semibold">
            Export Summary
          </h3>

          {summary ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  {
                    label: 'Total Borrowers',
                    value: formatNumber(
                      summary.totalBorrowers,
                    ),
                  },
                  {
                    label: 'With Active Loans',
                    value: formatNumber(
                      summary.withActiveLoans,
                    ),
                  },
                  {
                    label: 'No Active Loans',
                    value: formatNumber(
                      summary.noActiveLoans,
                    ),
                  },
                  {
                    label: 'Archived',
                    value: formatNumber(
                      summary.archivedBorrowers,
                    ),
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg bg-muted/50 p-3"
                  >
                    <p className="text-xs text-muted-foreground">
                      {item.label}
                    </p>

                    <p className="text-xl font-semibold tabular-nums">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border p-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="text-sm text-muted-foreground">
                    Total Outstanding Receivables
                  </p>

                  <p className="font-semibold tabular-nums">
                    {formatCurrency(
                      summary.totalOutstandingReceivables,
                    )}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 p-3"
            >
              <p className="text-sm text-destructive">
                Unable to calculate the export summary.
                Please review the borrower records.
              </p>
            </div>
          )}
        </div>

        {/* Matching Borrowers */}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">
              Matching Borrowers
            </h3>

            <p className="text-xs text-muted-foreground">
              {records.length} records
            </p>
          </div>

          <div className="max-h-[280px] overflow-x-auto overflow-y-auto rounded-lg border">
            {records.length === 0 ? (
              <div className="p-8 text-center">
                <Search className="mx-auto mb-2 size-7 text-muted-foreground" />

                <p className="font-medium">
                  No matching borrowers
                </p>

                <p className="text-sm text-muted-foreground">
                  Try changing your filters.
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[480px] text-sm">
                <thead className="sticky top-0 bg-muted">
                  <tr>
                    <th className="px-3 py-3 text-left">
                      Borrower
                    </th>

                    <th className="px-3 py-3 text-left">
                      Status
                    </th>

                    <th className="px-3 py-3 text-right">
                      Outstanding
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {records.map((borrower) => (
                    <tr key={borrower.borrowerCode}>
                      <td className="px-3 py-3">
                        <p className="font-medium">
                          {borrower.fullName}
                        </p>

                        <p className="text-xs text-muted-foreground">
                          {borrower.borrowerCode}
                        </p>
                      </td>

                      <td className="px-3 py-3">
                        {borrower.status}
                      </td>

                      <td className="whitespace-nowrap px-3 py-3 text-right font-medium tabular-nums">
                        {formatCurrency(
                          borrower.outstandingReceivables,
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Export Buttons */}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button
            type="button"
            disabled={
              !exportData ||
              records.length === 0 ||
              loadingFormat !== null
            }
            onClick={handleExportPdf}
          >
            {loadingFormat === 'pdf' ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileText className="size-4" />
            )}

            Download PDF
          </Button>

          <Button
            type="button"
            variant="outline"
            disabled={
              !exportData ||
              records.length === 0 ||
              loadingFormat !== null
            }
            onClick={handleExportExcel}
          >
            {loadingFormat === 'excel' ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="size-4" />
            )}

            Download Excel
          </Button>
        </div>

        {/* Dialog Footer */}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={loadingFormat !== null}
            onClick={resetFilters}
          >
            Reset Filters
          </Button>

          <Button
            type="button"
            variant="outline"
            disabled={loadingFormat !== null}
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
