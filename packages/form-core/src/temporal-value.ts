/** 日历日期标准格式正则（yyyy-MM-dd，与时区无关）。 */
export const FORM_CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** 一天中时刻的标准格式正则（HH:mm:ss）。 */
export const FORM_TIME_OF_DAY_PATTERN = /^\d{2}:\d{2}:\d{2}$/

/** 仅到分钟的时刻格式正则（HH:mm）。 */
const FORM_TIME_SHORT_PATTERN = /^\d{2}:\d{2}$/

/**
 * 将未知输入规范化为与时区无关的日历日期文本（`yyyy-MM-dd`）。
 *
 * @param value 原始日期值（支持 `yyyy-MM-dd`、ISO 字符串、`Date` 或 UTC 毫秒时间戳）。
 * @param timeZone 换算 `Date` 或时间戳时使用的 IANA 时区，缺省时采用运行环境时区。
 * @returns 合法的 `yyyy-MM-dd` 文本；无法解析时返回 `undefined`。
 */
export function normalizeFormCalendarDate(value: unknown, timeZone?: string): string | undefined {
  if (value === null || value === undefined || value === '') return undefined
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return undefined
    const prefix = /^(\d{4})-(\d{2})-(\d{2})(?:$|T|\s)/.exec(trimmed)
    if (prefix) {
      const candidate = `${prefix[1]}-${prefix[2]}-${prefix[3]}`
      return isValidCalendarDateParts(Number(prefix[1]), Number(prefix[2]), Number(prefix[3]))
        ? candidate
        : undefined
    }
    const parsed = Date.parse(trimmed)
    if (!Number.isFinite(parsed)) return undefined
    return formatFormTimestamp(parsed, { timeZone, format: 'YYYY-MM-DD' })
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return formatFormTimestamp(value, { timeZone, format: 'YYYY-MM-DD' })
  }
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return formatFormTimestamp(value.getTime(), { timeZone, format: 'YYYY-MM-DD' })
  }
  return undefined
}

/**
 * 将未知输入规范化为一天中的时刻文本（`HH:mm:ss`）。
 *
 * @param value 原始时刻值（支持 `HH:mm:ss`、`HH:mm` 或 `Date`）。
 * @param timeZone 换算 `Date` 时使用的 IANA 时区。
 * @returns 合法的 `HH:mm:ss` 文本；无法解析时返回 `undefined`。
 */
export function normalizeFormTimeOfDay(value: unknown, timeZone?: string): string | undefined {
  if (value === null || value === undefined || value === '') return undefined
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (FORM_TIME_OF_DAY_PATTERN.test(trimmed)) {
      return isValidTimeParts(trimmed) ? trimmed : undefined
    }
    if (FORM_TIME_SHORT_PATTERN.test(trimmed)) {
      const full = `${trimmed}:00`
      return isValidTimeParts(full) ? full : undefined
    }
    return undefined
  }
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return formatFormTimestamp(value.getTime(), { timeZone, format: 'HH:mm:ss' })
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return formatFormTimestamp(value, { timeZone, format: 'HH:mm:ss' })
  }
  return undefined
}

/**
 * 将未知输入规范化为 UTC 毫秒时间戳。
 *
 * @param value 原始时间点值（支持有限毫秒数字、`Date`、可解析的时间文本）。
 * @returns UTC 毫秒时间戳；无法解析时返回 `undefined`。
 */
export function normalizeFormTimestamp(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined
  if (typeof value === 'number') return Number.isFinite(value) ? Math.trunc(value) : undefined
  if (value instanceof Date) {
    const ms = value.getTime()
    return Number.isFinite(ms) ? ms : undefined
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return undefined
    if (/^-?\d+$/.test(trimmed)) {
      const numeric = Number(trimmed)
      return Number.isFinite(numeric) ? Math.trunc(numeric) : undefined
    }
    const parsed = Date.parse(trimmed)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

/**
 * 按指定 IANA 时区与格式模板格式化 UTC 毫秒时间戳。
 *
 * 支持 `YYYY`、`MM`、`DD`、`HH`、`mm`、`ss` 占位符；时区无效时自动回退至 UTC。
 *
 * @param timestamp UTC 毫秒时间戳。
 * @param options 格式化选项，包含 IANA 时区与模板。
 * @returns 格式化后的展示文本。
 */
export function formatFormTimestamp(
  timestamp: number,
  options?: {
    /** IANA 时区标识，例如 `Asia/Shanghai`、`UTC`。 */
    timeZone?: string
    /** 展示模板，默认 `YYYY-MM-DD HH:mm:ss`。 */
    format?: string
  },
): string {
  if (!Number.isFinite(timestamp)) return ''
  const date = new Date(timestamp)
  const format = options?.format || 'YYYY-MM-DD HH:mm:ss'
  const parts = extractDateTimeParts(date, options?.timeZone)
  return format
    .replace(/YYYY/g, parts.year)
    .replace(/MM/g, parts.month)
    .replace(/DD/g, parts.day)
    .replace(/HH/g, parts.hour)
    .replace(/mm/g, parts.minute)
    .replace(/ss/g, parts.second)
}

/**
 * 按模板格式化与时区无关的日历日期（`yyyy-MM-dd`）。
 *
 * @param value `yyyy-MM-dd` 文本。
 * @param format 展示模板，默认 `YYYY-MM-DD`。
 * @returns 格式化后的展示文本。
 */
export function formatFormCalendarDate(value: string, format = 'YYYY-MM-DD'): string {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!matched) return value
  return format
    .replace(/YYYY/g, matched[1]!)
    .replace(/MM/g, matched[2]!)
    .replace(/DD/g, matched[3]!)
}

/**
 * 将任意受支持的日期/时间值转为可比较的数值键。
 *
 * - `yyyy-MM-dd` 按 UTC 零点毫秒比较，避免时区偏差。
 * - `HH:mm:ss` 按当日秒数比较。
 * - UTC 毫秒时间戳与 `Date`/ISO 字符串按毫秒数比较。
 *
 * @param value 待比较的时间值。
 * @returns 可比较数值，无法解析时返回 `undefined`。
 */
export function toFormTemporalComparable(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (value instanceof Date) {
    const ms = value.getTime()
    return Number.isFinite(ms) ? ms : undefined
  }
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (FORM_CALENDAR_DATE_PATTERN.test(trimmed)) {
    const [year, month, day] = trimmed.split('-').map(Number)
    if (!isValidCalendarDateParts(year!, month!, day!)) return undefined
    return Date.UTC(year!, month! - 1, day!)
  }
  if (FORM_TIME_OF_DAY_PATTERN.test(trimmed) || FORM_TIME_SHORT_PATTERN.test(trimmed)) {
    const normalized = trimmed.length === 5 ? `${trimmed}:00` : trimmed
    if (!isValidTimeParts(normalized)) return undefined
    const [hour, minute, second] = normalized.split(':').map(Number)
    return hour! * 3600 + minute! * 60 + second!
  }
  if (/^-?\d+$/.test(trimmed)) {
    const numeric = Number(trimmed)
    return Number.isFinite(numeric) ? numeric : undefined
  }
  const parsed = Date.parse(trimmed)
  return Number.isFinite(parsed) ? parsed : undefined
}

/**
 * 比较两个日期或时间值的先后顺序。
 *
 * @param left 左值。
 * @param right 右值。
 * @returns 左小于右返回 `-1`，相等返回 `0`，左大于右返回 `1`，任一不可解析返回 `undefined`。
 */
export function compareFormTemporalValues(left: unknown, right: unknown): -1 | 0 | 1 | undefined {
  const leftComparable = toFormTemporalComparable(left)
  const rightComparable = toFormTemporalComparable(right)
  if (leftComparable === undefined || rightComparable === undefined) return undefined
  if (leftComparable < rightComparable) return -1
  if (leftComparable > rightComparable) return 1
  return 0
}

/**
 * 将某 IANA 时区下的年月日时分秒转换为 UTC 毫秒时间戳。
 *
 * @param parts 本地日历与时钟分量。
 * @param timeZone IANA 时区标识，缺省时按运行环境时区解析。
 * @returns 对应的 UTC 毫秒时间戳。
 */
export function zonedDateTimeToTimestamp(
  parts: {
    year: number
    month: number
    day: number
    hour: number
    minute: number
    second: number
  },
  timeZone?: string,
): number {
  if (!timeZone) {
    return new Date(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    ).getTime()
  }
  const guessUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  )
  const actual = extractDateTimeParts(new Date(guessUtc), timeZone)
  const actualAsUtc = Date.UTC(
    Number(actual.year),
    Number(actual.month) - 1,
    Number(actual.day),
    Number(actual.hour),
    Number(actual.minute),
    Number(actual.second),
  )
  const offset = actualAsUtc - guessUtc
  return guessUtc - offset
}

function isValidCalendarDateParts(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}

function isValidTimeParts(value: string): boolean {
  const [hour, minute, second] = value.split(':').map(Number)
  return (
    Number.isInteger(hour) &&
    Number.isInteger(minute) &&
    Number.isInteger(second) &&
    hour! >= 0 &&
    hour! <= 23 &&
    minute! >= 0 &&
    minute! <= 59 &&
    second! >= 0 &&
    second! <= 59
  )
}

function extractDateTimeParts(
  date: Date,
  timeZone?: string,
): {
  year: string
  month: string
  day: string
  hour: string
  minute: string
  second: string
} {
  let formatter: Intl.DateTimeFormat
  try {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
  } catch {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
  }
  const map = new Map<string, string>()
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') map.set(part.type, part.value)
  }
  const hourRaw = map.get('hour') ?? '00'
  return {
    year: map.get('year') ?? '0000',
    month: map.get('month') ?? '01',
    day: map.get('day') ?? '01',
    hour: hourRaw === '24' ? '00' : hourRaw,
    minute: map.get('minute') ?? '00',
    second: map.get('second') ?? '00',
  }
}
