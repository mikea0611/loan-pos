import ExcelJS from 'exceljs'

import {
  getCollectionReportFilterLines,
  getCollectionReportFilename,
} from './collection-report.utils'

import type {
  CollectionReportData,
} from './collection-report.utils'

const GREEN = 'FF166534'
const WHITE = 'FFFFFFFF'
const LIGHT_GREEN = 'FFF0FDF4'
const LIGHT_GRAY = 'FFF8FAFC'
const BORDER = 'FFE2E8F0'

const MONEY_FORMAT =
  '"PHP "#,##0.00'

export async function exportCollectionReportExcel(
  report: CollectionReportData,
): Promise<void> {
  const workbook = new ExcelJS.Workbook()

  workbook.creator = 'Loan POS'

  workbook.created = new Date(
    report.generatedAt,
  )

  // ========================================
  // Summary Worksheet
  // ========================================

  const summarySheet =
    workbook.addWorksheet(
      'Collection Summary',
    )

  summarySheet.getColumn(1).width = 48
  summarySheet.getColumn(2).width = 48

  summarySheet.mergeCells('A1:B1')

  const title = summarySheet.getCell('A1')

  title.value =
    'Loan POS - Collections Report'

  title.font = {
    bold: true,
    size: 18,
    color: {
      argb: WHITE,
    },
  }

  title.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: {
      argb: GREEN,
    },
  }

  title.alignment = {
    vertical: 'middle',
  }

  summarySheet.getRow(1).height = 32

  summarySheet.addRow([
    'Generated At',
    new Date(report.generatedAt)
      .toLocaleString('en-PH', {
        timeZone: 'Asia/Manila',
      }),
  ])

  summarySheet.addRow([
    'As of Date',
    report.today,
  ])

  summarySheet.addRow([
    'Data Source',
    report.isDemoData
      ? 'Demonstration Data'
      : 'System Records',
  ])

  summarySheet.addRow([])

  const filterHeader =
    summarySheet.addRow([
      'Applied Filters',
      '',
    ])

  filterHeader.font = {
    bold: true,
    color: {
      argb: WHITE,
    },
  }

  filterHeader.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: {
      argb: GREEN,
    },
  }

  for (
    const line of
      getCollectionReportFilterLines(
        report.filters,
      )
  ) {
    const separatorIndex =
      line.indexOf(': ')

    summarySheet.addRow([
      line.slice(0, separatorIndex),
      line.slice(separatorIndex + 2),
    ])
  }

  summarySheet.addRow([])

  const totalsHeader =
    summarySheet.addRow([
      'Collection Summary',
      'Value',
    ])

  totalsHeader.font = {
    bold: true,
    color: {
      argb: WHITE,
    },
  }

  totalsHeader.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: {
      argb: GREEN,
    },
  }

  const summary = report.summary

  summarySheet.addRow([
    'Total Installments',
    summary.installmentCount,
  ])

  summarySheet.addRow([
    'Unique Borrowers',
    summary.borrowerCount,
  ])

  const amountRows: [string, number][] = [
    [
      'Total Scheduled Amount',
      summary.scheduledAmount,
    ],
    [
      'Total Credited Amount',
      summary.creditedAmount,
    ],
    [
      'Applied Advances (Included in Credited)',
      summary.advanceApplied,
    ],
    [
      'Total Remaining Balance',
      summary.remainingAmount,
    ],
    [
      'Due Today Balance',
      summary.dueTodayAmount,
    ],
    [
      'Overdue Balance',
      summary.overdueAmount,
    ],
    [
      'Upcoming Balance',
      summary.upcomingAmount,
    ],
  ]

  for (
    const [label, amount] of amountRows
  ) {
    const row = summarySheet.addRow([
      label,
      amount,
    ])

    row.getCell(2).numFmt =
      MONEY_FORMAT

    row.getCell(1).font = {
      bold: true,
    }

    row.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb: LIGHT_GREEN,
      },
    }
  }

  summarySheet.addRow([])

  const noteRow = summarySheet.addRow([
    'Reporting Note',
    'Applied advances are already included in credited amounts. Installment credits do not represent newly received cash.',
  ])

  noteRow.alignment = {
    wrapText: true,
    vertical: 'top',
  }

  noteRow.height = 65

  // ========================================
  // Collection Schedules Worksheet
  // ========================================

  const scheduleSheet =
    workbook.addWorksheet(
      'Collection Schedules',
    )

  scheduleSheet.columns = [
    { header: 'Borrower Reference', width: 22 },

    { header: 'Borrower Name', width: 32 },

    { header: 'Loan Reference', width: 20 },

    { header: 'Installment Reference', width: 24 },

    { header: 'Installment Number', width: 22 },

    { header: 'Total Installments', width: 20 },

    { header: 'Due Date', width: 18 },

    { header: 'Status', width: 20 },

    { header: 'Scheduled Amount', width: 22 },

    { header: 'Credited Amount', width: 22 },

    { header: 'Advance Included', width: 22 },

    { header: 'Remaining Balance', width: 22 },
  ]

  const header = scheduleSheet.getRow(1)

  header.height = 30

  header.eachCell((cell) => {
    cell.font = {
      bold: true,
      color: {
        argb: WHITE,
      },
    }

    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb: GREEN,
      },
    }

    cell.alignment = {
      vertical: 'middle',
      wrapText: true,
    }
  })

  // ========================================
  // Add Schedule Rows
  // ========================================

  report.rows.forEach(
    (record, index) => {
      const row = scheduleSheet.addRow([
        record.borrowerCode,

        record.borrowerName,

        record.loanCode,

        record.installmentCode,

        record.installmentNumber,

        record.totalInstallments,

        record.dueDate,

        record.status,

        record.scheduledAmount,

        record.creditedAmount,

        record.advanceApplied,

        record.remainingAmount,
      ])

      row.height = 23

      row.eachCell((cell) => {
        cell.alignment = {
          vertical: 'middle',
        }

        cell.border = {
          bottom: {
            style: 'thin',
            color: {
              argb: BORDER,
            },
          },
        }

        if (index % 2 === 0) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: {
              argb: LIGHT_GRAY,
            },
          }
        }
      })

      for (
        let column = 9;
        column <= 12;
        column++
      ) {
        row.getCell(column).numFmt =
          MONEY_FORMAT
      }

      if (
        record.dueDate < report.today &&
        record.remainingAmount > 0
      ) {
        row.getCell(8).font = {
          bold: true,
          color: {
            argb: 'FFB91C1C',
          },
        }
      }
    },
  )

  // Filter only the data rows.

  scheduleSheet.autoFilter = {
    from: {
      row: 1,
      column: 1,
    },

    to: {
      row: Math.max(
        1,
        scheduleSheet.rowCount,
      ),
      column: 12,
    },
  }

  // ========================================
  // Totals Row
  // ========================================

  const totals = scheduleSheet.addRow([
    'TOTAL',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    summary.scheduledAmount,
    summary.creditedAmount,
    summary.advanceApplied,
    summary.remainingAmount,
  ])

  totals.height = 26

  totals.font = {
    bold: true,
    color: {
      argb: WHITE,
    },
  }

  totals.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: {
      argb: GREEN,
    },
  }

  for (
    let column = 9;
    column <= 12;
    column++
  ) {
    totals.getCell(column).numFmt =
      MONEY_FORMAT
  }

  // ========================================
  // Download Excel File
  // ========================================

  const buffer =
    await workbook.xlsx.writeBuffer()

  const bytes = new Uint8Array(buffer)

  const blob = new Blob(
    [bytes.buffer],
    {
      type:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    },
  )

  const url = URL.createObjectURL(blob)

  const link =
    document.createElement('a')

  link.href = url

  link.download =
    getCollectionReportFilename(
      report,
      'xlsx',
    )

  document.body.appendChild(link)

  try {
    link.click()
  } finally {
    link.remove()

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000,
    )
  }
}