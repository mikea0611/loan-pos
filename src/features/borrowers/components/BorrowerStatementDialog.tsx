
import { useState } from 'react'

import {
  FileText,
  FileSpreadsheet,
  Eye,
  Loader2,
} from 'lucide-react'

import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'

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

import BorrowerStatementPreview
  from './BorrowerStatementPreview'

import {
  borrowerStatementSchema,
  borrowerStatementDefaults,
} from '../schemas/borrower-statement.schema'

import type {
  BorrowerStatementFilters,
  BorrowerStatementData,
} from '../types/borrower-statement.types'

import type {
  BorrowerProfile,
  BorrowerLoanHistoryRecord,
  BorrowerPaymentHistoryRecord,
} from '../types/borrower.types'

import {
  generateBorrowerStatement,
} from '../utils/borrower-statement.utils'

import {
  downloadBorrowerStatementPdf,
} from '../utils/borrower-statement-pdf.utils'

import {
  downloadBorrowerStatementExcel,
} from '../utils/borrower-statement-excel.utils'

// ========================================
// Component Props
// ========================================

interface BorrowerStatementDialogProps {
  borrower: BorrowerProfile

  loans: BorrowerLoanHistoryRecord[]

  payments: BorrowerPaymentHistoryRecord[]

  open: boolean

  onOpenChange: (open: boolean) => void
}

// ========================================
// Component
// ========================================

export default function BorrowerStatementDialog({
  borrower,
  loans,
  payments,
  open,
  onOpenChange,
}: BorrowerStatementDialogProps) {
  const [filters, setFilters] =
    useState<BorrowerStatementFilters>(
      borrowerStatementDefaults,
    )

  const [statement, setStatement] =
    useState<BorrowerStatementData | null>(
      null,
    )

  const [errors, setErrors] =
    useState<Record<string, string>>({})

  const [loadingFormat, setLoadingFormat] =
    useState<'pdf' | 'excel' | null>(null)

  // ======================================
  // Update Filter Values
  // ======================================

  function updateFilter(
    field: keyof BorrowerStatementFilters,
    value: string,
  ) {
    setFilters((current) => ({
      ...current,
      [field]: value,
    }))

    setErrors({})
    setStatement(null)
  }

  // ======================================
  // Validate and Generate Statement
  // ======================================

  function handleGenerateStatement() {
    const result =
      borrowerStatementSchema.safeParse(
        filters,
      )

    if (!result.success) {
      const nextErrors:
        Record<string, string> = {}

      result.error.issues.forEach((issue) => {
        const field = String(
          issue.path[0],
        )

        if (!nextErrors[field]) {
          nextErrors[field] = issue.message
        }
      })

      setErrors(nextErrors)
      setStatement(null)

      toast.error(
        'Please correct the statement filters.',
      )

      return
    }

    try {
      const generated =
        generateBorrowerStatement(
          borrower,
          loans,
          payments,
          result.data,
        )

      setStatement(generated)
      setErrors({})

      toast.success(
        'Statement generated successfully.',
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to generate statement.',
      )

      setStatement(null)
    }
  }

  // ======================================
  // Export PDF
  // ======================================

  function handleExportPdf() {
    if (!statement) {
      return
    }

    try {
      setLoadingFormat('pdf')

      downloadBorrowerStatementPdf(
        statement,
      )

      toast.success(
        'PDF statement download started.',
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to generate PDF.',
      )
    } finally {
      setLoadingFormat(null)
    }
  }

  // ======================================
  // Export Excel
  // ======================================

  async function handleExportExcel() {
    if (!statement) {
      return
    }

    try {
      setLoadingFormat('excel')

      await downloadBorrowerStatementExcel(
        statement,
      )

      toast.success(
        'Excel statement download started.',
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to generate Excel.',
      )
    } finally {
      setLoadingFormat(null)
    }
  }

  // ======================================
  // Reset Dialog
  // ======================================

  function handleDialogChange(
    nextOpen: boolean,
  ) {
    if (!nextOpen) {
      setFilters({
        ...borrowerStatementDefaults,
      })

      setErrors({})
      setStatement(null)
      setLoadingFormat(null)
    }

    onOpenChange(nextOpen)
  }

  // ======================================
  // Render
  // ======================================

  return (
    <Dialog
      open={open}
      onOpenChange={handleDialogChange}
    >
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-[900px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="size-5 text-primary" />

            Generate Borrower Statement
          </DialogTitle>

          <DialogDescription>
            Generate, preview and download the
            borrower's financial statement.
          </DialogDescription>
        </DialogHeader>

        {/* Borrower Information */}

        <div className="rounded-lg border bg-muted/30 p-4">
          <p className="font-semibold">
            {borrower.fullName}
          </p>

          <p className="text-xs text-muted-foreground">
            {borrower.borrowerCode}
          </p>
        </div>

        {/* Statement Filters */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Loan Account */}

          <div className="space-y-2">
            <Label htmlFor="statement-loan">
              Loan Account *
            </Label>

            <Select
              value={filters.loanCode}
              onValueChange={(value) =>
                updateFilter('loanCode', value)
              }
            >
              <SelectTrigger id="statement-loan">
                <SelectValue placeholder="Select loan account" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">
                  All Loan Accounts
                </SelectItem>

                {loans.map((loan) => (
                  <SelectItem
                    key={loan.loanCode}
                    value={loan.loanCode}
                  >
                    {loan.loanCode}
                    {' — '}
                    {loan.status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {errors.loanCode && (
              <p className="text-xs text-destructive">
                {errors.loanCode}
              </p>
            )}
          </div>

          {/* Date Range */}

          <div className="space-y-2">
            <Label htmlFor="statement-range">
              Date Range *
            </Label>

            <Select
              value={filters.dateRange}
              onValueChange={(value) =>
                updateFilter(
                  'dateRange',
                  value,
                )
              }
            >
              <SelectTrigger id="statement-range">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="all">
                  All Time
                </SelectItem>

                <SelectItem value="month">
                  This Month
                </SelectItem>

                <SelectItem value="year">
                  This Year
                </SelectItem>

                <SelectItem value="custom">
                  Custom Date Range
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Custom Dates */}

          {filters.dateRange === 'custom' && (
            <>
              <div className="space-y-2">
                <Label htmlFor="statement-start">
                  Start Date *
                </Label>

                <Input
                  id="statement-start"
                  type="date"
                  value={filters.startDate}
                  onChange={(event) =>
                    updateFilter(
                      'startDate',
                      event.target.value,
                    )
                  }
                  aria-invalid={
                    !!errors.startDate
                  }
                />

                {errors.startDate && (
                  <p className="text-xs text-destructive">
                    {errors.startDate}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="statement-end">
                  End Date *
                </Label>

                <Input
                  id="statement-end"
                  type="date"
                  value={filters.endDate}
                  onChange={(event) =>
                    updateFilter(
                      'endDate',
                      event.target.value,
                    )
                  }
                  aria-invalid={
                    !!errors.endDate
                  }
                />

                {errors.endDate && (
                  <p className="text-xs text-destructive">
                    {errors.endDate}
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Generate Button */}

        <div className="flex justify-end border-b pb-4">
          <Button
            type="button"
            onClick={handleGenerateStatement}
            disabled={loadingFormat !== null}
          >
            <Eye className="size-4" />

            Generate Preview
          </Button>
        </div>

        {/* Statement Preview */}

        {statement ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">
                  Statement Preview
                </h3>

                <p className="text-xs text-muted-foreground">
                  Review the information before
                  downloading.
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={handleGenerateStatement}
              >
                Refresh Preview
              </Button>
            </div>

            <BorrowerStatementPreview
              statement={statement}
            />

            {/* Export Buttons */}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button
                type="button"
                onClick={handleExportPdf}
                disabled={loadingFormat !== null}
                className="min-h-11"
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
                onClick={handleExportExcel}
                disabled={loadingFormat !== null}
                className="min-h-11"
              >
                {loadingFormat === 'excel' ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <FileSpreadsheet className="size-4" />
                )}

                Download Excel
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <FileText className="mx-auto mb-3 size-9 text-muted-foreground" />

            <p className="font-medium">
              No Statement Preview
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Select your preferred loan account
              and statement period, then generate
              a preview.
            </p>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              handleDialogChange(false)
            }
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
