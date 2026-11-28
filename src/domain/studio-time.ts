export const STUDIO_TIME_ZONE = 'Europe/Belgrade'

const dateParts = new Intl.DateTimeFormat('en', {
  timeZone: STUDIO_TIME_ZONE,
  calendar: 'iso8601',
  numberingSystem: 'latn',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function studioDate(at = new Date()): string {
  const parts = dateParts.formatToParts(at)
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value

  return `${part('year')}-${part('month')}-${part('day')}`
}

export function formatStudioTime(at: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: STUDIO_TIME_ZONE,
    dateStyle: 'full',
    timeStyle: 'short',
    hourCycle: 'h23',
  }).format(at)
}

export function formatDinars(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'RSD',
    currencyDisplay: 'code',
    maximumFractionDigits: 0,
  }).format(amount)
}
