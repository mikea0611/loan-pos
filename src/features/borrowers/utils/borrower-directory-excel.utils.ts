
import ExcelJS from 'exceljs'

import type {
  BorrowerDirectoryExportData,
} from '../types/borrower-statement.types'

// ========================================
// Excel Configuration
// ========================================

const GREEN = '15803D'
const DARK_GREEN = '14532D'
const LIGHT_GRAY = 'F3F4F6'
const WHITE = 'FFFFFF'
const BORDER = 'E5E7EB'

const CURRENCY_FORMAT =
  '"PHP " #,##0.00;[Red]-"PHP " #,##0.00'

const DATE_FORMAT = 'dd mmm yyyy'

// ========================================
// Filename
// ========================================

function getFilename(
  data: BorrowerDirectoryExportData,
): string {
  return `Borrower_Directory_${data.generatedAt.slice(0, 10)}.xlsx`
}

// ========================================
// Worksheet Title
// ========================================

function styleTitle(
  worksheet: ExcelJS.Worksheet,
  title: string,
  columns: number,
): void {
  worksheet.mergeCells(
    1,
    1,
    1,
    columns,
  )

  const cell = worksheet.getCell(1, 1)

  cell.value = title

  cell.font = {
    name: 'Arial',
    size: 18,
    bold: true,
    color: { argb: GREEN },
  }

  cell.alignment = {
    vertical: 'middle',
  }

  worksheet.getRow(1).height = 32
}

// ========================================
// Section Styling
// ========================================

function styleSection(
  worksheet: ExcelJS.Worksheet,
  rowNumber: number,
  title: string,
  columns: number,
): void {
  worksheet.mergeCells(
    rowNumber,
    1,
    rowNumber,
    columns,
  )

  const cell = worksheet.getCell(
    rowNumber,
    1,
  )

  cell.value = title

  cell.font = {
    bold: true,
    color: { argb: WHITE },
  }

  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: GREEN },
  }

  worksheet.getRow(rowNumber).height = 23
}

// ========================================
// Table Header
// ========================================

function styleHeader(
  row: ExcelJS.Row,
): void {
  row.eachCell((cell) => {
    cell.font = {
      bold: true,
      color: { argb: WHITE },
      size: 10,
    }

    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: DARK_GREEN },
    }

    cell.alignment = {
      vertical: 'middle',
      horizontal: 'center',
      wrapText: true,
    }

    cell.border = {
      bottom: {
        style: 'thin',
        color: { argb: BORDER },
      },
    }
  })

  row.height = 30
}

// ========================================
// Borrower Summary Worksheet
// ========================================

function createSummarySheet(
  workbook: ExcelJS.Workbook,
  data: BorrowerDirectoryExportData,
): void {
  const worksheet =
    workbook.addWorksheet('Directory Summary')

  worksheet.columns = [
    { width: 34 },
    { width: 24 },
  ]

  styleTitle(
    worksheet,
    'LOAN POS',
    2,
  )

  worksheet.mergeCells('A2:B2')

  worksheet.getCell('A2').value =
    'BORROWER DIRECTORY REPORT'

  worksheet.getCell('A2').font = {
    bold: true,
    size: 12,
    color: { argb: DARK_GREEN },
  }

  worksheet.getCell('A3').value =
    'Generated At'

  worksheet.getCell('B3').value =
    new Date(data.generatedAt)

  worksheet.getCell('B3').numFmt =
    'dd mmm yyyy hh:mm AM/PM'

  worksheet.getCell('A4').value =
    'Category'

  worksheet.getCell('B4').value =
    data.filters.filter

  worksheet.getCell('A5').value =
    'Search Term'

  worksheet.getCell('B5').value =
    data.filters.searchTerm || 'None'

  styleSection(
    worksheet,
    7,
    'BORROWER SUMMARY',
    2,
  )

  const summary = data.summary

  const rows = [
    ['Total Borrowers', summary.totalBorrowers],
    ['With Active Loans', summary.withActiveLoans],
    ['No Active Loans', summary.noActiveLoans],
    ['Archived Borrowers', summary.archivedBorrowers],
    ['Total Loan Accounts', summary.totalLoanAccounts],
    ['Active Loan Accounts', summary.activeLoanAccounts],
    [
      'Total Outstanding Receivables',
      summary.totalOutstandingReceivables,
    ],
  ]

  rows.forEach((row) => {
    worksheet.addRow(row)
  })

  worksheet.getCell('B14').numFmt =
    CURRENCY_FORMAT

  worksheet.getCell('A17').value =
    'Data Classification'

  worksheet.getCell('B17').value =
    data.isDemoData
      ? 'Demonstration Data'
      : 'Production Data'

  worksheet.getCell('A17').font = {
    bold: true,
    color: { argb: DARK_GREEN },
  }

  worksheet.getCell('B17').font = {
    color: { argb: data.isDemoData ? 'B45309' : GREEN },
    bold: true,
  }

  for (let row = 8; row <= 14; row++) {
    const cell = worksheet.getCell(`B${row}`)

    cell.alignment = {
      horizontal: 'right',
    }

    if (row % 2 === 0) {
      worksheet.getRow(row).eachCell((item) => {
        item.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: LIGHT_GRAY },
        }
      })
    }
  }

  worksheet.views = [
    { state: 'frozen', ySplit: 7 },
  ]
}

// ========================================
// Borrower Records Worksheet
// ========================================

function createBorrowerRecordsSheet(
  workbook: ExcelJS.Workbook,
  data: BorrowerDirectoryExportData,
): void {
  const worksheet =
    workbook.addWorksheet('Borrower Records')

  worksheet.columns = [
    { width: 18 },
    { width: 32 },
    { width: 20 },
    { width: 42 },
    { width: 16 },
    { width: 17 },
    { width: 17 },
    { width: 23 },
    { width: 18 },
  ]

  styleTitle(
    worksheet,
    'BORROWER DIRECTORY',
    9,
  )

  worksheet.mergeCells('A2:I2')

  worksheet.getCell('A2').value =
    `Generated ${data.generatedAt.slice(0, 10)} · ${data.filters.filter}`

  worksheet.getCell('A2').font = {
    italic: true,
    color: { argb: '6B7280' },
  }

  worksheet.addRow([])

  const header = worksheet.addRow([
    'Borrower Reference',
    'Full Name',
    'Contact Number',
    'Address',
    'Status',
    'Total Loans',
    'Active Loans',
    'Outstanding Receivables',
    'Date Registered',
  ])

  styleHeader(header)

  data.rows.forEach((borrower) => {
    const row = worksheet.addRow([
      borrower.borrowerCode,
      borrower.fullName,
      borrower.contactNumber ?? 'Not provided',
      borrower.address ?? 'Not provided',
      borrower.status,
      borrower.totalLoanAccounts,
      borrower.activeLoanAccounts,
      borrower.outstandingReceivables,
      new Date(borrower.createdAt),
    ])

    row.getCell(8).numFmt = CURRENCY_FORMAT
    row.getCell(9).numFmt = DATE_FORMAT
  })

  const lastDataRow = worksheet.rowCount

  const totalRow = worksheet.addRow([
    'TOTAL',
    '',
    '',
    '',
    '',
    {
      formula: `SUM(F5:F${lastDataRow})`,
    },
    {
      formula: `SUM(G5:G${lastDataRow})`,
    },
    {
      formula: `SUM(H5:H${lastDataRow})`,
    },
    '',
  ])

  totalRow.font = {
    bold: true,
    color: { argb: DARK_GREEN },
  }

  totalRow.getCell(8).numFmt = CURRENCY_FORMAT

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber >= 5 && rowNumber < worksheet.rowCount) {
      row.eachCell((cell) => {
        cell.border = {
          bottom: {
            style: 'hair',
            color: { argb: BORDER },
          },
        }

        if (rowNumber % 2 === 0) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: LIGHT_GRAY },
          }
        }
      })
    }
  })

  worksheet.views = [
    { state: 'frozen', ySplit: 4 },
  ]

  worksheet.autoFilter = {
    from: 'A4',
    to: 'I4',
  }

  worksheet.pageSetup = {
    paperSize: 9,
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
  }
}

// ========================================
// Build Workbook
// ========================================

export function buildBorrowerDirectoryWorkbook(
  data: BorrowerDirectoryExportData,
): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook()

  workbook.creator = 'Loan POS'
  workbook.lastModifiedBy = 'Loan POS'
  workbook.title = 'Borrower Directory'
  workbook.subject = 'Borrower Directory Export'
  workbook.company = 'Loan POS'

  workbook.created = new Date(data.generatedAt)
  workbook.modified = new Date(data.generatedAt)

  createSummarySheet(workbook, data)
  createBorrowerRecordsSheet(workbook, data)

  return workbook
}

// ========================================
// Download Workbook
// ========================================

export async function downloadBorrowerDirectoryExcel(
  data: BorrowerDirectoryExportData,
): Promise<void> {
  const workbook =
    buildBorrowerDirectoryWorkbook(data)

  const buffer =
    await workbook.xlsx.writeBuffer()

  const blob = new Blob(
    [buffer as BlobPart],
    {
      type:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    },
  )

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = url
  anchor.download = getFilename(data)

  document.body.appendChild(anchor)

  try {
    anchor.click()
  } finally {
    anchor.remove()

    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }
}
