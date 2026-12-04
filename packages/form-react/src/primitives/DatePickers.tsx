import { useState } from 'react'
import {
  formatFormCalendarDate,
  formatFormTimestamp,
  normalizeFormCalendarDate,
  normalizeFormTimeOfDay,
  normalizeFormTimestamp,
  zonedDateTimeToTimestamp,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'
import { formatFormMessage } from '../lib/messages'
import { Button } from '../ui/button'
import { Calendar } from '../ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'

/** 日期/日期时间选择器属性。 */
export interface FormDatePickerProps {
  /** 日期类型：日历日期（`yyyy-MM-dd`）或时间点（UTC 毫秒时间戳）。 */
  mode: 'date' | 'datetime'
  /** 当前受控值。 */
  value: unknown
  /** 值变更回调。 */
  onChange: (value: string | number | null) => void
  /** 失焦回调。 */
  onBlur?: () => void
  /** 展示格式模板。 */
  format?: string
  /** 占位提示。 */
  placeholder?: string
  /** 是否允许清空。 */
  clearable?: boolean
  /** 是否禁用。 */
  disabled?: boolean
  /** 是否校验异常。 */
  invalid?: boolean
  /** 控件 ID。 */
  id?: string
}

/** 内部日期/日期时间选择器，严格遵循 `yyyy-MM-dd` 与 UTC 毫秒 + IANA 时区取值约定。 */
export function FormDatePicker({
  mode,
  value,
  onChange,
  onBlur,
  format,
  placeholder,
  clearable = true,
  disabled = false,
  invalid = false,
  id,
}: FormDatePickerProps) {
  const { timeZone, messages } = useFormReactContext()
  const [open, setOpen] = useState(false)

  const calendarValue =
    mode === 'date'
      ? normalizeFormCalendarDate(value, timeZone)
      : (() => {
          const ts = normalizeFormTimestamp(value)
          return ts !== undefined
            ? formatFormTimestamp(ts, { timeZone, format: 'YYYY-MM-DD' })
            : undefined
        })()

  const timePart =
    mode === 'datetime'
      ? (() => {
          const ts = normalizeFormTimestamp(value)
          return ts !== undefined
            ? formatFormTimestamp(ts, { timeZone, format: 'HH:mm:ss' })
            : '00:00:00'
        })()
      : '00:00:00'

  const selectedDate = calendarValue ? parseCalendarToLocalDate(calendarValue) : undefined

  const displayLabel = (() => {
    if (mode === 'date') {
      return calendarValue ? formatFormCalendarDate(calendarValue, format || 'YYYY-MM-DD') : ''
    }
    const ts = normalizeFormTimestamp(value)
    return ts !== undefined
      ? formatFormTimestamp(ts, { timeZone, format: format || 'YYYY-MM-DD HH:mm:ss' })
      : ''
  })()

  const commitDateAndTime = (dateStr: string, timeStr: string) => {
    if (mode === 'date') {
      onChange(dateStr)
      return
    }
    const [year, month, day] = dateStr.split('-').map(Number)
    const [hour, minute, second] = (normalizeFormTimeOfDay(timeStr) ?? '00:00:00')
      .split(':')
      .map(Number)
    const ts = zonedDateTimeToTimestamp(
      { year: year!, month: month!, day: day!, hour: hour!, minute: minute!, second: second! },
      timeZone,
    )
    onChange(ts)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) onBlur?.()
      }}
    >
      <div className="dxf:relative dxf:flex dxf:w-full dxf:items-center">
        <PopoverTrigger asChild>
          <Button
            id={id}
            variant="outline"
            disabled={disabled}
            aria-invalid={invalid || undefined}
            className={cn(
              'dxf:w-full dxf:justify-start dxf:font-normal',
              !displayLabel && 'dxf:text-placeholder',
              clearable && displayLabel && !disabled && 'dxf:pr-8',
            )}
          >
            <FormIcon
              icon="ri:calendar-line"
              slot="inline-start"
              className="dxf:text-muted-foreground"
            />
            <span className="dxf:truncate">
              {displayLabel ||
                placeholder ||
                (mode === 'datetime'
                  ? messages.selectDateTimePlaceholder
                  : messages.selectDatePlaceholder)}
            </span>
          </Button>
        </PopoverTrigger>
        {clearable && displayLabel && !disabled ? (
          <button
            type="button"
            aria-label={messages.clear}
            onClick={(event) => {
              event.stopPropagation()
              onChange(null)
              onBlur?.()
            }}
            className="dxf:absolute dxf:right-2 dxf:inline-flex dxf:size-5 dxf:items-center dxf:justify-center dxf:rounded-full dxf:text-muted-foreground dxf:hover:bg-hover dxf:hover:text-foreground"
          >
            <FormIcon icon="ri:close-line" className="dxf:size-3.5" />
          </button>
        ) : null}
      </div>
      <PopoverContent className="dxf:w-auto dxf:p-3">
        <div
          className={cn(
            'dxf:flex',
            mode === 'datetime' ? 'dxf:flex-row dxf:items-stretch dxf:gap-3' : 'dxf:flex-col',
          )}
        >
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={(date) => {
              if (!date) return
              const nextDateStr = localDateToCalendarString(date)
              commitDateAndTime(nextDateStr, timePart)
              if (mode === 'date') setOpen(false)
            }}
          />
          {mode === 'datetime' ? (
            <div className="dxf:flex dxf:flex-col dxf:border-l dxf:border-border dxf:pl-3">
              <div className="dxf:mb-2 dxf:flex dxf:h-8 dxf:items-center dxf:justify-center dxf:font-mono dxf:text-body dxf:font-medium dxf:text-foreground">
                {timePart}
              </div>
              <TimeColumnPanel
                value={timePart}
                withSeconds
                onChange={(nextTime) => {
                  const baseDate =
                    calendarValue ??
                    formatFormTimestamp(Date.now(), { timeZone, format: 'YYYY-MM-DD' })
                  commitDateAndTime(baseDate, nextTime)
                }}
              />
            </div>
          ) : null}
        </div>
        {mode === 'datetime' ? (
          <div className="dxf:mt-2.5 dxf:flex dxf:items-center dxf:justify-between dxf:gap-2 dxf:border-t dxf:border-border dxf:pt-2.5">
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                const now = Date.now()
                const nowDate = formatFormTimestamp(now, { timeZone, format: 'YYYY-MM-DD' })
                const nowTime = formatFormTimestamp(now, { timeZone, format: 'HH:mm:ss' })
                commitDateAndTime(nowDate, nowTime)
              }}
            >
              此刻
            </Button>
            <Button size="sm" onClick={() => setOpen(false)}>
              {messages.confirm}
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}

/** 一天中时刻选择器属性（取值 `HH:mm:ss`）。 */
export interface FormTimePickerProps {
  /** 当前受控值。 */
  value: unknown
  /** 值变更回调。 */
  onChange: (value: string | null) => void
  /** 失焦回调。 */
  onBlur?: () => void
  /** 是否包含秒，默认 `true`。 */
  withSeconds?: boolean
  /** 是否允许清空。 */
  clearable?: boolean
  /** 是否禁用。 */
  disabled?: boolean
  /** 是否校验异常。 */
  invalid?: boolean
  /** 控件 ID。 */
  id?: string
}

/** 内部时刻选择器（自定义分列面板，取值固定规范化为 `HH:mm:ss`）。 */
export function FormTimePicker({
  value,
  onChange,
  onBlur,
  withSeconds = true,
  clearable = true,
  disabled = false,
  invalid = false,
  id,
}: FormTimePickerProps) {
  const { messages, timeZone } = useFormReactContext()
  const [open, setOpen] = useState(false)
  const normalized = normalizeFormTimeOfDay(value) ?? ''
  const displayLabel = normalized ? (withSeconds ? normalized : normalized.slice(0, 5)) : ''
  const panelTime = normalized || '00:00:00'

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) onBlur?.()
      }}
    >
      <div className="dxf:relative dxf:flex dxf:w-full dxf:items-center">
        <PopoverTrigger asChild>
          <Button
            id={id}
            variant="outline"
            disabled={disabled}
            aria-invalid={invalid || undefined}
            className={cn(
              'dxf:w-full dxf:justify-start dxf:font-normal',
              !displayLabel && 'dxf:text-placeholder',
              clearable && displayLabel && !disabled && 'dxf:pr-8',
            )}
          >
            <FormIcon
              icon="ri:time-line"
              slot="inline-start"
              className="dxf:text-muted-foreground"
            />
            <span className="dxf:truncate dxf:tabular-nums">{displayLabel || '请选择时间'}</span>
          </Button>
        </PopoverTrigger>
        {clearable && displayLabel && !disabled ? (
          <button
            type="button"
            aria-label={messages.clear}
            onClick={(event) => {
              event.stopPropagation()
              onChange(null)
              onBlur?.()
            }}
            className="dxf:absolute dxf:right-2 dxf:inline-flex dxf:size-5 dxf:items-center dxf:justify-center dxf:rounded-full dxf:text-muted-foreground dxf:hover:bg-hover dxf:hover:text-foreground"
          >
            <FormIcon icon="ri:close-line" className="dxf:size-3.5" />
          </button>
        ) : null}
      </div>
      <PopoverContent className="dxf:w-auto dxf:p-3">
        <TimeColumnPanel
          value={panelTime}
          withSeconds={withSeconds}
          onChange={(nextTime) => onChange(normalizeFormTimeOfDay(nextTime) ?? null)}
        />
        <div className="dxf:mt-2.5 dxf:flex dxf:items-center dxf:justify-between dxf:gap-2 dxf:border-t dxf:border-border dxf:pt-2.5">
          <Button
            size="xs"
            variant="ghost"
            onClick={() => {
              const nowTime = formatFormTimestamp(Date.now(), { timeZone, format: 'HH:mm:ss' })
              onChange(withSeconds ? nowTime : `${nowTime.slice(0, 5)}:00`)
            }}
          >
            此刻
          </Button>
          <Button size="sm" onClick={() => setOpen(false)}>
            {messages.confirm}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

const HOURS = Array.from({ length: 24 }, (_, idx) => String(idx).padStart(2, '0'))
const MINUTES_OR_SECONDS = Array.from({ length: 60 }, (_, idx) => String(idx).padStart(2, '0'))

function TimeColumnPanel({
  value,
  withSeconds,
  onChange,
}: {
  value: string
  withSeconds: boolean
  onChange: (next: string) => void
}) {
  const parts = (normalizeFormTimeOfDay(value) ?? '00:00:00').split(':')
  const hour = parts[0] ?? '00'
  const minute = parts[1] ?? '00'
  const second = parts[2] ?? '00'

  const columns = [
    {
      key: 'hour',
      label: '时',
      items: HOURS,
      current: hour,
      select: (next: string) => onChange(`${next}:${minute}:${withSeconds ? second : '00'}`),
    },
    {
      key: 'minute',
      label: '分',
      items: MINUTES_OR_SECONDS,
      current: minute,
      select: (next: string) => onChange(`${hour}:${next}:${withSeconds ? second : '00'}`),
    },
    ...(withSeconds
      ? [
          {
            key: 'second',
            label: '秒',
            items: MINUTES_OR_SECONDS,
            current: second,
            select: (next: string) => onChange(`${hour}:${minute}:${next}`),
          },
        ]
      : []),
  ]

  return (
    <div className="dxf:flex dxf:gap-1.5">
      {columns.map((col) => (
        <div key={col.key} className="dxf:flex dxf:w-12 dxf:flex-col dxf:gap-1">
          <div className="dxf:text-center dxf:text-[11px] dxf:font-medium dxf:text-muted-foreground">
            {col.label}
          </div>
          <div className="dxf-hide-scrollbar dxf:flex dxf:h-48 dxf:flex-col dxf:gap-0.5 dxf:overflow-y-auto dxf:rounded-[8px] dxf:border dxf:border-border/70 dxf:bg-inset/40 dxf:p-1">
            {col.items.map((item) => {
              const active = item === col.current
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => col.select(item)}
                  className={cn(
                    'dxf:flex dxf:h-7 dxf:shrink-0 dxf:items-center dxf:justify-center dxf:rounded-[6px] dxf:font-mono dxf:text-caption dxf:tabular-nums dxf:transition-colors',
                    active
                      ? 'dxf:bg-primary dxf:font-semibold dxf:text-primary-foreground'
                      : 'dxf:text-foreground dxf:hover:bg-hover',
                  )}
                >
                  {item}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

/** 日期范围选择器属性。 */
export interface FormDateRangePickerProps {
  /** 范围类型。 */
  rangeType: 'DATE' | 'DATETIME'
  /** 当前受控值 `[start, end]`。 */
  value: unknown
  /** 两端都选定时才触发回调。 */
  onChange: (value: (string | number)[]) => void
  /** 失焦回调。 */
  onBlur?: () => void
  /** 分隔符，默认 `至`。 */
  separator?: string
  /** 是否禁用。 */
  disabled?: boolean
  /** 是否校验异常。 */
  invalid?: boolean
  /** 控件 ID。 */
  id?: string
}

/** 内部日期范围选择器，含今天 / 近 7 天 / 近 30 天快捷项，两端选定才回调。 */
export function FormDateRangePicker({
  rangeType,
  value,
  onChange,
  onBlur,
  separator,
  disabled = false,
  invalid = false,
  id,
}: FormDateRangePickerProps) {
  const { timeZone, messages } = useFormReactContext()
  const effectiveSeparator = separator ?? messages.rangeSeparator
  const [open, setOpen] = useState(false)
  const currentRange = Array.isArray(value) ? value : []
  const startCal =
    currentRange[0] !== undefined ? normalizeFormCalendarDate(currentRange[0], timeZone) : undefined
  const endCal =
    currentRange[1] !== undefined ? normalizeFormCalendarDate(currentRange[1], timeZone) : undefined

  const [draftRange, setDraftRange] = useState<{ from?: Date; to?: Date }>({})
  const displayRange = open
    ? draftRange
    : {
        from: startCal ? parseCalendarToLocalDate(startCal) : undefined,
        to: endCal ? parseCalendarToLocalDate(endCal) : undefined,
      }

  const commitCalendarPair = (fromStr: string, toStr: string) => {
    if (rangeType === 'DATETIME') {
      const [fy, fm, fd] = fromStr.split('-').map(Number)
      const [ty, tm, td] = toStr.split('-').map(Number)
      onChange([
        zonedDateTimeToTimestamp(
          { year: fy!, month: fm!, day: fd!, hour: 0, minute: 0, second: 0 },
          timeZone,
        ),
        zonedDateTimeToTimestamp(
          { year: ty!, month: tm!, day: td!, hour: 23, minute: 59, second: 59 },
          timeZone,
        ),
      ])
    } else {
      onChange([fromStr, toStr])
    }
    setOpen(false)
  }

  const applyShortcut = (daysBack: number) => {
    const today = new Date()
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysBack)
    commitCalendarPair(localDateToCalendarString(start), localDateToCalendarString(today))
  }

  const label = startCal && endCal ? `${startCal} ${effectiveSeparator} ${endCal}` : ''

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setDraftRange({
            from: startCal ? parseCalendarToLocalDate(startCal) : undefined,
            to: endCal ? parseCalendarToLocalDate(endCal) : undefined,
          })
        } else {
          onBlur?.()
        }
        setOpen(nextOpen)
      }}
    >
      <div className="dxf:relative dxf:flex dxf:w-full dxf:items-center">
        <PopoverTrigger asChild>
          <Button
            id={id}
            variant="outline"
            disabled={disabled}
            aria-invalid={invalid || undefined}
            className={cn(
              'dxf:w-full dxf:justify-start dxf:font-normal',
              !label && 'dxf:text-placeholder',
              label && !disabled && 'dxf:pr-8',
            )}
          >
            <FormIcon
              icon="ri:calendar-event-line"
              slot="inline-start"
              className="dxf:text-muted-foreground"
            />
            <span className="dxf:truncate">{label || messages.selectDateRangePlaceholder}</span>
          </Button>
        </PopoverTrigger>
        {label && !disabled ? (
          <button
            type="button"
            aria-label={messages.clear}
            onClick={(event) => {
              event.stopPropagation()
              onChange([])
              onBlur?.()
            }}
            className="dxf:absolute dxf:right-2 dxf:inline-flex dxf:size-5 dxf:items-center dxf:justify-center dxf:rounded-full dxf:text-muted-foreground dxf:hover:bg-hover dxf:hover:text-foreground"
          >
            <FormIcon icon="ri:close-line" className="dxf:size-3.5" />
          </button>
        ) : null}
      </div>
      <PopoverContent className="dxf:w-auto dxf:p-3">
        <div className="dxf:mb-2 dxf:flex dxf:gap-1 dxf:border-b dxf:border-border dxf:pb-2">
          <Button size="xs" variant="ghost" onClick={() => applyShortcut(0)}>
            {messages.shortcutToday}
          </Button>
          <Button size="xs" variant="ghost" onClick={() => applyShortcut(6)}>
            {messages.shortcutLast7Days}
          </Button>
          <Button size="xs" variant="ghost" onClick={() => applyShortcut(29)}>
            {messages.shortcutLast30Days}
          </Button>
        </div>
        <Calendar
          mode="range"
          selected={
            displayRange.from ? { from: displayRange.from, to: displayRange.to } : undefined
          }
          onSelect={(range) => {
            setDraftRange({ from: range?.from, to: range?.to })
            if (range?.from && range?.to) {
              commitCalendarPair(
                localDateToCalendarString(range.from),
                localDateToCalendarString(range.to),
              )
            }
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/** 多日期选择器属性。 */
export interface FormDateMultiplePickerProps {
  /** 当前受控日期数组。 */
  value: unknown
  /** 变更回调。 */
  onChange: (value: string[]) => void
  /** 失焦回调。 */
  onBlur?: () => void
  /** 最多可选日期数。 */
  maximumSelections?: number
  /** 是否禁用。 */
  disabled?: boolean
  /** 是否校验异常。 */
  invalid?: boolean
  /** 控件 ID。 */
  id?: string
}

/** 内部多日期选择器（取值 `yyyy-MM-dd[]`）。 */
export function FormDateMultiplePicker({
  value,
  onChange,
  onBlur,
  maximumSelections = 20,
  disabled = false,
  invalid = false,
  id,
}: FormDateMultiplePickerProps) {
  const { timeZone, messages } = useFormReactContext()
  const [open, setOpen] = useState(false)
  const items = Array.isArray(value)
    ? value
        .map((item) => normalizeFormCalendarDate(item, timeZone))
        .filter((item): item is string => Boolean(item))
    : []
  const selectedDates = items.map(parseCalendarToLocalDate)

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) onBlur?.()
      }}
    >
      <div className="dxf:relative dxf:flex dxf:w-full dxf:items-center">
        <PopoverTrigger asChild>
          <Button
            id={id}
            variant="outline"
            disabled={disabled}
            aria-invalid={invalid || undefined}
            className={cn(
              'dxf:w-full dxf:justify-start dxf:font-normal',
              items.length === 0 && 'dxf:text-placeholder',
              items.length > 0 && !disabled && 'dxf:pr-8',
            )}
          >
            <FormIcon
              icon="ri:calendar-schedule-line"
              slot="inline-start"
              className="dxf:text-muted-foreground"
            />
            <span className="dxf:truncate">
              {items.length === 0
                ? messages.selectMultipleDatesPlaceholder
                : items.length <= 2
                  ? items.join(', ')
                  : formatFormMessage(messages.multipleDatesSummary, {
                      preview: items.slice(0, 2).join(', '),
                      count: items.length,
                    })}
            </span>
          </Button>
        </PopoverTrigger>
        {items.length > 0 && !disabled ? (
          <button
            type="button"
            aria-label={messages.clear}
            onClick={(event) => {
              event.stopPropagation()
              onChange([])
              onBlur?.()
            }}
            className="dxf:absolute dxf:right-2 dxf:inline-flex dxf:size-5 dxf:items-center dxf:justify-center dxf:rounded-full dxf:text-muted-foreground dxf:hover:bg-hover dxf:hover:text-foreground"
          >
            <FormIcon icon="ri:close-line" className="dxf:size-3.5" />
          </button>
        ) : null}
      </div>
      <PopoverContent className="dxf:w-auto dxf:p-3">
        <Calendar
          mode="multiple"
          max={maximumSelections}
          selected={selectedDates}
          onSelect={(dates) => {
            const next = (dates ?? []).map(localDateToCalendarString).sort()
            onChange(next)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

function parseCalendarToLocalDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year!, month! - 1, day!)
}

function localDateToCalendarString(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
