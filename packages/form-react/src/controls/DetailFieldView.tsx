import { useEffect, useState } from 'react'
import {
  formatDesignerNumber,
  formatFormCalendarDate,
  formatFormTimestamp,
  normalizeFormCalendarDate,
  normalizeFormTimeOfDay,
  normalizeFormTimestamp,
  type DesignerField,
  type DesignerOption,
  type FormAssetAdapter,
  type FormAssetReference,
  type FormRuntimeAdapterContext,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { formatFormMessage } from '../lib/messages'
import { Badge } from '../ui/badge'

/** 只读/详情字段展示属性。 */
export interface DetailFieldViewProps {
  /** 字段定义。 */
  field: DesignerField
  /** 当前字段值。 */
  value: unknown
  /** 可选已解析文件元数据列表。 */
  resolvedAssets?: readonly FormAssetReference[]
  /** 可选文件下载回调（经 `adapters.asset.download`）。 */
  onDownloadAsset?: (assetId: string) => void
  /** 可选宿主资产端口；未显式传入 `resolvedAssets` / `onDownloadAsset` 时自动用于详情附件解析与下载。 */
  assetAdapter?: FormAssetAdapter
  /** 宿主运行上下文。 */
  adapterContext?: FormRuntimeAdapterContext
  /** 运行警告回调。 */
  onWarning?: (message: string) => void
}

/**
 * `DETAIL` / `READ_ONLY` 阅读视图字段展示组件（遵循 UI-44）。
 *
 * 空值显示 `-`，数字按配置格式化并采用等宽数字，时间点按宿主传入 IANA 时区格式化，长文本自然换行。
 */
export function DetailFieldView({
  field,
  value,
  resolvedAssets,
  onDownloadAsset,
  assetAdapter,
  adapterContext = {},
  onWarning,
}: DetailFieldViewProps) {
  const { messages, timeZone } = useFormReactContext()
  const [fetchedAssets, setFetchedAssets] = useState<FormAssetReference[]>([])

  const isFileField = field.componentType === 'file'
  const fileAssetIds =
    isFileField && !isEmpty(value)
      ? Array.isArray(value)
        ? value.map(String).filter(Boolean)
        : [String(value)]
      : []
  const fileAssetKey = fileAssetIds.join('|')

  useEffect(() => {
    if (!isFileField || resolvedAssets !== undefined || !assetAdapter || !fileAssetKey) return
    let cancelled = false
    void assetAdapter
      .resolve({
        assetIds: fileAssetKey.split('|'),
        fieldId: field.id,
        fieldCode: field.key,
        context: adapterContext,
      })
      .then((list) => {
        if (!cancelled) setFetchedAssets(list)
      })
      .catch((error) => {
        if (!cancelled) {
          onWarning?.(error instanceof Error ? error.message : messages.assetResolveFailed)
        }
      })
    return () => {
      cancelled = true
    }
  }, [
    isFileField,
    resolvedAssets,
    assetAdapter,
    fileAssetKey,
    field.id,
    field.key,
    adapterContext,
    onWarning,
    messages.assetResolveFailed,
  ])

  if (isEmpty(value)) {
    return <span className="dxf:text-body dxf:text-muted-foreground">{messages.emptyValue}</span>
  }

  if (isFileField) {
    const assets = resolvedAssets ?? fetchedAssets
    const handleDownload =
      onDownloadAsset ??
      (assetAdapter?.download
        ? (assetId: string) => {
            void assetAdapter
              .download?.({
                assetId,
                fieldId: field.id,
                fieldCode: field.key,
                context: adapterContext,
              })
              .catch((error: unknown) => {
                onWarning?.(error instanceof Error ? error.message : messages.assetDownloadFailed)
              })
          }
        : undefined)
    return (
      <div className="dxf:flex dxf:flex-wrap dxf:gap-1.5">
        {fileAssetIds.map((id) => {
          const asset = assets.find((item) => item.assetId === id)
          const label = asset?.name || id
          return (
            <Badge key={id} variant="outline" className="dxf:gap-1">
              <FormIcon icon="ri:attachment-2" className="dxf:size-3" />
              <span>{label}</span>
              {handleDownload ? (
                <button
                  type="button"
                  onClick={() => handleDownload(id)}
                  aria-label={formatFormMessage(messages.downloadLabel, { name: label })}
                  className="dxf:inline-flex dxf:text-primary dxf:hover:opacity-80"
                >
                  <FormIcon icon="ri:file-download-line" className="dxf:size-3" />
                </button>
              ) : null}
            </Badge>
          )
        })}
      </div>
    )
  }

  if (
    field.componentType === 'signature' &&
    typeof value === 'string' &&
    value.startsWith('data:image/')
  ) {
    return (
      <img
        src={value}
        alt={field.label}
        className="dxf:max-h-24 dxf:rounded-control dxf:border dxf:border-border dxf:bg-background dxf:object-contain"
      />
    )
  }

  if (field.componentType === 'switch') {
    return (
      <Badge variant={value ? 'success' : 'secondary'}>{value ? messages.yes : messages.no}</Badge>
    )
  }

  if (field.componentType === 'rate' && typeof value === 'number') {
    return (
      <span className="dxf:text-body dxf:font-medium">
        {formatFormMessage(messages.rateScore, { score: value })}
      </span>
    )
  }

  if (field.componentType === 'number' && typeof value === 'number') {
    return (
      <span className="dxf:text-body dxf:font-medium">
        {formatDesignerNumber(value, field.configuration)}
      </span>
    )
  }

  if (field.componentType === 'time') {
    return (
      <span className="dxf:text-body">
        {normalizeFormTimeOfDay(value, timeZone) ?? String(value)}
      </span>
    )
  }

  if (field.componentType === 'date') {
    const dateType = String(field.configuration.dateType ?? 'date')
    const format =
      typeof field.configuration.format === 'string' && field.configuration.format
        ? field.configuration.format
        : dateType === 'datetime'
          ? 'YYYY-MM-DD HH:mm:ss'
          : dateType === 'month'
            ? 'YYYY-MM'
            : dateType === 'year'
              ? 'YYYY'
              : 'YYYY-MM-DD'
    if (dateType === 'datetime' || field.semanticType === 'DATE_TIME') {
      const ts = normalizeFormTimestamp(value)
      return (
        <span className="dxf:text-body">
          {ts !== undefined ? formatFormTimestamp(ts, { timeZone, format }) : String(value)}
        </span>
      )
    }
    const cal = normalizeFormCalendarDate(value, timeZone)
    return (
      <span className="dxf:text-body">
        {cal ? formatFormCalendarDate(cal, format) : String(value)}
      </span>
    )
  }

  if (field.componentType === 'date-range' && Array.isArray(value)) {
    const separator = String(field.configuration.separator ?? messages.rangeSeparator)
    const isDateTime = field.configuration.rangeType === 'DATETIME'
    const formatted = value.map((item) => {
      if (isDateTime) {
        const ts = normalizeFormTimestamp(item)
        return ts !== undefined
          ? formatFormTimestamp(ts, { timeZone, format: 'YYYY-MM-DD HH:mm:ss' })
          : String(item)
      }
      return normalizeFormCalendarDate(item, timeZone) ?? String(item)
    })
    return <span className="dxf:text-body">{formatted.join(` ${separator} `)}</span>
  }

  if (field.componentType === 'date-multiple' && Array.isArray(value)) {
    return (
      <div className="dxf:flex dxf:flex-wrap dxf:gap-1">
        {value.map((item, idx) => (
          <Badge key={`${String(item)}-${idx}`} variant="secondary">
            {normalizeFormCalendarDate(item, timeZone) ?? String(item)}
          </Badge>
        ))}
      </div>
    )
  }

  if (['select', 'multi-select', 'radio', 'checkbox'].includes(field.componentType)) {
    const options = normalizeOptions(field.configuration.options)
    const values = Array.isArray(value) ? value : [value]
    const labels = values.map((item) => findOptionLabel(options, item) ?? formatStructured(item))
    if (labels.length > 1) {
      return (
        <div className="dxf:flex dxf:flex-wrap dxf:gap-1">
          {labels.map((label, idx) => (
            <Badge key={`${label}-${idx}`} variant="secondary">
              {label}
            </Badge>
          ))}
        </div>
      )
    }
    return <span className="dxf:text-body">{labels[0] || messages.emptyValue}</span>
  }

  if (Array.isArray(value)) {
    const items = value.map(formatStructured).filter(Boolean)
    if (!items.length) {
      return <span className="dxf:text-body dxf:text-muted-foreground">{messages.emptyValue}</span>
    }
    return (
      <div className="dxf:flex dxf:flex-wrap dxf:gap-1">
        {items.map((item, idx) => (
          <Badge key={`${item}-${idx}`} variant="secondary">
            {item}
          </Badge>
        ))}
      </div>
    )
  }

  if (typeof value === 'object' && value !== null) {
    return (
      <span className="dxf:break-words dxf:whitespace-pre-wrap dxf:text-body">
        {formatStructured(value) || messages.emptyValue}
      </span>
    )
  }

  return (
    <span className="dxf:break-words dxf:whitespace-pre-wrap dxf:text-body">{String(value)}</span>
  )
}

function isEmpty(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return true
  if (Array.isArray(value)) return value.length === 0
  return false
}

function normalizeOptions(raw: unknown): DesignerOption[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is DesignerOption =>
      typeof item === 'object' && item !== null && 'label' in item && 'value' in item,
  )
}

function findOptionLabel(options: readonly DesignerOption[], value: unknown): string | undefined {
  for (const option of options) {
    if (option.value === value || String(option.value) === String(value)) return option.label
    if (option.children?.length) {
      const nested = findOptionLabel(option.children, value)
      if (nested) return nested
    }
  }
  return undefined
}

function formatStructured(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value !== 'object') return String(value)
  const record = value as Record<string, unknown>
  for (const key of [
    'label',
    'name',
    'title',
    'address',
    'displayName',
    'opinion',
    'value',
    'id',
  ]) {
    const candidate = record[key]
    if (typeof candidate === 'string' && candidate.trim()) return candidate
    if (typeof candidate === 'number' || typeof candidate === 'boolean') return String(candidate)
  }
  try {
    return JSON.stringify(value)
  } catch {
    return ''
  }
}
