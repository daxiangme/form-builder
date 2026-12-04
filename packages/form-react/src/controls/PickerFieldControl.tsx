import { useMemo, useState } from 'react'
import {
  FORM_PICKER_DEFINITION_COLUMNS,
  createDirectoryPickerProvider,
  resolveFormPickerProvider,
  runFormPickerDefinitionQuery,
  type DesignerField,
  type DesignerRuntimeAdapters,
  type FormPickerDefinitionItem,
  type FormPickerProviderMap,
  type FormPickerRecordProvider,
  type FormPickerRow,
  type FormRuntimeAdapterContext,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { formatFormMessage } from '../lib/messages'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { FormPickerDialog } from '../primitives/PickerDialog'
import { FormUnavailableState } from '../primitives/StateViews'

/** 选择类/目录类/引用类字段控件属性。 */
export interface PickerFieldControlProps {
  /** 字段定义。 */
  field: DesignerField
  /** 当前受控值。 */
  value: unknown
  /** 值变更回调。 */
  onChange: (value: unknown, assignedSource?: Record<string, unknown>) => void
  /** 失焦回调。 */
  onBlur?: () => void
  /** 是否禁用。 */
  disabled?: boolean
  /** 是否设计态。 */
  designMode?: boolean
  /** 宿主选择器 Provider 注册表。 */
  pickerProviders?: FormPickerProviderMap
  /** 宿主运行 Adapter 集合（兼容 `adapters.directory`）。 */
  adapters?: DesignerRuntimeAdapters
  /** 宿主上下文。 */
  adapterContext?: FormRuntimeAdapterContext
  /** 运行警告回调。 */
  onWarning?: (message: string) => void
}

const DIRECTORY_TYPES = new Set(['user', 'role', 'organization', 'post'])
const REFERENCE_TYPES = new Set(['process-reference', 'form-reference'])

/**
 * 数据选择、目录选择与两段引用查找控件（遵循 R-12 与 UI-spec §5.4）。
 *
 * 未注册对应 Provider（且无兼容 `adapters.directory`）时失败关闭，明确展示不可用与原因且保留已有值。
 */
export function PickerFieldControl({
  field,
  value,
  onChange,
  onBlur,
  disabled = false,
  designMode = false,
  pickerProviders = {},
  adapters,
  adapterContext = {},
  onWarning,
}: PickerFieldControlProps) {
  const { messages } = useFormReactContext()
  const [recordDialogOpen, setRecordDialogOpen] = useState(false)
  const [definitionDialogOpen, setDefinitionDialogOpen] = useState(false)
  const [resolvedRefProvider, setResolvedRefProvider] = useState<FormPickerRecordProvider | null>(
    null,
  )
  const [loadingDefinition, setLoadingDefinition] = useState(false)

  const multiple =
    field.configuration.selectionMode === 'MULTIPLE' || REFERENCE_TYPES.has(field.componentType)
  const maxSelections =
    typeof field.configuration.maxSelections === 'number' ? field.configuration.maxSelections : 0
  const buttonText =
    typeof field.configuration.buttonText === 'string' && field.configuration.buttonText
      ? field.configuration.buttonText
      : formatFormMessage(messages.chooseLabel, { label: field.label })

  const directoryAdapter = adapters?.directory
  const resolvedProvider = useMemo(() => {
    const providerCode =
      typeof field.configuration.providerCode === 'string' && field.configuration.providerCode
        ? field.configuration.providerCode
        : typeof field.configuration.dialogCode === 'string' && field.configuration.dialogCode
          ? field.configuration.dialogCode
          : field.componentType
    const direct = resolveFormPickerProvider(pickerProviders, providerCode)
    if (direct) return direct
    if (DIRECTORY_TYPES.has(field.componentType) && directoryAdapter) {
      return createDirectoryPickerProvider(directoryAdapter, field.componentType, field.label)
    }
    return undefined
  }, [field, pickerProviders, directoryAdapter])

  const definitionStageProvider = useMemo<FormPickerRecordProvider | null>(() => {
    if (!resolvedProvider || resolvedProvider.shape !== 'REFERENCE') return null
    return {
      shape: 'LIST',
      title: resolvedProvider.definitions.title || messages.chooseDefinitionTitle,
      searchPlaceholder: resolvedProvider.definitions.searchPlaceholder,
      columns: resolvedProvider.definitions.columns ?? FORM_PICKER_DEFINITION_COLUMNS,
      rowKey: 'code',
      labelKey: 'name',
      search: async (query) => {
        const res = await runFormPickerDefinitionQuery(resolvedProvider.definitions, {
          keyword: query.keyword,
          context: adapterContext,
        })
        return { items: res.items, reason: res.reason }
      },
    }
  }, [resolvedProvider, adapterContext, messages.chooseDefinitionTitle])

  const selectedItems = useMemo(() => extractDisplayItems(value), [value])

  if (!designMode && !resolvedProvider) {
    return (
      <FormUnavailableState
        capability={field.label || field.componentType}
        reason={messages.pickerMissingReason}
        preservedSummary={
          selectedItems.length > 0 ? selectedItems.map((item) => item.label).join(', ') : undefined
        }
      />
    )
  }

  const handleOpen = async () => {
    if (disabled || designMode || !resolvedProvider) return
    if (resolvedProvider.shape === 'REFERENCE') {
      const boundCode =
        typeof field.configuration.definitionCode === 'string'
          ? field.configuration.definitionCode
          : ''
      if (boundCode) {
        setLoadingDefinition(true)
        try {
          const defResult = await runFormPickerDefinitionQuery(resolvedProvider.definitions, {
            keyword: '',
            boundCode,
            context: adapterContext,
          })
          const target = defResult.items.find((item) => item.code === boundCode) ?? {
            code: boundCode,
            name: boundCode,
          }
          const recProvider = await resolvedProvider.resolveRecords(target)
          setResolvedRefProvider(recProvider)
          setRecordDialogOpen(true)
        } catch (error) {
          onWarning?.(error instanceof Error ? error.message : messages.definitionLoadFailed)
        } finally {
          setLoadingDefinition(false)
        }
        return
      }
      setDefinitionDialogOpen(true)
      return
    }
    setRecordDialogOpen(true)
  }

  const activeRecordProvider: FormPickerRecordProvider | null =
    resolvedProvider?.shape === 'REFERENCE' ? resolvedRefProvider : (resolvedProvider ?? null)

  const handleConfirmRows = (rows: FormPickerRow[]) => {
    if (multiple) {
      const normalized = rows.map((row) => ({ id: row.id, label: row.label, ...row.values }))
      onChange(normalized, rows[0]?.values)
    } else {
      const first = rows[0]
      if (!first) return
      onChange({ id: first.id, label: first.label, ...first.values }, first.values)
    }
    onBlur?.()
  }

  const removeItem = (targetId: string) => {
    if (disabled || designMode) return
    if (multiple) {
      const next = selectedItems.filter((item) => item.id !== targetId)
      onChange(next.map((item) => item.raw))
    } else {
      onChange(null)
    }
    onBlur?.()
  }

  return (
    <div data-slot="picker-field" className="dxf:flex dxf:flex-col dxf:gap-2">
      <div className="dxf:flex dxf:items-center dxf:gap-2">
        <Button
          variant="outline"
          disabled={disabled || designMode}
          loading={loadingDefinition}
          onClick={() => void handleOpen()}
        >
          <FormIcon icon="ri:search-line" slot="inline-start" />
          {buttonText}
        </Button>
        {selectedItems.length > 0 && !disabled && !designMode ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onChange(multiple ? [] : null)
              onBlur?.()
            }}
          >
            {messages.clear}
          </Button>
        ) : null}
      </div>

      {selectedItems.length > 0 ? (
        <div className="dxf:flex dxf:flex-wrap dxf:gap-1.5">
          {selectedItems.map((item) => (
            <Badge key={item.id} variant="secondary" className="dxf:gap-1">
              <span>{item.label}</span>
              {!disabled && !designMode ? (
                <button
                  type="button"
                  aria-label={formatFormMessage(messages.removeLabel, { name: item.label })}
                  onClick={() => removeItem(item.id)}
                  className="dxf:inline-flex dxf:text-muted-foreground dxf:hover:text-foreground"
                >
                  <FormIcon icon="ri:close-line" className="dxf:size-3" />
                </button>
              ) : null}
            </Badge>
          ))}
        </div>
      ) : null}

      {definitionStageProvider && resolvedProvider?.shape === 'REFERENCE' ? (
        <FormPickerDialog
          open={definitionDialogOpen}
          onOpenChange={setDefinitionDialogOpen}
          title={definitionStageProvider.title || messages.chooseDefinitionTitle}
          provider={definitionStageProvider}
          multiple={false}
          fieldId={field.id}
          fieldCode={field.key}
          componentType={field.componentType}
          adapterContext={adapterContext}
          onConfirm={(pickedDefs) => {
            const first = pickedDefs[0]
            if (!first) return
            const item: FormPickerDefinitionItem = {
              code: first.id,
              name: first.label,
              description:
                typeof first.values.description === 'string' ? first.values.description : undefined,
            }
            setLoadingDefinition(true)
            void Promise.resolve(resolvedProvider.resolveRecords(item))
              .then((recProvider) => {
                setResolvedRefProvider(recProvider)
                setRecordDialogOpen(true)
              })
              .catch((error) => {
                onWarning?.(
                  error instanceof Error ? error.message : messages.referenceRecordsLoadFailed,
                )
              })
              .finally(() => setLoadingDefinition(false))
          }}
        />
      ) : null}

      {activeRecordProvider ? (
        <FormPickerDialog
          open={recordDialogOpen}
          onOpenChange={setRecordDialogOpen}
          title={activeRecordProvider.title || buttonText}
          provider={activeRecordProvider}
          multiple={multiple}
          maxSelections={maxSelections}
          initialSelection={selectedItems.map((item) => ({
            id: item.id,
            label: item.label,
            values:
              typeof item.raw === 'object' && item.raw !== null
                ? (item.raw as Record<string, unknown>)
                : { label: item.label },
          }))}
          fieldId={field.id}
          fieldCode={field.key}
          componentType={field.componentType}
          parameters={field.configuration}
          adapterContext={adapterContext}
          onConfirm={handleConfirmRows}
        />
      ) : null}
    </div>
  )
}

function extractDisplayItems(value: unknown): { id: string; label: string; raw: unknown }[] {
  if (value === null || value === undefined || value === '') return []
  const list = Array.isArray(value) ? value : [value]
  return list
    .map((entry, idx) => {
      if (entry === null || entry === undefined || entry === '') return null
      if (typeof entry === 'object') {
        const record = entry as Record<string, unknown>
        const id = String(record.id ?? record.code ?? record.value ?? idx)
        const label = String(record.label ?? record.name ?? record.title ?? id)
        return { id, label, raw: entry }
      }
      const str = String(entry)
      return { id: str, label: str, raw: entry }
    })
    .filter((item): item is { id: string; label: string; raw: unknown } => item !== null)
}
