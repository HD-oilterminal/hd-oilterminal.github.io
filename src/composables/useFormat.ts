import { CalendarDate, type DateValue, getLocalTimeZone } from '@internationalized/date'
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'

dayjs.extend(customParseFormat)

export const numeric = (value: any, minimumFractionDigits = 3): string => {
  const number = String(value).replace(/(?!^-)[^0-9.]/g, '')
  if ('' === number || isNaN(Number(number))) return ''

  return Number(number).toLocaleString('ko', { minimumFractionDigits, maximumFractionDigits: minimumFractionDigits })
}

export const temporal = (value: any) => {
  const v = Number(value)
  if (!v || isNaN(Number(v)) || v < 1) return ''

  const h = Math.floor(v / 60)
  const m = v % 60
  return h > 0 ? `${h}시간 ${m}분` : `${m}분`
}

export const pad = (value?: string | number, basic: string = '0', pad: number = 2): string => {
  const n = Number(value)
  if (!value || isNaN(n) || n <= 0) return basic

  return pad ? value.toString().padStart(pad, '0') : value.toString()
}

export const padTime = (value: string | undefined, basic: string): string => {
  if (value === undefined) return basic

  const n = Number(value)
  if (isNaN(n) || n < 0) return basic

  return String(n).padStart(2, '0')
}

export const dateString = (value?: DateValue, format = 'YYYY-MM-DD'): string => {
  return value ? dayjs(value.toDate(getLocalTimeZone())).format(format) : ''
}

export const toDate = (value?: string, format = 'YYYY-MM-DD') => {
  if (!value) return undefined

  const parsed = dayjs(value, format, true)
  return parsed.isValid() ? new CalendarDate(parsed.year(), parsed.month() + 1, parsed.date()) : undefined
}

export const paginate = (list: any[], page = 1, pageSize = 10, start = (page - 1) * pageSize) => ({
  page,
  list: list.slice(start, start + pageSize),
  totalCount: list.length,
  total_page: Math.floor(list.length / pageSize) + 1
})

export const cellphone = (value?: string) => {
  const digits = String(value ?? '').replace(/\D/g, '')
  if (digits.length < 9) return digits

  const area = digits.startsWith('02') ? 2 : 3
  return `${digits.slice(0, area)}-${digits.slice(area, -4)}-${digits.slice(-4)}`
}
