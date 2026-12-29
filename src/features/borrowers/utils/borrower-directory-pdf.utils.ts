
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

import type {
  BorrowerDirectoryExportData,
} from '../types/borrower-statement.types'

// ========================================
// PDF Configuration
// ========================================

const COLORS = {
  green: [21, 128, 61] as [number, number, number],
  darkGreen: [20, 83, 45] as [number, number, number],
  gray: [107, 114, 128] as [number, number, number],
  lightGray: [243, 244, 246] as [number, number, number],
  border: [229, 231, 235] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  dark: [31, 41, 55] as [number, number, number],
}

const MARGIN = 14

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

function formatDate(value: string): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Not available'
  }

  return new Intl.DateTimeFormat('en-PH', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Manila',
  }).format(date)
}

function getFilename(
  data: BorrowerDirectoryExportData,
): string {
  const date = data.generatedAt.slice(0, 10)

  return `Borrower_Directory_${date}.pdf`
}

function getFilterLabel(
  filter: BorrowerDirectoryExportData['filters']['filter'],
): string {
  const labels = {
    all: 'All Borrowers',
    'with-active-loans': 'With Active Loans',
    'no-active-loans': 'No Active Loans',
    archived: 'Archived Borrowers',
  }

  return labels[filter]
}

// ========================================
// PDF Header
// ========================================

function drawHeader(doc: jsPDF): void {
  const pageWidth =
    doc.internal.pageSize.getWidth()

  doc.setFillColor(...COLORS.green)

  doc.rect(
    0,
    0,
    pageWidth,
    25,
    'F',
  )

  doc.setTextColor(...COLORS.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)

  doc.text(
    'LOAN POS',
    MARGIN,
    11,
  )

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)

  doc.text(
    'Loan Management System',
    MARGIN,
    18,
  )

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)

  doc.text(
    'BORROWER DIRECTORY',
    pageWidth - MARGIN,
    15,
    { align: 'right' },
  )
}

// ========================================
// PDF Footer
// ========================================

function drawFooters(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages()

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

    doc.setDrawColor(...COLORS.border)

    doc.line(
      MARGIN,
      pageHeight - 13,
      pageWidth - MARGIN,
      pageHeight - 13,
    )

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...COLORS.gray)

    doc.text(
      'Confidential Borrower Directory | Loan POS',
      MARGIN,
      pageHeight - 8,
    )

    doc.text(
      `Page ${page} of ${totalPages}`,
      pageWidth - MARGIN,
      pageHeight - 8,
      { align: 'right' },
    )
  }
}

// ========================================
// Build PDF
// ========================================

export function buildBorrowerDirectoryPdf(
  data: BorrowerDirectoryExportData,
): jsPDF {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  })

  doc.setProperties({
    title: 'Borrower Directory',
    subject: 'Borrower Directory Export',
    author: 'Loan POS',
    creator: 'Loan POS',
  })

  drawHeader(doc)

  const pageWidth =
    doc.internal.pageSize.getWidth()

  // Document Title

  doc.setTextColor(...COLORS.dark)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)

  doc.text(
    'Borrower Directory Report',
    MARGIN,
    36,
  )

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...COLORS.gray)

  doc.text(
    `Generated: ${formatDate(data.generatedAt)}`,
    MARGIN,
    43,
  )

  doc.text(
    `Category: ${getFilterLabel(data.filters.filter)}`,
    MARGIN,
    48,
  )

  doc.text(
    `Search: ${data.filters.searchTerm || 'None'}`,
    pageWidth - MARGIN,
    43,
    { align: 'right' },
  )

  doc.text(
    `Matching records: ${data.rows.length}`,
    pageWidth - MARGIN,
    48,
    { align: 'right' },
  )

  // Summary Section

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...COLORS.dark)

  doc.text(
    'Directory Summary',
    MARGIN,
    58,
  )

  const summary = data.summary

  autoTable(doc, {
    startY: 61,

    theme: 'grid',

    head: [[
      'Total Borrowers',
      'With Active Loans',
      'No Active Loans',
      'Archived',
      'Loan Accounts',
      'Outstanding Receivables',
    ]],

    body: [[
      String(summary.totalBorrowers),
      String(summary.withActiveLoans),
      String(summary.noActiveLoans),
      String(summary.archivedBorrowers),
      String(summary.totalLoanAccounts),
      formatCurrency(
        summary.totalOutstandingReceivables,
      ),
    ]],

    styles: {
      fontSize: 8,
      cellPadding: 3,
      halign: 'center',
      lineColor: COLORS.border,
      lineWidth: 0.2,
    },

    headStyles: {
      fillColor: COLORS.green,
      textColor: COLORS.white,
      fontStyle: 'bold',
    },

    bodyStyles: {
      textColor: COLORS.dark,
    },

    margin: {
      left: MARGIN,
      right: MARGIN,
      bottom: 20,
    },

    didDrawPage: () => drawHeader(doc),
  })

  // Borrower Records

  const tableDocument = doc as jsPDF & {
    lastAutoTable?: {
      finalY: number
    }
  }

  const tableStartY =
    (tableDocument.lastAutoTable?.finalY ?? 85) + 9

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...COLORS.dark)

  doc.text(
    'Borrower Records',
    MARGIN,
    tableStartY,
  )

  const rows = data.rows.map((borrower) => [
    borrower.borrowerCode,
    borrower.fullName,
    borrower.contactNumber ?? 'Not provided',
    borrower.status,
    String(borrower.totalLoanAccounts),
    String(borrower.activeLoanAccounts),
    formatCurrency(
      borrower.outstandingReceivables,
    ),
    formatDate(borrower.createdAt),
  ])

  autoTable(doc, {
    startY: tableStartY + 3,

    theme: 'grid',

    head: [[
      'Reference',
      'Borrower Name',
      'Contact Number',
      'Status',
      'Total Loans',
      'Active Loans',
      'Outstanding',
      'Registered',
    ]],

    body: rows.length > 0
      ? rows
      : [[
          'No records',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
        ]],

    styles: {
      fontSize: 7.5,
      cellPadding: 2.5,
      overflow: 'linebreak',
      valign: 'middle',
      lineColor: COLORS.border,
      lineWidth: 0.2,
    },

    headStyles: {
      fillColor: COLORS.darkGreen,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 7,
    },

    alternateRowStyles: {
      fillColor: COLORS.lightGray,
    },

    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 43 },
      2: { cellWidth: 32 },
      3: { cellWidth: 23 },
      4: { halign: 'right', cellWidth: 20 },
      5: { halign: 'right', cellWidth: 20 },
      6: { halign: 'right', cellWidth: 30 },
      7: { cellWidth: 27 },
    },

    margin: {
      left: MARGIN,
      right: MARGIN,
      bottom: 20,
      top: 32,
    },

    didDrawPage: () => drawHeader(doc),
  })

  drawFooters(doc)

  return doc
}

// ========================================
// Download PDF
// ========================================

export function downloadBorrowerDirectoryPdf(
  data: BorrowerDirectoryExportData,
): void {
  const doc = buildBorrowerDirectoryPdf(data)

  doc.save(getFilename(data))
}
