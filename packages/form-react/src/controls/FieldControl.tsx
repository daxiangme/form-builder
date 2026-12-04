import { useEffect, useMemo, useState } from 'react'
import {
  cropFormLocationValue,
  findDesignerComponent,
  formatDesignerNumber,
  FORM_LOCATION_DEFAULT_OUTPUT_FIELDS,
  resolveDesignerNumberPrecision,
  type DesignerField,
  type DesignerOption,
  type DesignerRuntimeAdapters,
  type DesignerRuntimeMode,
  type FormLocationField,
  type FormPickerProviderMap,
  type FormRuntimeAdapterContext,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'
import { formatFormMessage } from '../lib/messages'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Input, Textarea } from '../ui/input'
import { RadioGroup, RadioGroupItem } from '../ui/radio-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { Switch } from '../ui/switch'
import {
  FormDateMultiplePicker,
  FormDatePicker,
  FormDateRangePicker,
  FormTimePicker,
} from '../primitives/DatePickers'
import { FormUnavailableState } from '../primitives/StateViews'
import { FormStepTransition } from '../primitives/StepTransition'
import { FileUploadControl } from './FileUploadControl'
import { PickerFieldControl } from './PickerFieldControl'
import { SignatureControl } from './SignatureControl'

/** 通用字段运行控件属性。 */
export interface FieldControlProps {
  /** 字段定义。 */
  field: DesignerField
  /** 当前受控值。 */
  value: unknown
  /** 值变更回调，可选附带选择器行数据触发字段联动回填。 */
  onChange: (value: unknown, assignedSource?: Record<string, unknown>) => void
  /** 失焦校验回调。 */
  onBlur?: () => void
  /** 运行模式。 */
  mode: DesignerRuntimeMode
  /** 是否禁用。 */
  disabled?: boolean
  /** 是否校验失败。 */
  invalid?: boolean
  /** 控件 DOM id。 */
  id?: string
  /** 宿主 Adapter 集合。 */
  adapters?: DesignerRuntimeAdapters
  /** 宿主选择器 Provider 注册表。 */
  pickerProviders?: FormPickerProviderMap
  /** 宿主运行上下文。 */
  adapterContext?: FormRuntimeAdapterContext
  /** 运行警告回调。 */
  onWarning?: (message: string) => void
}

const PICKER_TYPES = new Set([
  'user',
  'role',
  'organization',
  'post',
  'data-dialog',
  'process-reference',
  'form-reference',
])

const EMPTY_SENTINEL = '__dxf_empty__'

const SELECT_PLACEHOLDER_TYPES = new Set([
  'select',
  'multi-select',
  'dynamic-select',
  'dynamic-cascade',
  'date',
  'time',
  'date-range',
  'date-multiple',
  'region',
  'dictionary-tree',
])

/**
 * 全量字段控件统一渲染分发器，覆盖 `DESIGNER_COMPONENTS` 全部字段类型。
 *
 * 严格遵循失败关闭：缺少对应 Adapter 或 `UNAVAILABLE` 控件均显示不可用占位与原因，不回退为普通输入框。
 */
export function FieldControl({
  field,
  value,
  onChange,
  onBlur,
  mode,
  disabled = false,
  invalid = false,
  id,
  adapters,
  pickerProviders,
  adapterContext = {},
  onWarning,
}: FieldControlProps) {
  const { messages } = useFormReactContext()
  const designMode = mode === 'DESIGN'
  const controlDisabled = disabled || mode === 'READ_ONLY' || mode === 'DETAIL'
  const registration = findDesignerComponent(field.componentType)
  const defaultPlaceholderTemplate = SELECT_PLACEHOLDER_TYPES.has(field.componentType)
    ? messages.selectPlaceholder
    : messages.inputPlaceholder
  const placeholder =
    typeof field.configuration.placeholder === 'string' && field.configuration.placeholder
      ? field.configuration.placeholder
      : formatFormMessage(defaultPlaceholderTemplate, { label: field.label })

  const [remoteOptions, setRemoteOptions] = useState<DesignerOption[]>([])
  const [busyAction, setBusyAction] = useState(false)
  const [stepDirection, setStepDirection] = useState<1 | -1>(1)

  const usesDynamicOptions =
    field.componentType === 'dynamic-select' || field.componentType === 'dynamic-cascade'

  useEffect(() => {
    if (designMode || !usesDynamicOptions || !adapters?.dynamicOption) return
    let cancelled = false
    void adapters.dynamicOption
      .query({
        fieldId: field.id,
        fieldCode: field.key,
        pageNo: 1,
        pageSize: 100,
        context: adapterContext,
      })
      .then((res) => {
        if (!cancelled) setRemoteOptions(res.items)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          onWarning?.(error instanceof Error ? error.message : messages.dynamicOptionLoadFailed)
        }
      })
    return () => {
      cancelled = true
    }
  }, [
    designMode,
    usesDynamicOptions,
    adapters?.dynamicOption,
    field.id,
    field.key,
    adapterContext,
    onWarning,
    messages.dynamicOptionLoadFailed,
  ])

  const options = useMemo<DesignerOption[]>(() => {
    if (remoteOptions.length > 0) return remoteOptions
    return normalizeOptions(field.configuration.options)
  }, [remoteOptions, field.configuration.options])

  if (field.componentType === 'hidden') return null

  if (registration?.availability === 'UNAVAILABLE') {
    return (
      <FormUnavailableState
        capability={registration.name}
        reason={registration.unavailableReason || messages.componentUnavailableReason}
        preservedSummary={formatPreserved(value)}
      />
    )
  }

  if (field.componentType === 'text') {
    const maxLength =
      typeof field.configuration.maxLength === 'number' && field.configuration.maxLength > 0
        ? field.configuration.maxLength
        : undefined
    return (
      <Input
        id={id}
        value={
          typeof value === 'string'
            ? value
            : value === null || value === undefined
              ? ''
              : String(value)
        }
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={controlDisabled}
        aria-invalid={invalid || undefined}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  }

  if (field.componentType === 'textarea' || field.componentType === 'rich-text') {
    const rows =
      typeof field.configuration.rows === 'number' && field.configuration.rows > 0
        ? field.configuration.rows
        : 3
    const maxLength =
      typeof field.configuration.maxLength === 'number' && field.configuration.maxLength > 0
        ? field.configuration.maxLength
        : undefined
    return (
      <Textarea
        id={id}
        rows={rows}
        maxLength={maxLength}
        value={
          typeof value === 'string'
            ? value
            : value === null || value === undefined
              ? ''
              : String(value)
        }
        placeholder={placeholder}
        disabled={controlDisabled}
        aria-invalid={invalid || undefined}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  }

  if (field.componentType === 'number') {
    const precision = resolveDesignerNumberPrecision(field.configuration)
    const numericValue =
      typeof value === 'number' && Number.isFinite(value)
        ? value
        : typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))
          ? Number(value)
          : null
    const summary =
      numericValue !== null &&
      (Boolean(field.configuration.currencyPrefix) ||
        field.configuration.thousandsSeparator === true ||
        field.configuration.uppercaseRmb === true)
        ? formatDesignerNumber(numericValue, field.configuration)
        : ''
    return (
      <div className="dxf:flex dxf:flex-col dxf:gap-1">
        <Input
          id={id}
          type="number"
          step={precision !== undefined && precision > 0 ? Math.pow(10, -precision) : 'any'}
          value={numericValue === null ? '' : String(numericValue)}
          placeholder={placeholder}
          disabled={controlDisabled}
          aria-invalid={invalid || undefined}
          onBlur={onBlur}
          onChange={(event) => {
            const raw = event.target.value
            if (raw === '') {
              onChange(null)
              return
            }
            const parsed = Number(raw)
            if (Number.isFinite(parsed)) onChange(parsed)
          }}
        />
        {summary ? (
          <span className="dxf:text-caption dxf:text-muted-foreground">{summary}</span>
        ) : null}
      </div>
    )
  }

  if (field.componentType === 'select' || usesDynamicOptions) {
    if (!designMode && usesDynamicOptions && !adapters?.dynamicOption && options.length === 0) {
      return (
        <FormUnavailableState
          capability={field.label || messages.dynamicOptionCapability}
          reason={messages.dynamicOptionMissingReason}
          preservedSummary={formatPreserved(value)}
        />
      )
    }
    const hasValue = value !== null && value !== undefined && value !== ''
    const strVal = hasValue ? String(value) : ''
    const clearable = field.configuration.clearable !== false
    return (
      <Select
        value={strVal}
        disabled={controlDisabled}
        onValueChange={(next) => {
          if (next === EMPTY_SENTINEL) {
            onChange(null)
          } else {
            const matched = options.find((opt) => String(opt.value) === next)
            onChange(matched ? matched.value : next)
          }
          onBlur?.()
        }}
      >
        <SelectTrigger id={id} aria-invalid={invalid || undefined}>
          <SelectValue
            placeholder={
              placeholder || formatFormMessage(messages.selectPlaceholder, { label: field.label })
            }
          />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {clearable && hasValue ? (
              <SelectItem value={EMPTY_SENTINEL}>{messages.clearSelectionOption}</SelectItem>
            ) : null}
            {options.map((opt) => (
              <SelectItem key={String(opt.value)} value={String(opt.value)} disabled={opt.disabled}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    )
  }

  if (field.componentType === 'multi-select' || field.componentType === 'checkbox') {
    const selectedSet = new Set(Array.isArray(value) ? value.map(String) : [])
    return (
      <div
        id={id}
        role="group"
        aria-label={field.label}
        className="dxf:flex dxf:flex-wrap dxf:gap-x-4 dxf:gap-y-2 dxf:py-1"
      >
        {options.map((opt) => {
          const optKey = String(opt.value)
          const checked = selectedSet.has(optKey)
          return (
            <label
              key={optKey}
              className="dxf:inline-flex dxf:cursor-pointer dxf:items-center dxf:gap-2 dxf:text-body"
            >
              <Checkbox
                checked={checked}
                disabled={controlDisabled || opt.disabled}
                onCheckedChange={(nextChecked) => {
                  const current = Array.isArray(value) ? [...value] : []
                  const next = nextChecked
                    ? [...current.filter((item) => String(item) !== optKey), opt.value]
                    : current.filter((item) => String(item) !== optKey)
                  onChange(next)
                  onBlur?.()
                }}
              />
              <span>{opt.label}</span>
            </label>
          )
        })}
        {options.length === 0 ? (
          <span className="dxf:text-caption dxf:text-muted-foreground">{messages.noOptions}</span>
        ) : null}
      </div>
    )
  }

  if (field.componentType === 'radio') {
    const strVal = value === null || value === undefined ? '' : String(value)
    return (
      <RadioGroup
        id={id}
        value={strVal}
        disabled={controlDisabled}
        onValueChange={(next) => {
          const matched = options.find((opt) => String(opt.value) === next)
          onChange(matched ? matched.value : next)
          onBlur?.()
        }}
        className="dxf:py-1"
      >
        {options.map((opt) => {
          const optKey = String(opt.value)
          const itemId = `${id ?? field.id}-${optKey}`
          return (
            <label
              key={optKey}
              htmlFor={itemId}
              className="dxf:inline-flex dxf:cursor-pointer dxf:items-center dxf:gap-2 dxf:text-body"
            >
              <RadioGroupItem id={itemId} value={optKey} disabled={opt.disabled} />
              <span>{opt.label}</span>
            </label>
          )
        })}
      </RadioGroup>
    )
  }

  if (field.componentType === 'switch') {
    return (
      <div className="dxf:flex dxf:h-8 dxf:items-center dxf:gap-2">
        <Switch
          id={id}
          checked={Boolean(value)}
          disabled={controlDisabled}
          onCheckedChange={(checked) => {
            onChange(checked)
            onBlur?.()
          }}
        />
        <span className="dxf:text-caption dxf:text-muted-foreground">
          {value ? messages.switchOn : messages.switchOff}
        </span>
      </div>
    )
  }

  if (field.componentType === 'rate') {
    const max =
      typeof field.configuration.max === 'number' && field.configuration.max > 0
        ? field.configuration.max
        : 5
    const current = typeof value === 'number' ? value : 0
    return (
      <div
        id={id}
        role="radiogroup"
        aria-label={field.label}
        className="dxf:flex dxf:h-8 dxf:items-center dxf:gap-1"
      >
        {Array.from({ length: max }).map((_, idx) => {
          const score = idx + 1
          const active = score <= current
          return (
            <button
              key={score}
              type="button"
              disabled={controlDisabled}
              aria-label={formatFormMessage(messages.rateScore, { score })}
              onClick={() => {
                onChange(score === current ? 0 : score)
                onBlur?.()
              }}
              className={cn(
                'dxf:inline-flex dxf:size-6 dxf:items-center dxf:justify-center dxf:rounded dxf:transition-colors',
                active ? 'dxf:text-warning' : 'dxf:text-muted-foreground dxf:hover:text-foreground',
              )}
            >
              <FormIcon icon={active ? 'ri:star-fill' : 'ri:star-line'} className="dxf:size-5" />
            </button>
          )
        })}
      </div>
    )
  }

  if (field.componentType === 'date') {
    const dateType = String(field.configuration.dateType ?? 'date')
    return (
      <FormDatePicker
        id={id}
        mode={dateType === 'datetime' ? 'datetime' : 'date'}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        format={
          typeof field.configuration.format === 'string' ? field.configuration.format : undefined
        }
        placeholder={placeholder}
        clearable={field.configuration.clearable !== false}
        disabled={controlDisabled}
        invalid={invalid}
      />
    )
  }

  if (field.componentType === 'time') {
    return (
      <FormTimePicker
        id={id}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        withSeconds={field.configuration.withSeconds !== false}
        clearable={field.configuration.clearable !== false}
        disabled={controlDisabled}
        invalid={invalid}
      />
    )
  }

  if (field.componentType === 'date-range') {
    return (
      <FormDateRangePicker
        id={id}
        rangeType={field.configuration.rangeType === 'DATETIME' ? 'DATETIME' : 'DATE'}
        value={value}
        onChange={async (nextRange) => {
          onChange(nextRange)
          if (adapters?.dateRange && nextRange.length >= 2) {
            try {
              await adapters.dateRange.calculate({
                fieldId: field.id,
                fieldCode: field.key,
                startValue: String(nextRange[0] ?? ''),
                endValue: String(nextRange[1] ?? ''),
                context: adapterContext,
              })
            } catch (error) {
              onWarning?.(error instanceof Error ? error.message : messages.dateRangeCalcFailed)
            }
          }
        }}
        onBlur={onBlur}
        separator={
          typeof field.configuration.separator === 'string'
            ? field.configuration.separator
            : messages.rangeSeparator
        }
        disabled={controlDisabled}
        invalid={invalid}
      />
    )
  }

  if (field.componentType === 'date-multiple') {
    return (
      <FormDateMultiplePicker
        id={id}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        maximumSelections={
          typeof field.configuration.maximumSelections === 'number'
            ? field.configuration.maximumSelections
            : 20
        }
        disabled={controlDisabled}
        invalid={invalid}
      />
    )
  }

  if (field.componentType === 'serial-number') {
    return (
      <div className="dxf:flex dxf:items-center dxf:gap-2">
        <Input
          id={id}
          value={typeof value === 'string' && value ? value : messages.serialNumberAutoGenerate}
          disabled
          className="dxf:font-mono"
        />
        {field.configuration.showCode === true ? (
          <Badge variant="outline">
            <FormIcon
              icon={
                field.configuration.codeType === 'QRCODE' ? 'ri:qr-code-line' : 'ri:barcode-line'
              }
              className="dxf:size-3.5"
            />
            <span>
              {field.configuration.codeType === 'QRCODE' ? messages.qrCode : messages.barcode}
            </span>
          </Badge>
        ) : null}
      </div>
    )
  }

  if (field.componentType === 'file') {
    return (
      <FileUploadControl
        field={field}
        value={value}
        onChange={onChange}
        disabled={controlDisabled}
        designMode={designMode}
        assetAdapter={adapters?.asset}
        adapterContext={adapterContext}
        onWarning={onWarning}
      />
    )
  }

  if (field.componentType === 'signature') {
    return (
      <SignatureControl
        field={field}
        value={value}
        onChange={onChange}
        disabled={controlDisabled}
        designMode={designMode}
        adapters={adapters}
        adapterContext={adapterContext}
        onWarning={onWarning}
      />
    )
  }

  if (field.componentType === 'opinion') {
    const opinionMode = String(field.configuration.mode ?? 'OPINION')
    const currentObj =
      typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
    const opinionText =
      typeof value === 'string'
        ? value
        : typeof currentObj.opinion === 'string'
          ? currentObj.opinion
          : ''
    const signature = typeof currentObj.signature === 'string' ? currentObj.signature : ''
    return (
      <div className="dxf:flex dxf:flex-col dxf:gap-2">
        {opinionMode !== 'SIGNATURE' ? (
          <Textarea
            id={id}
            rows={3}
            value={opinionText}
            placeholder={placeholder || messages.opinionPlaceholder}
            disabled={controlDisabled}
            aria-invalid={invalid || undefined}
            onBlur={onBlur}
            onChange={(event) => {
              if (opinionMode === 'OPINION') onChange(event.target.value)
              else onChange({ ...currentObj, opinion: event.target.value, signature })
            }}
          />
        ) : null}
        {opinionMode !== 'OPINION' ? (
          <SignatureControl
            field={field}
            value={signature}
            onChange={(nextSig) =>
              onChange({ ...currentObj, opinion: opinionText, signature: nextSig })
            }
            disabled={controlDisabled}
            designMode={designMode}
            adapters={adapters}
            adapterContext={adapterContext}
            onWarning={onWarning}
          />
        ) : null}
      </div>
    )
  }

  if (PICKER_TYPES.has(field.componentType)) {
    return (
      <PickerFieldControl
        field={field}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        disabled={controlDisabled}
        designMode={designMode}
        pickerProviders={pickerProviders}
        adapters={adapters}
        adapterContext={adapterContext}
        onWarning={onWarning}
      />
    )
  }

  if (field.componentType === 'steps') {
    const stepItems =
      options.length > 0
        ? options
        : [
            { label: formatFormMessage(messages.defaultStepLabel, { index: 1 }), value: 0 },
            { label: formatFormMessage(messages.defaultStepLabel, { index: 2 }), value: 1 },
            { label: formatFormMessage(messages.defaultStepLabel, { index: 3 }), value: 2 },
          ]
    const activeIdx =
      typeof value === 'number' && value >= 0 && value < stepItems.length ? value : 0
    return (
      <div className="dxf:flex dxf:flex-col dxf:gap-2">
        <div className="dxf:flex dxf:flex-wrap dxf:items-center dxf:gap-2">
          {stepItems.map((item, idx) => (
            <button
              key={String(item.value)}
              type="button"
              disabled={controlDisabled}
              onClick={() => {
                setStepDirection(idx >= activeIdx ? 1 : -1)
                onChange(idx)
              }}
              className={cn(
                'dxf:inline-flex dxf:items-center dxf:gap-1.5 dxf:rounded-full dxf:border dxf:px-3 dxf:py-1 dxf:text-caption dxf:font-medium dxf:transition-colors',
                idx === activeIdx
                  ? 'dxf:border-primary dxf:bg-primary dxf:text-primary-foreground'
                  : idx < activeIdx
                    ? 'dxf:border-success/30 dxf:bg-success/10 dxf:text-success'
                    : 'dxf:border-border dxf:bg-inset dxf:text-muted-foreground',
              )}
            >
              <span>{idx + 1}.</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
        <FormStepTransition stepKey={activeIdx} direction={stepDirection}>
          <div className="dxf:rounded-control dxf:bg-inset dxf:px-3 dxf:py-2 dxf:text-caption dxf:text-muted-foreground">
            {formatFormMessage(messages.currentStepSummary, {
              label: stepItems[activeIdx]?.label ?? '',
            })}
          </div>
        </FormStepTransition>
      </div>
    )
  }

  if (field.componentType === 'scan-code') {
    if (!designMode && !adapters?.scan) {
      return (
        <FormUnavailableState
          capability={messages.scanCode}
          reason={messages.scanMissingReason}
          preservedSummary={formatPreserved(value)}
        />
      )
    }
    return (
      <div className="dxf:flex dxf:items-center dxf:gap-2">
        <Input
          id={id}
          value={typeof value === 'string' ? value : ''}
          readOnly
          placeholder={messages.scanPlaceholder}
          disabled={controlDisabled}
        />
        <Button
          variant="outline"
          disabled={controlDisabled || designMode}
          loading={busyAction}
          onClick={async () => {
            if (!adapters?.scan) return
            setBusyAction(true)
            try {
              const result = await adapters.scan.scan({
                fieldId: field.id,
                fieldCode: field.key,
                context: adapterContext,
              })
              if (result?.text !== undefined) onChange(result.text)
            } catch (error) {
              onWarning?.(error instanceof Error ? error.message : messages.scanFailed)
            } finally {
              setBusyAction(false)
            }
          }}
        >
          <FormIcon icon="ri:qr-scan-2-line" slot="inline-start" />
          {messages.scanCode}
        </Button>
      </div>
    )
  }

  if (field.componentType === 'ocr') {
    if (!designMode && !adapters?.ocr) {
      return (
        <FormUnavailableState
          capability={messages.ocrCapability}
          reason={messages.ocrMissingReason}
          preservedSummary={formatPreserved(value)}
        />
      )
    }
    return (
      <div className="dxf:flex dxf:flex-col dxf:gap-2">
        <label className="dxf:inline-flex dxf:w-fit">
          <input
            type="file"
            accept="image/*"
            disabled={controlDisabled || designMode || busyAction}
            onChange={async (event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (!file || !adapters?.ocr) return
              setBusyAction(true)
              try {
                const res = await adapters.ocr.recognize({
                  file,
                  fieldId: field.id,
                  fieldCode: field.key,
                  context: adapterContext,
                })
                onChange(res, res as unknown as Record<string, unknown>)
              } catch (error) {
                onWarning?.(error instanceof Error ? error.message : messages.ocrFailed)
              } finally {
                setBusyAction(false)
              }
            }}
            className="dxf:sr-only"
          />
          <Button
            asChild
            variant="outline"
            disabled={controlDisabled || designMode}
            loading={busyAction}
          >
            <span>
              <FormIcon icon="ri:focus-3-line" slot="inline-start" />
              {messages.ocrUploadButton}
            </span>
          </Button>
        </label>
        {value ? (
          <pre className="dxf:m-0 dxf:max-h-32 dxf:overflow-auto dxf:rounded-control dxf:bg-inset dxf:p-2 dxf:font-mono dxf:text-caption">
            {formatPreserved(value)}
          </pre>
        ) : null}
      </div>
    )
  }

  if (field.componentType === 'position') {
    if (!designMode && !adapters?.location) {
      return (
        <FormUnavailableState
          capability={messages.location}
          reason={messages.locationMissingReason}
          preservedSummary={formatPreserved(value)}
        />
      )
    }
    const outputFields = Array.isArray(field.configuration.outputFields)
      ? (field.configuration.outputFields as FormLocationField[])
      : [...FORM_LOCATION_DEFAULT_OUTPUT_FIELDS]
    return (
      <div className="dxf:flex dxf:items-center dxf:gap-2">
        <Input
          id={id}
          value={formatPreserved(value) || ''}
          readOnly
          placeholder={messages.locationPlaceholder}
          disabled={controlDisabled}
        />
        <Button
          variant="outline"
          disabled={controlDisabled || designMode}
          loading={busyAction}
          onClick={async () => {
            if (!adapters?.location) return
            setBusyAction(true)
            try {
              const raw = await adapters.location.locate({
                context: adapterContext,
              })
              if (raw) {
                const cropped = cropFormLocationValue(raw, outputFields)
                onChange(cropped, cropped as unknown as Record<string, unknown>)
              }
            } catch (error) {
              onWarning?.(error instanceof Error ? error.message : messages.locationFailed)
            } finally {
              setBusyAction(false)
            }
          }}
        >
          <FormIcon icon="ri:map-pin-line" slot="inline-start" />
          {messages.location}
        </Button>
      </div>
    )
  }

  if (field.componentType === 'region' || field.componentType === 'dictionary-tree') {
    if (
      !designMode &&
      field.componentType === 'region' &&
      !adapters?.region &&
      options.length === 0
    ) {
      return (
        <FormUnavailableState
          capability={field.label || messages.regionCapability}
          reason={messages.regionMissingReason}
          preservedSummary={formatPreserved(value)}
        />
      )
    }
    const flatOptions = flattenOptions(options)
    const hasValue = value !== null && value !== undefined && value !== ''
    const strVal = hasValue ? String(value) : ''
    return (
      <Select
        value={strVal}
        disabled={controlDisabled}
        onValueChange={(next) => {
          onChange(next === EMPTY_SENTINEL ? null : next)
          onBlur?.()
        }}
      >
        <SelectTrigger id={id} aria-invalid={invalid || undefined}>
          <SelectValue
            placeholder={
              placeholder || formatFormMessage(messages.selectPlaceholder, { label: field.label })
            }
          />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {hasValue ? <SelectItem value={EMPTY_SENTINEL}>{messages.clear}</SelectItem> : null}
            {flatOptions.map((opt) => (
              <SelectItem key={String(opt.value)} value={String(opt.value)}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    )
  }

  if (field.componentType === 'custom-data') {
    return (
      <Textarea
        id={id}
        rows={3}
        value={typeof value === 'string' ? value : value ? (formatPreserved(value) ?? '') : ''}
        placeholder={placeholder || messages.customJsonPlaceholder}
        disabled={controlDisabled}
        aria-invalid={invalid || undefined}
        onBlur={onBlur}
        onChange={(event) => {
          const raw = event.target.value
          try {
            onChange(JSON.parse(raw) as unknown)
          } catch {
            onChange(raw)
          }
        }}
        className="dxf:font-mono dxf:text-caption"
      />
    )
  }

  return (
    <FormUnavailableState
      capability={registration?.name ?? field.componentType}
      reason={messages.rendererMissingReason}
      preservedSummary={formatPreserved(value)}
    />
  )
}

function normalizeOptions(raw: unknown): DesignerOption[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is DesignerOption =>
      typeof item === 'object' && item !== null && 'label' in item && 'value' in item,
  )
}

function flattenOptions(list: readonly DesignerOption[], prefix = ''): DesignerOption[] {
  const result: DesignerOption[] = []
  for (const item of list) {
    const label = prefix ? `${prefix} / ${item.label}` : item.label
    result.push({ ...item, label })
    if (item.children?.length) {
      result.push(...flattenOptions(item.children, label))
    }
  }
  return result
}

function formatPreserved(value: unknown): string | undefined {
  if (value === null || value === undefined || value === '') return undefined
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    if (typeof record.address === 'string' && record.address) return record.address
    if (typeof record.label === 'string' && record.label) return record.label
    if (typeof record.name === 'string' && record.name) return record.name
    try {
      return JSON.stringify(value)
    } catch {
      return undefined
    }
  }
  return undefined
}
