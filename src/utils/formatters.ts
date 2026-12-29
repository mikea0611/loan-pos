import type { DateFormat } from '@/features/settings/types/settings.types'
import { displayDate, manilaDate } from '@/features/settings/utils/settings.utils'
import { getAdminState } from '@/features/settings/utils/settings.store'
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',minimumFractionDigits:2,maximumFractionDigits:2}).format(amount)
}
export function formatNumber(value: number): string { return new Intl.NumberFormat('en-PH').format(value) }
export function formatPercentage(value: number, decimals=2): string { return value.toLocaleString('en-PH',{minimumFractionDigits:decimals,maximumFractionDigits:decimals})+'%' }
export function formatDate(value: string | Date, dateFormat?: DateFormat): string { return displayDate(value,dateFormat ?? getAdminState().preferences.dateFormat) }
export function formatDateTime(value: string | Date, dateFormat?: DateFormat): string {
  if(!manilaDate(value)) return '—'
  const date=(value instanceof Date ? value : new Date(value))
  return formatDate(value,dateFormat)+', '+new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',hour:'numeric',minute:'2-digit',hour12:true}).format(date)
}
