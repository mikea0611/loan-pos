import { dateFormats } from '../types/settings.types'
import type {
  DateFormat,
  Preferences,
  PaymentMethodSetting,
} from '../types/settings.types'

export function defaultPreferences(): Preferences {
  return {
    dateFormat: 'MMM D, YYYY',
    monthlyRate: '10',

    paymentMethods: [
      'Cash',
      'GCash',
      'Bank Transfer',
      'Other',
    ].map((name, i) => ({
      id: 'method-' + (i + 1),
      name,
      active: true,
    })),

    allowManualMethod: true,

    notifications: {
      enabled: true,
      dueToday: true,
      upcoming: true,
      overdue: true,
      reminders: true,
      financial: true,
      reconciliation: true,
      leadDays: 3,
    },
  }
}

export function object(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  )
}

export function requireSetting(
  condition: unknown,
  message: string,
): asserts condition {
  if (!condition) {
    throw new Error(message)
  }
}

export function methodName(value: string) {
  const hasControlCharacters = Array.from(value).some(
    (character) => {
      const code = character.charCodeAt(0)

      return code <= 31 || code === 127
    },
  )

  requireSetting(
    !hasControlCharacters,
    'Payment method cannot contain control characters.',
  )

  const clean = value.trim().replace(/\s+/g, ' ')

  requireSetting(
    clean.length > 0 && clean.length <= 60,
    'Enter a payment method with 1–60 characters.',
  )

  requireSetting(
    clean !== '__manual__',
    'This method name is reserved.',
  )

  return clean
}

export function methodKey(value: string) {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('en-PH')
}

export function validateRate(value: string) {
  requireSetting(
    /^\d+(\.\d{1,4})?$/.test(value.trim()),
    'Use a non-negative rate with up to four decimal places.',
  )

  const [whole, fraction = ''] =
    value.trim().split('.')

  requireSetting(
    BigInt(whole) * 10000n +
      BigInt(fraction.padEnd(4, '0')) <=
      BigInt(Number.MAX_SAFE_INTEGER),
    'Interest rate exceeds supported precision.',
  )

  return value.trim()
}

export function validatePreferences(
  value: unknown,
): asserts value is Preferences {
  requireSetting(
    object(value),
    'Invalid preferences.',
  )

  requireSetting(
    typeof value.dateFormat === 'string' &&
      dateFormats.some(
        (format) => format === value.dateFormat,
      ),
    'Invalid date format.',
  )

  requireSetting(
    typeof value.monthlyRate === 'string',
    'Invalid monthly rate.',
  )

  validateRate(value.monthlyRate)

  requireSetting(
    Array.isArray(value.paymentMethods) &&
      value.paymentMethods.length <= 100,
    'Invalid payment method list.',
  )

  const ids = new Set<string>()
  const names = new Set<string>()

  let active = 0

  for (const method of value.paymentMethods as unknown[]) {
    requireSetting(
      object(method) &&
        typeof method.id === 'string' &&
        !!method.id &&
        typeof method.name === 'string' &&
        typeof method.active === 'boolean',
      'Invalid payment method.',
    )

    requireSetting(
      methodName(method.name) === method.name &&
        !names.has(methodKey(method.name)) &&
        !ids.has(method.id),
      'Duplicate or invalid payment method.',
    )

    ids.add(method.id)
    names.add(methodKey(method.name))

    if (method.active) {
      active++
    }
  }

  requireSetting(
    typeof value.allowManualMethod === 'boolean' &&
      (active > 0 || value.allowManualMethod),
    'At least one method or manual entry must be enabled.',
  )

  const notifications = value.notifications

  requireSetting(
    object(notifications),
    'Invalid notification preferences.',
  )

  for (const key of [
    'enabled',
    'dueToday',
    'upcoming',
    'overdue',
    'reminders',
    'financial',
    'reconciliation',
  ]) {
    requireSetting(
      typeof notifications[key] === 'boolean',
      'Invalid notification preference: ' + key,
    )
  }

  requireSetting(
    typeof notifications.leadDays === 'number' &&
      Number.isInteger(notifications.leadDays) &&
      notifications.leadDays >= 0 &&
      notifications.leadDays <= 30,
    'Reminder lead time must be 0–30 days.',
  )
}

export type MethodPreferences = Pick<
  Preferences,
  'paymentMethods' | 'allowManualMethod'
>

export function canonicalPaymentMethod(
  value: string,
  preferences: MethodPreferences,
): string {
  const clean = methodName(value)

  const found = preferences.paymentMethods.find(
    (method) =>
      methodKey(method.name) === methodKey(clean),
  )

  if (found) {
    requireSetting(
      found.active,
      'This payment method is disabled.',
    )

    return found.name
  }

  requireSetting(
    preferences.allowManualMethod,
    'Select an enabled payment method.',
  )

  return clean
}

export function addMethod(
  methods: PaymentMethodSetting[],
  name: string,
) {
  const clean = methodName(name)

  requireSetting(
    !methods.some(
      (method) =>
        methodKey(method.name) === methodKey(clean),
    ),
    'Payment method already exists; reactivate it if disabled.',
  )

  return [
    ...methods,
    {
      id: crypto.randomUUID(),
      name: clean,
      active: true,
    },
  ]
}

export function manilaDate(
  value: string | Date,
): string {
  if (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    const date = new Date(value + 'T00:00:00Z')

    return Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
      ? value
      : ''
  }

  const date =
    value instanceof Date
      ? value
      : new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return ''
  }

  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Manila',
  }).formatToParts(date)

  return ['year', 'month', 'day']
    .map(
      (key) =>
        parts.find((part) => part.type === key)
          ?.value ?? '',
    )
    .join('-')
}

export function displayDate(
  value: string | Date,
  style: DateFormat,
): string {
  const iso = manilaDate(value)

  if (!iso) {
    return '—'
  }

  const [year, month, day] = iso.split('-')

  if (style === 'YYYY-MM-DD') {
    return iso
  }

  if (style === 'DD/MM/YYYY') {
    return day + '/' + month + '/' + year
  }

  if (style === 'MM/DD/YYYY') {
    return month + '/' + day + '/' + year
  }

  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Manila',
  }).format(new Date(iso + 'T00:00:00Z'))
}