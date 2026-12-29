import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

import {
  formatCollectionReportMoney,
  getCollectionReportFilterLines,
  getCollectionReportFilename,
} from './collection-report.utils'

import type {
  CollectionReportData,
} from './collection-report.utils'

export function exportCollectionReportPdf(
  report: CollectionReportData,
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth =
    doc.internal.pageSize.getWidth()

  const pageHeight =
    doc.internal.pageSize.getHeight()

  const margin = 12

  doc.setDocumentProperties({
    title: 'Loan POS Collections Report',
    subject: 'Loan Collection Schedules',
    author: 'Loan POS',
    creator: 'Loan POS',
  })

  // ========================================
  // Report Header
  // ========================================

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.setTextColor(22, 101, 52)

  doc.text(
    'Loan POS',
    margin,
    16,
  )

  doc.setFontSize(14)
  doc.setTextColor(30, 41, 59)

  doc.text(
    'Collections Report',
    margin,
    24,
  )

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)

  const generatedAt =
    new Date(report.generatedAt)
      .toLocaleString('en-PH', {
        timeZone: 'Asia/Manila',
      })

  doc.text(
    `Generated: ${generatedAt}`,
    pageWidth - margin,
    16,
    { align: 'right' },
  )

  doc.text(
    `As of: ${report.today}`,
    pageWidth - margin,
    22,
    { align: 'right' },
  )

  let nextY = 31

  if (report.isDemoData) {
    doc.setTextColor(180, 83, 9)

    doc.text(
      'DEMONSTRATION DATA - Not an official financial report',
      margin,
      nextY,
    )

    nextY += 6
  }

  // ========================================
  // Applied Filters
  // ========================================

  doc.setTextColor(71, 85, 105)

  const filterLines =
    getCollectionReportFilterLines(
      report.filters,
    )

  for (const line of filterLines) {
    const wrappedLines: string[] =
      doc.splitTextToSize(
        line.replaceAll('–', '-'),
        pageWidth - margin * 2,
      )

    doc.text(
      wrappedLines,
      margin,
      nextY,
    )

    nextY += wrappedLines.length * 4
  }

  // ========================================
  // Report Summary
  // ========================================

  nextY += 4

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(22, 101, 52)

  doc.text(
    'Collection Summary',
    margin,
    nextY,
  )

  nextY += 6

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(30, 41, 59)

  const summary = report.summary

  doc.text(
    `Installments: ${summary.installmentCount}    Borrowers: ${summary.borrowerCount}`,
    margin,
    nextY,
  )

  nextY += 5

  doc.text(
    `Scheduled: ${formatCollectionReportMoney(summary.scheduledAmount)}`,
    margin,
    nextY,
  )

  doc.text(
    `Credited: ${formatCollectionReportMoney(summary.creditedAmount)}`,
    105,
    nextY,
  )

  doc.text(
    `Remaining: ${formatCollectionReportMoney(summary.remainingAmount)}`,
    200,
    nextY,
  )

  nextY += 5

  doc.text(
    `Due today: ${formatCollectionReportMoney(summary.dueTodayAmount)}`,
    margin,
    nextY,
  )

  doc.text(
    `Overdue: ${formatCollectionReportMoney(summary.overdueAmount)}`,
    105,
    nextY,
  )

  doc.text(
    `Upcoming: ${formatCollectionReportMoney(summary.upcomingAmount)}`,
    200,
    nextY,
  )

  nextY += 5

  doc.text(
    `Applied advances included in credits: ${formatCollectionReportMoney(summary.advanceApplied)}`,
    margin,
    nextY,
  )

  nextY += 4

  doc.setFontSize(8)

  doc.text(
    'Installment credits are not a measure of newly received cash.',
    margin,
    nextY,
  )

  // ========================================
  // Collection Schedule Table
  // ========================================

  const rows = report.rows.map(
    (record) => [
      `${record.borrowerName}\n${record.borrowerCode}`,

      record.loanCode,

      `${record.installmentCode}\n${record.installmentNumber}/${record.totalInstallments}`,

      record.dueDate,

      record.status,

      formatCollectionReportMoney(
        record.scheduledAmount,
      ),

      formatCollectionReportMoney(
        record.creditedAmount,
      ),

      formatCollectionReportMoney(
        record.advanceApplied,
      ),

      formatCollectionReportMoney(
        record.remainingAmount,
      ),
    ],
  )

  autoTable(doc, {
    startY: nextY + 5,

    head: [[
      'Borrower',
      'Loan Ref.',
      'Installment',
      'Due Date',
      'Status',
      'Scheduled',
      'Credited',
      'Advance Included',
      'Remaining',
    ]],

    body: rows,

    theme: 'grid',

    showHead: 'everyPage',

    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2,
      overflow: 'linebreak',
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
      valign: 'middle',
    },

    headStyles: {
      fillColor: [22, 101, 52],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },

    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },

    columnStyles: {
      0: { cellWidth: 37 },
      1: { cellWidth: 20 },
      2: { cellWidth: 29 },
      3: { cellWidth: 24 },
      4: { cellWidth: 23 },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right' },
    },

    margin: {
      top: 12,
      bottom: 16,
      left: margin,
      right: margin,
    },
  })

  // ========================================
  // Page Footers
  // ========================================

  const pageCount = doc.getNumberOfPages()

  for (
    let page = 1;
    page <= pageCount;
    page++
  ) {
    doc.setPage(page)

    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)

    doc.text(
      'Loan POS | Collections Report | Demo Data',
      margin,
      pageHeight - 8,
    )

    doc.text(
      `Page ${page} of ${pageCount}`,
      pageWidth - margin,
      pageHeight - 8,
      { align: 'right' },
    )
  }

  doc.save(
    getCollectionReportFilename(
      report,
      'pdf',
    ),
  )
}