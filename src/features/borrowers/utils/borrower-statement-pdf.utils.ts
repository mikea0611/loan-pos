
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

import type {
  BorrowerStatementData,
} from '../types/borrower-statement.types'

// ========================================
// PDF Configuration
// ========================================

const PDF_COLORS = {
  green: [21, 128, 61] as [number, number, number],
  darkGreen: [20, 83, 45] as [number, number, number],
  lightGreen: [240, 253, 244] as [number, number, number],
  dark: [31, 41, 55] as [number, number, number],
  gray: [107, 114, 128] as [number, number, number],
  lightGray: [243, 244, 246] as [number, number, number],
  border: [229, 231, 235] as [number, number, number],
}

const PAGE_MARGIN = 14

// ========================================
// Formatting Helpers
// ========================================

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function formatDate(value: string | null): string {
  if (!value) {
    return 'Not available'
  }

  const dateOnly =
    /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)

  if (dateOnly) {
    const [, year, month, day] = dateOnly

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
    )

    return new Intl.DateTimeFormat('en-PH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date)
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('en-PH', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Manila',
  }).format(date)
}

function formatGeneratedDate(
  value: string,
): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    throw new Error(
      'Invalid statement generation date.',
    )
  }

  return new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Manila',
  }).format(date)
}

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

  return `Statement_${safeReference}_${date}.pdf`
}

// ========================================
// PDF Page Header
// ========================================

function drawPageHeader(doc: jsPDF): void {
  const pageWidth =
    doc.internal.pageSize.getWidth()

  doc.setFillColor(...PDF_COLORS.green)

  doc.rect(
    0,
    0,
    pageWidth,
    23,
    'F',
  )

  doc.setTextColor(255, 255, 255)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)

  doc.text('LOAN POS', PAGE_MARGIN, 11)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)

  doc.text(
    'Loan Management System',
    PAGE_MARGIN,
    17,
  )

  doc.setFontSize(9)
  doc.setFont('helvetica', 'bold')

  doc.text(
    'STATEMENT OF ACCOUNT',
    pageWidth - PAGE_MARGIN,
    14,
    { align: 'right' },
  )

  doc.setTextColor(...PDF_COLORS.dark)
}

// ========================================
// PDF Page Footer
// ========================================

function statementFooterText(): string {
  return 'Borrower Statement | Loan POS'
}

function drawPageFooters(doc: jsPDF): void {
  const totalPages =
    doc.getNumberOfPages()

  const pageWidth =
    doc.internal.pageSize.getWidth()

  const pageHeight =
    doc.internal.pageSize.getHeight()

  for (
    let page = 1;
    page <= totalPages;
    page++
  ) {
    doc.setPage(page)

    doc.setDrawColor(...PDF_COLORS.border)

    doc.line(
      PAGE_MARGIN,
      pageHeight - 14,
      pageWidth - PAGE_MARGIN,
      pageHeight - 14,
    )

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...PDF_COLORS.gray)

    doc.text(
      statementFooterText(),
      PAGE_MARGIN,
      pageHeight - 9,
    )

    doc.text(
      `Page ${page} of ${totalPages}`,
      pageWidth - PAGE_MARGIN,
      pageHeight - 9,
      { align: 'right' },
    )
  }
}

// ========================================
// Table Position Helper
// ========================================

function getTableEndY(doc: jsPDF): number {
  const tableDocument = doc as jsPDF & {
    lastAutoTable?: {
      finalY: number
    }
  }

  return (
    tableDocument.lastAutoTable?.finalY ?? 35
  )
}

// ========================================
// Table Header Styling
// ========================================

function getTableStyles() {
  return {
    theme: 'grid' as const,

    headStyles: {
      fillColor: PDF_COLORS.green,
      textColor: [255, 255, 255] as [
        number,
        number,
        number,
      ],
      fontStyle: 'bold' as const,
      fontSize: 8,
      cellPadding: 3,
    },

    bodyStyles: {
      textColor: PDF_COLORS.dark,
      fontSize: 8,
      cellPadding: 3,
    },

    alternateRowStyles: {
      fillColor: PDF_COLORS.lightGray,
    },

    styles: {
      lineColor: PDF_COLORS.border,
      lineWidth: 0.2,
      overflow: 'linebreak' as const,
      valign: 'middle' as const,
    },

    margin: {
      left: PAGE_MARGIN,
      right: PAGE_MARGIN,
      top: 32,
      bottom: 20,
    },
  }
}

// ========================================
// Borrower Information Section
// ========================================

function drawBorrowerInformation(
  doc: jsPDF,
  statement: BorrowerStatementData,
): number {
  const pageWidth =
    doc.internal.pageSize.getWidth()

  let y = 33

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.setTextColor(...PDF_COLORS.dark)

  doc.text(
    statement.statementTitle,
    PAGE_MARGIN,
    y,
  )

  y += 8

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...PDF_COLORS.gray)

  doc.text(
    `Generated: ${formatGeneratedDate(statement.generatedAt)}`,
    PAGE_MARGIN,
    y,
  )

  doc.text(
    `Period: ${statement.period.label}`,
    pageWidth - PAGE_MARGIN,
    y,
    { align: 'right' },
  )

  y += 9

  doc.setFillColor(...PDF_COLORS.lightGreen)

  doc.roundedRect(
    PAGE_MARGIN,
    y,
    pageWidth - PAGE_MARGIN * 2,
    28,
    2,
    2,
    'F',
  )

  doc.setTextColor(...PDF_COLORS.darkGreen)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)

  doc.text(
    statement.borrower.fullName,
    PAGE_MARGIN + 5,
    y + 7,
  )

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)

  doc.text(
    `Borrower Reference: ${statement.borrower.borrowerCode}`,
    PAGE_MARGIN + 5,
    y + 14,
  )

  const contact =
    statement.borrower.contactNumber ||
    'Not provided'

  const address =
    statement.borrower.address ||
    'Not provided'

  const addressLines = doc.splitTextToSize(
    `Contact: ${contact}    Address: ${address}`,
    pageWidth - PAGE_MARGIN * 2 - 10,
  )

  doc.text(
    addressLines,
    PAGE_MARGIN + 5,
    y + 21,
  )

  return y + 35
}

// ========================================
// Current Account Summary
// ========================================

function drawAccountSummary(
  doc: jsPDF,
  statement: BorrowerStatementData,
  startY: number,
): number {
  const summary = statement.accountSummary

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...PDF_COLORS.dark)

  doc.text(
    'Current Loan Account Summary',
    PAGE_MARGIN,
    startY,
  )

  autoTable(doc, {
    ...getTableStyles(),

    startY: startY + 3,

    head: [
      ['Financial Information', 'Amount'],
    ],

    body: [
      [
        'Total Loan Accounts',
        String(summary.totalLoanAccounts),
      ],
      [
        'Active Loan Accounts',
        String(summary.activeLoanAccounts),
      ],
      [
        'Total Principal Released',
        formatCurrency(
          summary.totalPrincipalReleased,
        ),
      ],
      [
        'Total Agreed Interest',
        formatCurrency(
          summary.totalAgreedInterest,
        ),
      ],
      [
        'Total Agreed Payable',
        formatCurrency(
          summary.totalAgreedPayable,
        ),
      ],
      [
        'Lifetime Loan Payments',
        formatCurrency(
          summary.totalLoanPayments,
        ),
      ],
      [
        'Current Outstanding Receivables',
        formatCurrency(
          summary.outstandingReceivables,
        ),
      ],
    ],

    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { halign: 'right', cellWidth: 65 },
    },

    didDrawPage: () => drawPageHeader(doc),
  })

  return getTableEndY(doc) + 9
}

// ========================================
// Loan Account Details
// ========================================

function drawLoanDetails(
  doc: jsPDF,
  statement: BorrowerStatementData,
  startY: number,
): number {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...PDF_COLORS.dark)

  doc.text(
    'Loan Account Details',
    PAGE_MARGIN,
    startY,
  )

  const body = statement.loans.map(
    (
      loan: BorrowerStatementData['loans'][number],
    ) => [
      loan.loanCode,
      loan.status,
      formatDate(loan.releaseDate),
      loan.termLabel,
      formatCurrency(loan.principal),
      formatCurrency(loan.agreedPayable),
      formatCurrency(
        loan.outstandingReceivables,
      ),
    ],
  )

  autoTable(doc, {
    ...getTableStyles(),

    startY: startY + 3,

    head: [[
      'Loan',
      'Status',
      'Release Date',
      'Term',
      'Principal',
      'Payable',
      'Outstanding',
    ]],

    body: body.length > 0
      ? body
      : [['No loan accounts', '', '', '', '', '', '']],

    styles: {
      ...getTableStyles().styles,
      fontSize: 7,
    },

    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 19 },
      2: { cellWidth: 21 },
      3: { cellWidth: 20 },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
    },

    didDrawPage: () => drawPageHeader(doc),
  })

  return getTableEndY(doc) + 9
}

// ========================================
// Payment Period Summary
// ========================================

function drawPaymentSummary(
  doc: jsPDF,
  statement: BorrowerStatementData,
  startY: number,
): number {
  const summary = statement.paymentSummary

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...PDF_COLORS.dark)

  doc.text(
    'Selected-Period Payment Summary',
    PAGE_MARGIN,
    startY,
  )

  autoTable(doc, {
    ...getTableStyles(),

    startY: startY + 3,

    head: [
      ['Payment Component', 'Amount'],
    ],

    body: [
      [
        'Number of Recorded Payments',
        String(summary.paymentCount),
      ],
      [
        'Regular Payments',
        formatCurrency(
          summary.regularPayments,
        ),
      ],
      [
        'Advance Payments',
        formatCurrency(
          summary.advancePayments,
        ),
      ],
      [
        'Early Settlement Payments',
        formatCurrency(
          summary.settlementPayments,
        ),
      ],
      [
        'Penalties Paid',
        formatCurrency(
          summary.penaltiesPaid,
        ),
      ],
      [
        'Total Loan Payments',
        formatCurrency(
          summary.totalLoanPayments,
        ),
      ],
      [
        'Total Cash Received',
        formatCurrency(
          summary.totalCashReceived,
        ),
      ],
    ],

    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { halign: 'right', cellWidth: 65 },
    },

    didDrawPage: () => drawPageHeader(doc),
  })

  return getTableEndY(doc) + 9
}

// ========================================
// Detailed Payment History
// ========================================

function drawPaymentHistory(
  doc: jsPDF,
  statement: BorrowerStatementData,
  startY: number,
): number {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...PDF_COLORS.dark)

  doc.text(
    'Payment Transaction History',
    PAGE_MARGIN,
    startY,
  )

  const body = statement.payments.map(
    (
      payment: BorrowerStatementData['payments'][number],
    ) => [
      payment.paymentCode,
      payment.loanCode,
      formatDate(payment.paymentDate),
      payment.paymentType,
      formatCurrency(payment.regularAmount),
      formatCurrency(payment.advanceAmount),
      formatCurrency(payment.settlementAmount),
      formatCurrency(payment.penaltyAmount),
      formatCurrency(payment.totalReceived),
    ],
  )

  autoTable(doc, {
    ...getTableStyles(),

    startY: startY + 3,

    head: [[
      'Payment Ref.',
      'Loan',
      'Date',
      'Type',
      'Regular',
      'Advance',
      'Settlement',
      'Penalty',
      'Received',
    ]],

    body: body.length > 0
      ? body
      : [[
          'No recorded payments',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
        ]],

    styles: {
      ...getTableStyles().styles,
      fontSize: 6.5,
      cellPadding: 2,
    },

    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 15 },
      2: { cellWidth: 20 },
      3: { cellWidth: 18 },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right' },
    },

    didDrawPage: () => drawPageHeader(doc),
  })

  return getTableEndY(doc) + 8
}

// ========================================
// Statement Closing Information
// ========================================

function drawStatementClosing(
  doc: jsPDF,
  statement: BorrowerStatementData,
  startY: number,
): void {
  const pageHeight =
    doc.internal.pageSize.getHeight()

  if (startY > pageHeight - 35) {
    doc.addPage()
    drawPageHeader(doc)
    startY = 35
  }

  doc.setFillColor(...PDF_COLORS.lightGreen)

  doc.roundedRect(
    PAGE_MARGIN,
    startY,
    doc.internal.pageSize.getWidth() -
      PAGE_MARGIN * 2,
    20,
    2,
    2,
    'F',
  )

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...PDF_COLORS.darkGreen)

  doc.text(
    `Current Outstanding Balance: ${formatCurrency(
      statement.accountSummary.outstandingReceivables,
    )}`,
    PAGE_MARGIN + 5,
    startY + 8,
  )

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)

  doc.text(
    'This statement reflects the selected borrower accounts and recorded payment transactions.',
    PAGE_MARGIN + 5,
    startY + 15,
  )
}

// ========================================
// Build PDF Document
// ========================================

export function buildBorrowerStatementPdf(
  statement: BorrowerStatementData,
): jsPDF {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  })

  doc.setProperties({
    title: `Statement of Account - ${statement.borrower.fullName}`,
    subject: 'Borrower Statement',
    author: 'Loan POS',
    creator: 'Loan POS',
    keywords: 'Loan, Borrower, Statement, Account',
  })

  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...PDF_COLORS.dark)

  drawPageHeader(doc)

  let currentY = drawBorrowerInformation(
    doc,
    statement,
  )

  currentY = drawAccountSummary(
    doc,
    statement,
    currentY,
  )

  currentY = drawLoanDetails(
    doc,
    statement,
    currentY,
  )

  currentY = drawPaymentSummary(
    doc,
    statement,
    currentY,
  )

  currentY = drawPaymentHistory(
    doc,
    statement,
    currentY,
  )

  drawStatementClosing(
    doc,
    statement,
    currentY,
  )

  drawPageFooters(doc)

  return doc
}

// ========================================
// Download PDF
// ========================================

export function downloadBorrowerStatementPdf(
  statement: BorrowerStatementData,
): void {
  const doc = buildBorrowerStatementPdf(
    statement,
  )

  doc.save(getFilename(statement))
}

// ========================================
// Generate PDF Blob for Preview
// ========================================

export function createBorrowerStatementPdfBlob(
  statement: BorrowerStatementData,
): Blob {
  const doc = buildBorrowerStatementPdf(
    statement,
  )

  return doc.output('blob')
}
