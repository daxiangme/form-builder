import { useEffect, useRef, useState } from 'react'
import type {
  DesignerField,
  FormAssetAdapter,
  FormAssetReference,
  FormRuntimeAdapterContext,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'
import { formatFormMessage } from '../lib/messages'
import { Button } from '../ui/button'
import { FormUnavailableState } from '../primitives/StateViews'

interface PendingUploadItem {
  id: string
  file: File
  status: 'uploading' | 'error' | 'rejected'
  error?: string
  controller?: AbortController
}

/** 文件上传控件属性。 */
export interface FileUploadControlProps {
  /** 字段定义。 */
  field: DesignerField
  /** 当前受控值（assetId 字符串数组或单个 assetId）。 */
  value: unknown
  /** 值变更回调。 */
  onChange: (value: string[]) => void
  /** 是否禁用。 */
  disabled?: boolean
  /** 是否设计态（设计态仅展示静态外观，不发请求）。 */
  designMode?: boolean
  /** 宿主资产端口。 */
  assetAdapter?: FormAssetAdapter
  /** 宿主运行上下文。 */
  adapterContext?: FormRuntimeAdapterContext
  /** 运行警告回调。 */
  onWarning?: (message: string) => void
}

const MAX_CONCURRENT_UPLOADS = 3

/**
 * 文件上传控件（遵循 UI-46 与 R-09/R-12）。
 *
 * 仅经 `adapters.asset` 上传、解析与下载；缺失 Adapter 时失败关闭并保留现有值；
 * 客户端前置校验文件类型、大小与数量，不通过时不发请求；支持取消、重试与最大 3 并发。
 */
export function FileUploadControl({
  field,
  value,
  onChange,
  disabled = false,
  designMode = false,
  assetAdapter,
  adapterContext = {},
  onWarning,
}: FileUploadControlProps) {
  const { messages } = useFormReactContext()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const assetIds = Array.isArray(value)
    ? value.map(String).filter(Boolean)
    : typeof value === 'string' && value
      ? [value]
      : []
  const maxCount =
    typeof field.configuration.maxCount === 'number' && field.configuration.maxCount > 0
      ? field.configuration.maxCount
      : 5
  const maxSizeMb =
    typeof field.configuration.maxSizeMb === 'number' && field.configuration.maxSizeMb > 0
      ? field.configuration.maxSizeMb
      : 20
  const accept =
    typeof field.configuration.accept === 'string' ? field.configuration.accept.trim() : ''
  const isDragMode = field.configuration.displayMode === 'DRAG'

  const [resolved, setResolved] = useState<FormAssetReference[]>([])
  const [pending, setPending] = useState<PendingUploadItem[]>([])
  const [dragging, setDragging] = useState(false)
  const activeUploadsRef = useRef(0)

  const assetKey = assetIds.join('|')
  useEffect(() => {
    if (designMode || !assetAdapter || assetIds.length === 0) return
    let cancelled = false
    void assetAdapter
      .resolve({
        assetIds: assetKey.split('|'),
        fieldId: field.id,
        fieldCode: field.key,
        context: adapterContext,
      })
      .then((list) => {
        if (!cancelled) setResolved(list)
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
    designMode,
    assetAdapter,
    assetKey,
    field.id,
    field.key,
    adapterContext,
    onWarning,
    assetIds.length,
    messages.assetResolveFailed,
  ])

  // 卸载或 Activity 隐藏时中止所有在途上传
  useEffect(() => {
    return () => {
      setPending((items) => {
        items.forEach((item) => item.controller?.abort())
        return items
      })
    }
  }, [])

  if (!designMode && !assetAdapter) {
    return (
      <FormUnavailableState
        capability={messages.fileUploadCapability}
        reason={messages.assetMissingReason}
        preservedSummary={
          assetIds.length > 0
            ? formatFormMessage(messages.savedAssetsSummary, { count: assetIds.length })
            : undefined
        }
      />
    )
  }

  const uploadSingleFile = async (itemId: string, file: File) => {
    if (!assetAdapter) return
    if (activeUploadsRef.current >= MAX_CONCURRENT_UPLOADS) {
      setPending((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? { ...item, status: 'error', error: messages.uploadConcurrencyLimit }
            : item,
        ),
      )
      return
    }
    const controller = new AbortController()
    activeUploadsRef.current += 1
    setPending((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, status: 'uploading', error: undefined, controller } : item,
      ),
    )
    try {
      const ref = await assetAdapter.upload({
        file,
        fieldId: field.id,
        fieldCode: field.key,
        context: adapterContext,
      })
      if (controller.signal.aborted) return
      setResolved((prev) => [...prev.filter((item) => item.assetId !== ref.assetId), ref])
      onChange([...assetIds, ref.assetId])
      setPending((prev) => prev.filter((item) => item.id !== itemId))
    } catch (error) {
      if (controller.signal.aborted) return
      const msg = error instanceof Error ? error.message : messages.uploadFailed
      setPending((prev) =>
        prev.map((item) => (item.id === itemId ? { ...item, status: 'error', error: msg } : item)),
      )
      onWarning?.(msg)
    } finally {
      activeUploadsRef.current = Math.max(0, activeUploadsRef.current - 1)
    }
  }

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || disabled || designMode) return
    const files = [...fileList]
    let acceptedSlots = Math.max(0, maxCount - assetIds.length)
    for (const file of files) {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      if (acceptedSlots <= 0) {
        setPending((prev) => [
          ...prev,
          {
            id,
            file,
            status: 'rejected',
            error: formatFormMessage(messages.uploadMaxCountError, { maxCount }),
          },
        ])
        continue
      }
      if (file.size > maxSizeMb * 1024 * 1024) {
        setPending((prev) => [
          ...prev,
          {
            id,
            file,
            status: 'rejected',
            error: formatFormMessage(messages.uploadMaxSizeError, { maxSizeMb }),
          },
        ])
        continue
      }
      if (accept && !matchesAccept(file, accept)) {
        setPending((prev) => [
          ...prev,
          {
            id,
            file,
            status: 'rejected',
            error: formatFormMessage(messages.uploadAcceptError, { accept }),
          },
        ])
        continue
      }
      acceptedSlots -= 1
      setPending((prev) => [...prev, { id, file, status: 'uploading' }])
      void uploadSingleFile(id, file)
    }
    if (inputRef.current) inputRef.current.value = ''
  }

  const removeAsset = (targetId: string) => {
    onChange(assetIds.filter((id) => id !== targetId))
  }

  const handleDownload = async (assetId: string) => {
    if (!assetAdapter?.download) return
    try {
      await assetAdapter.download({
        assetId,
        fieldId: field.id,
        fieldCode: field.key,
        context: adapterContext,
      })
    } catch (error) {
      onWarning?.(error instanceof Error ? error.message : messages.assetDownloadFailed)
    }
  }

  return (
    <div data-slot="file-upload" className="dxf:flex dxf:flex-col dxf:gap-2">
      <input
        ref={inputRef}
        type="file"
        multiple={maxCount > 1}
        accept={accept || undefined}
        disabled={disabled || designMode}
        onChange={(event) => handleFiles(event.target.files)}
        className="dxf:sr-only"
      />
      {isDragMode ? (
        <button
          type="button"
          disabled={disabled || designMode}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault()
            if (!disabled && !designMode) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            handleFiles(event.dataTransfer.files)
          }}
          className={cn(
            'dxf:flex dxf:flex-col dxf:items-center dxf:justify-center dxf:gap-1.5 dxf:rounded-control dxf:border dxf:border-dashed dxf:border-border dxf:bg-inset dxf:px-4 dxf:py-5 dxf:text-center dxf:transition-colors dxf:hover:bg-inset-hover',
            dragging && 'dxf:border-primary dxf:bg-selected',
          )}
        >
          <FormIcon
            icon="ri:upload-cloud-2-line"
            className="dxf:size-6 dxf:text-muted-foreground"
          />
          <span className="dxf:text-body dxf:text-foreground">{messages.uploadDragPrompt}</span>
          <span className="dxf:text-caption dxf:text-muted-foreground">
            {formatFormMessage(messages.uploadDragHint, { maxCount, maxSizeMb })}
            {accept ? ` (${accept})` : ''}
          </span>
        </button>
      ) : (
        <div className="dxf:flex dxf:items-center dxf:gap-2">
          <Button
            variant="outline"
            disabled={disabled || designMode || assetIds.length >= maxCount}
            onClick={() => inputRef.current?.click()}
          >
            <FormIcon icon="ri:file-upload-line" slot="inline-start" />
            {messages.chooseFiles}
          </Button>
          <span className="dxf:text-caption dxf:text-muted-foreground">
            {formatFormMessage(messages.uploadQuotaHint, {
              current: assetIds.length,
              maxCount,
              maxSizeMb,
            })}
          </span>
        </div>
      )}

      {assetIds.length > 0 || pending.length > 0 ? (
        <ul className="dxf:m-0 dxf:flex dxf:list-none dxf:flex-col dxf:gap-1 dxf:p-0">
          {assetIds.map((assetId, idx) => {
            const meta = resolved.find((item) => item.assetId === assetId)
            const name =
              meta?.name ?? formatFormMessage(messages.defaultFileName, { index: idx + 1 })
            return (
              <li
                key={assetId}
                className="dxf:flex dxf:items-center dxf:justify-between dxf:gap-2 dxf:rounded-control dxf:bg-inset dxf:px-2.5 dxf:py-1.5 dxf:text-caption"
              >
                <div className="dxf:flex dxf:min-w-0 dxf:items-center dxf:gap-1.5">
                  <FormIcon icon="ri:attachment-2" className="dxf:text-muted-foreground" />
                  <span className="dxf:truncate dxf:text-foreground" title={name}>
                    {name}
                  </span>
                </div>
                <div className="dxf:flex dxf:shrink-0 dxf:items-center dxf:gap-1">
                  {assetAdapter?.download ? (
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={formatFormMessage(messages.downloadLabel, { name })}
                      onClick={() => void handleDownload(assetId)}
                    >
                      <FormIcon icon="ri:file-download-line" />
                    </Button>
                  ) : null}
                  {!disabled && !designMode ? (
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={formatFormMessage(messages.deleteLabel, { name })}
                      onClick={() => removeAsset(assetId)}
                    >
                      <FormIcon icon="ri:close-line" />
                    </Button>
                  ) : null}
                </div>
              </li>
            )
          })}
          {pending.map((item) => (
            <li
              key={item.id}
              className="dxf:flex dxf:items-center dxf:justify-between dxf:gap-2 dxf:rounded-control dxf:border dxf:border-border dxf:bg-background dxf:px-2.5 dxf:py-1.5 dxf:text-caption"
            >
              <div className="dxf:flex dxf:min-w-0 dxf:flex-col">
                <span className="dxf:truncate dxf:text-foreground">{item.file.name}</span>
                {item.status === 'uploading' ? (
                  <span className="dxf:text-muted-foreground">{messages.uploading}</span>
                ) : (
                  <span className="dxf:text-danger">{item.error}</span>
                )}
              </div>
              <div className="dxf:flex dxf:shrink-0 dxf:items-center dxf:gap-1">
                {item.status === 'error' ? (
                  <Button
                    variant="link"
                    size="xs"
                    onClick={() => void uploadSingleFile(item.id, item.file)}
                  >
                    {messages.retry}
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={messages.cancel}
                  onClick={() => {
                    item.controller?.abort()
                    setPending((prev) => prev.filter((entry) => entry.id !== item.id))
                  }}
                >
                  <FormIcon icon="ri:close-line" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

function matchesAccept(file: File, accept: string): boolean {
  const rules = accept
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean)
  if (!rules.length) return true
  const fileName = file.name.toLowerCase()
  const mimeType = file.type.toLowerCase()
  return rules.some((rule) => {
    if (rule.startsWith('.')) return fileName.endsWith(rule)
    if (rule.endsWith('/*')) return mimeType.startsWith(rule.slice(0, -1))
    return mimeType === rule
  })
}
