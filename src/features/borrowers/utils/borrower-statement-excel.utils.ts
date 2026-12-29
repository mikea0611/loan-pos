
import ExcelJS from 'exceljs'

import type {
  BorrowerStatementData,
} from '../types/borrower-statement.types'

// ========================================
// Excel Configuration
// ========================================

const COLORS = {
  green: '15803D',
  darkGreen: '14532D',
  lightGreen: 'DCFCE7',
  white: 'FFFFFF',
  dark: '1F2937',
  gray: '6B7280',
  lightGray: 'F3F4F6',
  border: 'E5E7EB',
}

const CURRENCY_FORMAT =
  '"PHP " #,##0.00;[Red]-"PHP " #,##0.00'

const DATE_FORMAT = 'dd mmm yyyy'

// ========================================
// Workbook Filename
// ========================================

function getFilename(
  statement: BorrowerStatementData,
): string {
  const safeReference =
    statement.borrower.borrowerCode.replace(
      /[^a-zA-Z0-9-_]/g,
      '_',
    )

  const date =
    statement.generatedAt.slice(0, 10)

  return `Statement_${safeReference}_${date}.xlsx`
}

// ========================================
// Worksheet Styling
// ========================================

function styleTitle(
  worksheet: ExcelJS.Worksheet,
  title: string,
  lastColumn: number,
): void {
  worksheet.mergeCells(
    1,
    1,
    1,
    lastColumn,
  )

  const cell = worksheet.getCell(1, 1)

  cell.value = title

  cell.font = {
    name: 'Arial',
    size: 18,
    bold: true,
    color: {
      argb: COLORS.green,
    },
  }

  cell.alignment = {
    vertical: 'middle',
    horizontal: 'left',
  }

  worksheet.getRow(1).height = 32
}

function styleSection(
  worksheet: ExcelJS.Worksheet,
  rowNumber: number,
  title: string,
  lastColumn: number,
): void {
  worksheet.mergeCells(
    rowNumber,
    1,
    rowNumber,
    lastColumn,
  )

  const cell = worksheet.getCell(
    rowNumber,
    1,
  )

  cell.value = title

  cell.font = {
    bold: true,
    size: 11,
    color: {
      argb: COLORS.white,
    },
  }

  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: {
      argb: COLORS.green,
    },
  }

  cell.alignment = {
    vertical: 'middle',
  }

  worksheet.getRow(rowNumber).height = 23
}

function styleHeader(
  row: ExcelJS.Row,
): void {
  row.eachCell((cell) => {
    cell.font = {
      bold: true,
      color: {
        argb: COLORS.white,
      },
      size: 10,
    }

    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb: COLORS.darkGreen,
      },
    }

    cell.alignment = {
      vertical: 'middle',
      horizontal: 'center',
      wrapText: true,
    }

    cell.border = {
      bottom: {
        style: 'thin',
        color: {
          argb: COLORS.border,
        },
      },
    }
  })

  row.height = 30
}

function styleDataRows(
  worksheet: ExcelJS.Worksheet,
  startRow: number,
  endRow: number,
): void {
  for (
    let rowNumber = startRow;
    rowNumber <= endRow;
    rowNumber++
  ) {
    const row = worksheet.getRow(rowNumber)

    row.eachCell((cell) => {
      cell.font = {
        name: 'Arial',
        size: 10,
        color: {
          argb: COLORS.dark,
        },
      }

      cell.border = {
        bottom: {
          style: 'hair',
          color: {
            argb: COLORS.border,
          },
        },
      }

      cell.alignment = {
        vertical: 'middle',
        wrapText: true,
      }

      if (rowNumber % 2 === 0) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: {
            argb: COLORS.lightGray,
          },
        }
      }
    })
  }
}

// ========================================
// Borrower Information Worksheet
// ========================================

function createBorrowerInformationSheet(
  workbook: ExcelJS.Workbook,
  statement: BorrowerStatementData,
): void {
  const worksheet =
    workbook.addWorksheet(
      'Borrower Information',
    )

  worksheet.columns = [
    { width: 34 },
    { width: 34 },
  ]

  styleTitle(
    worksheet,
    'LOAN POS',
    2,
  )

  worksheet.mergeCells('A2:B2')

  worksheet.getCell('A2').value =
    'BORROWER STATEMENT OF ACCOUNT'

  worksheet.getCell('A2').font = {
    bold: true,
    size: 12,
    color: {
      argb: COLORS.darkGreen,
    },
  }

  worksheet.getCell('A3').value =
    'Generated At'

  worksheet.getCell('B3').value =
    new Date(statement.generatedAt)

  worksheet.getCell('B3').numFmt =
    'dd mmm yyyy hh:mm AM/PM'

  worksheet.getCell('A4').value =
    'Statement Period'

  worksheet.getCell('B4').value =
    statement.period.label

  styleSection(
    worksheet,
    6,
    'BORROWER INFORMATION',
    2,
  )

  const borrowerRows = [
    ['Borrower Name', statement.borrower.fullName],
    ['Borrower Reference', statement.borrower.borrowerCode],
    ['Contact Number', statement.borrower.contactNumber ?? 'Not provided'],
    ['Address', statement.borrower.address ?? 'Not provided'],
    ['Account Status', statement.borrower.status],
  ]

  borrowerRows.forEach((row) => {
    worksheet.addRow(row)
  })

  styleSection(
    worksheet,
    13,
    'CURRENT FINANCIAL SUMMARY',
    2,
  )

  const summary = statement.accountSummary

  const summaryRows = [
    ['Total Loan Accounts', summary.totalLoanAccounts],
    ['Active Loan Accounts', summary.activeLoanAccounts],
    ['Total Principal Released', summary.totalPrincipalReleased],
    ['Total Agreed Interest', summary.totalAgreedInterest],
    ['Total Agreed Payable', summary.totalAgreedPayable],
    ['Lifetime Loan Payments', summary.totalLoanPayments],
    ['Current Outstanding Receivables', summary.outstandingReceivables],
  ]

  summaryRows.forEach((row) => {
    worksheet.addRow(row)
  })

  for (
    let rowNumber = 16;
    rowNumber <= 20;
    rowNumber++
  ) {
    worksheet.getCell(`B${rowNumber}`).numFmt =
      CURRENCY_FORMAT
  }

  styleSection(
    worksheet,
    22,
    'SELECTED-PERIOD PAYMENT SUMMARY',
    2,
  )

  const paymentSummary =
    statement.paymentSummary

  const paymentRows = [
    ['Payment Count', paymentSummary.paymentCount],
    ['Regular Payments', paymentSummary.regularPayments],
    ['Advance Payments', paymentSummary.advancePayments],
    ['Settlement Payments', paymentSummary.settlementPayments],
    ['Penalties Paid', paymentSummary.penaltiesPaid],
    ['Total Loan Payments', paymentSummary.totalLoanPayments],
    ['Total Cash Received', paymentSummary.totalCashReceived],
  ]

  paymentRows.forEach((row) => {
    worksheet.addRow(row)
  })

  for (
    let rowNumber = 24;
    rowNumber <= 29;
    rowNumber++
  ) {
    worksheet.getCell(`B${rowNumber}`).numFmt =
      CURRENCY_FORMAT
  }

  styleDataRows(
    worksheet,
    7,
    11,
  )

  styleDataRows(
    worksheet,
    14,
    20,
  )

  styleDataRows(
    worksheet,
    23,
    29,
  )

  worksheet.views = [
    {
      state: 'frozen',
      ySplit: 5,
    },
  ]

  worksheet.pageSetup = {
    paperSize: 9,
    orientation: 'portrait',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
  }
}

// ========================================
// Loan Account Summary Worksheet
// ========================================

function createLoanSummarySheet(
  workbook: ExcelJS.Workbook,
  statement: BorrowerStatementData,
): void {
  const worksheet =
    workbook.addWorksheet(
      'Loan Account Summary',
    )

  worksheet.columns = [
    { width: 18 },
    { width: 18 },
    { width: 17 },
    { width: 24 },
    { width: 19 },
    { width: 19 },
    { width: 19 },
    { width: 19 },
  ]

  styleTitle(
    worksheet,
    'BORROWER LOAN ACCOUNT SUMMARY',
    8,
  )

  worksheet.mergeCells('A2:H2')

  worksheet.getCell('A2').value =
    `${statement.borrower.fullName} · ${statement.borrower.borrowerCode}`

  worksheet.getCell('A2').font = {
    color: {
      argb: COLORS.gray,
    },
    italic: true,
  }

  worksheet.addRow([])

  const headerRow = worksheet.addRow([
    'Loan Reference',
    'Status',
    'Release Date',
    'Loan Term',
    'Principal',
    'Agreed Interest',
    'Agreed Payable',
    'Outstanding',
  ])

  styleHeader(headerRow)

  statement.loans.forEach((loan) => {
    const row = worksheet.addRow([
      loan.loanCode,
      loan.status,
      new Date(
        `${loan.releaseDate}T00:00:00`,
      ),
      loan.termLabel,
      loan.principal,
      loan.agreedInterest,
      loan.agreedPayable,
      loan.outstandingReceivables,
    ])

    row.getCell(3).numFmt = DATE_FORMAT

    for (
      let column = 5;
      column <= 8;
      column++
    ) {
      row.getCell(column).numFmt =
        CURRENCY_FORMAT
    }
  })

  const firstDataRow = 5
  const lastDataRow = Math.max(
    firstDataRow,
    worksheet.rowCount,
  )

  const totalRow = worksheet.addRow([
    'TOTAL',
    '',
    '',
    '',
    {
      formula: `SUM(E${firstDataRow}:E${lastDataRow})`,
    },
    {
      formula: `SUM(F${firstDataRow}:F${lastDataRow})`,
    },
    {
      formula: `SUM(G${firstDataRow}:G${lastDataRow})`,
    },
    {
      formula: `SUM(H${firstDataRow}:H${lastDataRow})`,
    },
  ])

  totalRow.font = {
    bold: true,
    color: {
      argb: COLORS.darkGreen,
    },
  }

  for (
    let column = 5;
    column <= 8;
    column++
  ) {
    totalRow.getCell(column).numFmt =
      CURRENCY_FORMAT
  }

  styleDataRows(
    worksheet,
    5,
    worksheet.rowCount - 1,
  )

  worksheet.views = [
    {
      state: 'frozen',
      ySplit: 4,
    },
  ]

  worksheet.autoFilter = {
    from: 'A4',
    to: 'H4',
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
// Payment History Worksheet
// ========================================

function createPaymentHistorySheet(
  workbook: ExcelJS.Workbook,
  statement: BorrowerStatementData,
): void {
  const worksheet =
    workbook.addWorksheet(
      'Payment History',
    )

  worksheet.columns = [
    { width: 18 },
    { width: 16 },
    { width: 17 },
    { width: 20 },
    { width: 17 },
    { width: 17 },
    { width: 20 },
    { width: 17 },
    { width: 18 },
  ]

  styleTitle(
    worksheet,
    'BORROWER PAYMENT HISTORY',
    9,
  )

  worksheet.mergeCells('A2:I2')

  worksheet.getCell('A2').value =
    `${statement.borrower.fullName} · ${statement.period.label}`

  worksheet.getCell('A2').font = {
    color: {
      argb: COLORS.gray,
    },
    italic: true,
  }

  worksheet.addRow([])

  const headerRow = worksheet.addRow([
    'Payment Reference',
    'Loan Reference',
    'Payment Date',
    'Payment Type',
    'Regular',
    'Advance',
    'Settlement',
    'Penalty',
    'Total Received',
  ])

  styleHeader(headerRow)

  statement.payments.forEach((payment) => {
    const row = worksheet.addRow([
      payment.paymentCode,
      payment.loanCode,
      new Date(
        `${payment.paymentDate}T00:00:00`,
      ),
      payment.paymentType,
      payment.regularAmount,
      payment.advanceAmount,
      payment.settlementAmount,
      payment.penaltyAmount,
      payment.totalReceived,
    ])

    row.getCell(3).numFmt = DATE_FORMAT

    for (
      let column = 5;
      column <= 9;
      column++
    ) {
      row.getCell(column).numFmt =
        CURRENCY_FORMAT
    }
  })

  const firstDataRow = 5
  const lastDataRow = Math.max(
    firstDataRow,
    worksheet.rowCount,
  )

  const totalRow = worksheet.addRow([
    'TOTAL',
    '',
    '',
    '',
    {
      formula: `SUM(E${firstDataRow}:E${lastDataRow})`,
    },
    {
      formula: `SUM(F${firstDataRow}:F${lastDataRow})`,
    },
    {
      formula: `SUM(G${firstDataRow}:G${lastDataRow})`,
    },
    {
      formula: `SUM(H${firstDataRow}:H${lastDataRow})`,
    },
    {
      formula: `SUM(I${firstDataRow}:I${lastDataRow})`,
    },
  ])

  totalRow.font = {
    bold: true,
    color: {
      argb: COLORS.darkGreen,
    },
  }

  for (
    let column = 5;
    column <= 9;
    column++
  ) {
    totalRow.getCell(column).numFmt =
      CURRENCY_FORMAT
  }

  styleDataRows(
    worksheet,
    5,
    worksheet.rowCount - 1,
  )

  worksheet.views = [
    {
      state: 'frozen',
      ySplit: 4,
    },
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
// Build Excel Workbook
// ========================================

export function buildBorrowerStatementWorkbook(
  statement: BorrowerStatementData,
): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook()

  workbook.creator = 'Loan POS'
  workbook.lastModifiedBy = 'Loan POS'

  workbook.subject =
    'Borrower Statement of Account'

  workbook.title =
    `Statement - ${statement.borrower.fullName}`

  workbook.description =
    'Borrower loan account and payment statement.'

  workbook.created = new Date(
    statement.generatedAt,
  )

  workbook.modified = new Date(
    statement.generatedAt,
  )

  workbook.company = 'Loan POS'

  // Use ExcelJS default workbook view.
  // This avoids the WorkbookView typing
  // requirements of the installed version.

  createBorrowerInformationSheet(
    workbook,
    statement,
  )

  createLoanSummarySheet(
    workbook,
    statement,
  )

  createPaymentHistorySheet(
    workbook,
    statement,
  )

  return workbook
}

// ========================================
// Download Excel Workbook
// ========================================

export async function downloadBorrowerStatementExcel(
  statement: BorrowerStatementData,
): Promise<void> {
  const workbook =
    buildBorrowerStatementWorkbook(statement)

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

  const anchor =
    document.createElement('a')

  anchor.href = url
  anchor.download = getFilename(statement)

  document.body.appendChild(anchor)

  try {
    anchor.click()
  } finally {
    anchor.remove()

    // Delay revocation to allow the browser
    // to begin processing the download.
    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }
}
