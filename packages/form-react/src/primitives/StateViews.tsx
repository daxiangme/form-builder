import type { ReactNode } from 'react'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'
import { Button } from '../ui/button'

/** 空态组件属性。 */
export interface FormEmptyStateProps {
  /** 展示图标，默认 `ri:inbox-line`。 */
  icon?: string
  /** 空态原因文本。 */
  text?: string
  /** 是否属于筛选无结果场景，自动切换图标并提供清空筛选操作。 */
  filtered?: boolean
  /** 筛选无结果时的清空回调。 */
  onClearFilters?: () => void
  /** 可选主操作区域。 */
  action?: ReactNode
  /** 附加布局类名。 */
  className?: string
}

/** 统一空态展示组件，遵循 UI 规范第 4 节。 */
export function FormEmptyState({
  icon,
  text,
  filtered = false,
  onClearFilters,
  action,
  className,
}: FormEmptyStateProps) {
  const { messages } = useFormReactContext()
  const displayIcon = icon ?? (filtered ? 'ri:filter-off-line' : 'ri:inbox-line')
  const displayText = text ?? (filtered ? messages.emptyFiltered : messages.emptyData)

  return (
    <div
      data-slot="empty-state"
      className={cn(
        'dxf:flex dxf:min-h-36 dxf:flex-col dxf:items-center dxf:justify-center dxf:gap-2 dxf:p-6 dxf:text-center dxf:text-muted-foreground',
        className,
      )}
    >
      <FormIcon icon={displayIcon} className="dxf:size-8 dxf:opacity-60" />
      <p className="dxf:m-0 dxf:text-body">{displayText}</p>
      {filtered && onClearFilters ? (
        <Button variant="outline" size="sm" onClick={onClearFilters}>
          {messages.clearFilters}
        </Button>
      ) : null}
      {action}
    </div>
  )
}

/** 加载失败态组件属性。 */
export interface FormErrorStateProps {
  /** 可读失败原因。 */
  message?: string
  /** 稳定错误码。 */
  code?: string
  /** 追踪编号，以等宽字体且支持全选方式呈现。 */
  traceId?: string
  /** 重试回调。 */
  onRetry?: () => void
  /** 是否正在重试。 */
  retrying?: boolean
  /** 附加布局类名。 */
  className?: string
}

/** 统一加载失败状态组件（`role="alert"`），遵循 UI 规范第 4 节。 */
export function FormErrorState({
  message,
  code,
  traceId,
  onRetry,
  retrying = false,
  className,
}: FormErrorStateProps) {
  const { messages } = useFormReactContext()
  const metaText = [code, traceId].filter(Boolean).join(' · ')

  return (
    <div
      role="alert"
      data-slot="error-state"
      className={cn(
        'dxf:flex dxf:min-h-36 dxf:flex-col dxf:items-center dxf:justify-center dxf:gap-2 dxf:p-6 dxf:text-center',
        className,
      )}
    >
      <FormIcon icon="ri:error-warning-line" className="dxf:size-8 dxf:text-danger" />
      <p className="dxf:m-0 dxf:text-body dxf:text-foreground">{message || messages.loadFailed}</p>
      {metaText ? (
        <code className="dxf:select-all dxf:font-mono dxf:text-caption dxf:text-muted-foreground">
          {metaText}
        </code>
      ) : null}
      {onRetry ? (
        <Button variant="outline" size="sm" loading={retrying} onClick={onRetry}>
          <FormIcon icon="ri:refresh-line" slot="inline-start" />
          {messages.retry}
        </Button>
      ) : null}
    </div>
  )
}

/** 能力不可用（缺 Adapter 失败关闭）组件属性。 */
export interface FormUnavailableStateProps {
  /** 控件或能力名称。 */
  capability: string
  /** 不可用原因说明。 */
  reason?: string
  /** 可选保留的已有只读值展示，确保缺 Adapter 时不静默丢数据。 */
  preservedSummary?: string
  /** 附加布局类名。 */
  className?: string
}

/** 缺 Adapter 时的失败关闭内联占位组件，遵循 R-12 与 UI-04。 */
export function FormUnavailableState({
  capability,
  reason,
  preservedSummary,
  className,
}: FormUnavailableStateProps) {
  const { messages } = useFormReactContext()
  return (
    <div
      data-slot="unavailable-state"
      className={cn(
        'dxf:flex dxf:flex-col dxf:gap-1 dxf:rounded-control dxf:border dxf:border-dashed dxf:border-border dxf:bg-inset dxf:px-3 dxf:py-2 dxf:text-caption dxf:text-muted-foreground',
        className,
      )}
    >
      <div className="dxf:flex dxf:items-center dxf:gap-1.5 dxf:font-medium dxf:text-foreground">
        <FormIcon icon="ri:plug-line" className="dxf:size-4 dxf:text-warning" />
        <span>
          {capability}
          {messages.unavailableSuffix}
        </span>
      </div>
      <span>{reason || messages.adapterMissingReason}</span>
      {preservedSummary ? (
        <span className="dxf:truncate dxf:font-mono dxf:text-caption dxf:text-foreground">
          {preservedSummary}
        </span>
      ) : null}
    </div>
  )
}
