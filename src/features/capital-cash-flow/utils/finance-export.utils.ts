import type { CashReconciliation, FinanceState, FinancialEntry } from '../types/finance.types'
import { transactionStatus } from './finance-ledger.utils'
import { countStatus, currentCountBalance, resolvedAmount, unresolvedAmount } from './reconciliation.utils'

type ExportCell = string | number
interface ExportSheet { name: string; headers: string[]; rows: ExportCell[][] }

function transactionSheets(state: FinanceState, entries: FinancialEntry[]): ExportSheet[] {
  return [
    { name: 'Transactions', headers: ['Reference','Effective date','Recorded at','Type','Status','Source','Source reference','Description','Cash movement (PHP)','Reason','Category','Recipient','Salary period','Proof filename','Reverses','Replaces','Funding override'],
      rows: entries.map((r) => [r.reference, r.effectiveDate, r.recordedAt, r.kind, transactionStatus(state.ledger, r), r.source, r.sourceReference ?? '', r.description, r.cashDelta / 100, r.reason, r.category ?? '', r.recipient ?? '', r.salaryPeriod ?? '', r.attachment?.name ?? '', state.ledger.find((p) => p.id === r.reversesId)?.reference ?? '', state.ledger.find((p) => p.id === r.replacesId)?.reference ?? '', r.fundingOverride ? 'Yes' : 'No']) },
    { name: 'Components', headers: ['Transaction','Component','Signed amount (PHP)'], rows: entries.flatMap((r) => r.components.map((c) => [r.reference, c.kind, c.amount / 100])) },
  ]
}
function reconciliationSheets(state: FinanceState, entries: CashReconciliation[]): ExportSheet[] {
  const ref = (id: string | null) => state.counts.find((r) => r.id === id)?.reference ?? ''
  const ids = new Set(entries.map((r) => r.id))
  return [
    { name: 'Reconciliation', headers: ['Reference','Count date','Recorded at','Snapshot ledger count','Expected snapshot (PHP)','Actual (PHP)','Difference (PHP)','Recalculated date balance (PHP)','Resolved (PHP)','Unresolved (PHP)','Status','Related count','Replaces','Reason'],
      rows: entries.map((r) => [r.reference, r.effectiveDate, r.recordedAt, r.ledgerCutoff, r.expectedCash / 100, r.actualCash / 100, r.difference / 100, currentCountBalance(state, r) / 100, resolvedAmount(state, r.id) / 100, unresolvedAmount(state, r) / 100, countStatus(state, r), ref(r.relatedCountId), ref(r.replacesId), r.reason]) },
    { name: 'Detailed counts', headers: ['Count','Item','Amount (PHP)'], rows: entries.flatMap((r) => r.breakdown.map((b) => [r.reference,b.label,b.amount / 100])) },
    { name: 'Resolutions', headers: ['Count','Type','Amount (PHP)','Transaction','Recorded at','Reason'],
      rows: state.resolutions.filter((r) => ids.has(r.countId)).map((r) => [ref(r.countId), r.kind, r.amount / 100, state.ledger.find((e) => e.id === r.ledgerEntryId)?.reference ?? '', r.recordedAt, r.reason]) },
    { name: 'Count adjustments', headers: ['Count','Type','Replacement','Recorded at','Reason'],
      rows: state.countAdjustments.filter((r) => ids.has(r.countId)).map((r) => [ref(r.countId), r.kind, ref(r.replacementId), r.recordedAt, r.reason]) },
  ]
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadProof(file: File) { download(file, file.name) }

async function exportSheets(sheets: ExportSheet[], format: 'excel' | 'pdf', filename: string) {
  if (format === 'excel') {
    const ExcelJS = (await import('exceljs')).default
    const workbook = new ExcelJS.Workbook()
    const cover = workbook.addWorksheet('Read me')
    cover.addRow(['Loan POS — session demonstration only'])
    cover.addRow(['Opening legacy loan/payment records are excluded. Not an official financial report.'])
    cover.addRow(['Export contains the selected records and their linked details. All amounts are in PHP.'])
    cover.addRow(['Created at', new Date().toISOString()])
    cover.getColumn(1).width = 100
    for (const sheet of sheets) {
      const ws = workbook.addWorksheet(sheet.name)
      ws.addRow(sheet.headers)
      ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
      ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF17634A' } }
      for (const row of sheet.rows) ws.addRow(row)
      sheet.headers.forEach((h, i) => { const col = ws.getColumn(i + 1); col.width = Math.min(42, Math.max(15, h.length + 3)); if (h.includes('(PHP)')) col.numFmt = '#,##0.00;[Red]-#,##0.00' })
      ws.views = [{ state: 'frozen', ySplit: 1 }]
    }
    const buffer = await workbook.xlsx.writeBuffer()
    download(new Blob([new Uint8Array(buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename + '.xlsx')
  } else {
    const { jsPDF } = await import('jspdf')
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    let y = 15
    function header() {
      doc.setFontSize(16); doc.setTextColor(23, 99, 74)
      doc.text('Loan POS - Capital & Cash Flow', 12, 13)
      doc.setFontSize(9); doc.setTextColor(60)
      doc.text('DEMO SESSION ONLY | All monetary amounts in PHP', 12, 19)
      y = 28
    }
    function line(text: string, size = 9) {
      doc.setFontSize(size); doc.setTextColor(40)
      for (const part of doc.splitTextToSize(text.replace(/[^\x20-\x7E]/g, ' '), 186) as string[]) {
        if (y > 282) { doc.addPage(); header(); doc.setFontSize(size) }
        doc.text(part, 12, y); y += 4.5
      }
    }
    header()
    line('Opening legacy records excluded. Export includes selected records and linked details.')
    for (const sheet of sheets) {
      y += 3
      line(sheet.name, 12)
      if (!sheet.rows.length) line('No matching records.')
      for (const row of sheet.rows) {
        line(sheet.headers.map((h, i) => h + ': ' + (typeof row[i] === 'number' && h.includes('(PHP)') ? Number(row[i]).toFixed(2) : String(row[i] ?? ''))).join(' | '))
        y += 2
      }
    }
    doc.save(filename + '.pdf')
  }
}
export async function exportTransactions(state: FinanceState, rows: FinancialEntry[], format: 'excel' | 'pdf') {
  await exportSheets(transactionSheets(state, rows), format, 'Loan_POS_Financial_Transactions')
}
export async function exportCounts(state: FinanceState, rows: CashReconciliation[], format: 'excel' | 'pdf') {
  await exportSheets(reconciliationSheets(state, rows), format, 'Loan_POS_Cash_Reconciliation')
}
