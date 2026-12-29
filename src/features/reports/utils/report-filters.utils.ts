import { isoDate } from '../../capital-cash-flow/utils/finance-ledger.utils'
import { allEntities } from '../types/report.types'
import type { DateRange, ReportFilters, ReportLoan, ReportPreset, ReportSchedule } from '../types/report.types'

export function assertRange(range: DateRange) {
  if ((range.from && !isoDate(range.from)) || (range.to && !isoDate(range.to))) {
    throw new Error('Enter valid start and end dates.')
  }
  if (range.from && range.to && range.from > range.to) throw new Error('Start date must be on or before end date.')
}
export function inRange(date: string, range: DateRange) {
  return !!date && (!range.from || date >= range.from) && (!range.to || date <= range.to)
}
export function monthEnd(year: number, month: number) {
  const date = new Date(Date.UTC(year, month, 0))
  return date.toISOString().slice(0, 10)
}
export function rangeForPreset(preset: Exclude<ReportPreset, 'Custom'>, today: string): DateRange {
  if (!isoDate(today)) throw new Error('Invalid report date.')
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7))
  switch (preset) {
    case 'Today': return { from: today, to: today }
    case 'This Month': return { from: today.slice(0, 7) + '-01', to: monthEnd(year, month) }
    case 'Last Month': {
      const previous = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 10)
      return { from: previous, to: monthEnd(Number(previous.slice(0, 4)), Number(previous.slice(5, 7))) }
    }
    case 'This Year': return { from: today.slice(0, 4) + '-01-01', to: today.slice(0, 4) + '-12-31' }
    case 'All Time': return { from: '', to: '' }
  }
}
export function defaultFilters(today: string): ReportFilters {
  return { ...rangeForPreset('This Month', today), borrowerCode: allEntities, loanCode: allEntities,
    loanStatus: allEntities, scheduleStatus: allEntities, paymentMethod: allEntities }
}
export function businessFilters(range: DateRange): ReportFilters {
  return { ...range, borrowerCode: allEntities, loanCode: allEntities, loanStatus: allEntities,
    scheduleStatus: allEntities, paymentMethod: allEntities }
}
export function rangeLabel(range: DateRange) {
  return range.from && range.to ? range.from + ' to ' + range.to
    : range.from ? 'From ' + range.from : range.to ? 'Through ' + range.to : 'All dates'
}
export function loanKey(row: { borrowerCode: string; loanCode: string }) {
  return row.borrowerCode + '|' + row.loanCode
}
export function matchesEntity(row: { borrowerCode: string; loanCode: string }, filters: ReportFilters) {
  return (filters.borrowerCode === allEntities || filters.borrowerCode === row.borrowerCode) &&
    (filters.loanCode === allEntities || filters.loanCode === loanKey(row))
}
export function isReleased(loan: ReportLoan) {
  return !!loan.releasedOn && loan.status !== 'Cancelled' && loan.status !== 'Pending Release'
}
export function loanDate(loan: ReportLoan) { return loan.releasedOn ?? loan.releaseDate }
export function scheduleStatus(row: ReportSchedule, today: string) {
  if (row.status === 'Cancelled' || row.status === 'Settled Early') return row.status
  if (row.remainingAmount === 0) return 'Paid'
  if (row.dueDate < today) return 'Overdue'
  if (row.dueDate === today) return 'Due Today'
  return 'Upcoming'
}
/** Accounting balances of future ledger dates must never appear as today's cash. */
export function closingDate(range: DateRange, today: string) {
  return range.to && range.to < today ? range.to : today
}
