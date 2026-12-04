import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from 'react'
import {
  createDesignerRuntimeFeedbackKey,
  designerFieldHelpI18nKey,
  designerFieldLabelI18nKey,
  designerLayoutNodeOccupiesRuntimeGrid,
  designerModuleI18nKey,
  isDesignerFieldDetailPresentation,
  resolveDesignerContainerAppearance,
  resolveDesignerLocalizedText,
  type DesignerContainerNode,
  type DesignerDevice,
  type DesignerDocument,
  type DesignerField,
  type DesignerLayoutNode,
  type DesignerOverlayModule,
  type DesignerRuntimeIssue,
  type DesignerRuntimeAdapters,
  type DesignerRuntimeSession,
  type DesignerRuntimeSnapshot,
  type DesignerSubmissionBatch,
  type FormPickerProviderMap,
  type FormServerValidationIssue,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import {
  FormReactProvider,
  useFormReactContext,
  type FormReactIconResolver,
} from '../context/FormReactContext'
import { useRuntimeSessionSnapshot } from '../hooks/use-runtime-session'
import { cn } from '../lib/cn'
import type { FormReactMessages } from '../lib/messages'
import { prefersReducedMotion } from '../lib/motion'
import { Button } from '../ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/collapsible'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '../ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { DetailFieldView } from '../controls/DetailFieldView'
import { FieldControl } from '../controls/FieldControl'
import { FormUnavailableState } from '../primitives/StateViews'
import { SubtableContainer } from './SubtableControls'

/** 渲染器命令式校验结果。 */
export interface FormRendererValidationResult {
  /** 校验是否全部通过。 */
  valid: boolean
  /** 校验失败的问题清单。 */
  issues: DesignerRuntimeIssue[]
}

/** 渲染器对外暴露的命令式句柄，不暴露内部状态对象或第三方库类型。 */
export interface FormRendererHandle {
  /** 执行全表校验并返回校验结果。 */
  validate(): Promise<FormRendererValidationResult>
  /** 滚动并聚焦到首个存在校验错误的字段；未找到错误字段时返回 `false`。 */
  focusFirstError(): boolean
  /** 写入服务端结构化校验错误并按数据路径定位到具体字段（含子表行）。 */
  setServerErrors(issues: readonly FormServerValidationIssue[]): {
    matched: DesignerRuntimeIssue[]
    unmatched: FormServerValidationIssue[]
  }
  /** 清除已写入的服务端结构化校验错误。 */
  clearServerErrors(): void
}

/** 会话模式渲染器属性。 */
export interface FormSessionRendererProps {
  /** 宿主经 `createDesignerRuntimeSession` 创建的运行会话；组件卸载不销毁会话。 */
  session: DesignerRuntimeSession
  /** 渲染设备视口，默认 `'desktop'`。 */
  device?: DesignerDevice
  /** 当前打开的弹窗或抽屉模块编码。 */
  activeModule?: string
  /** 仅渲染指定模块，不渲染主表单体。 */
  overlayOnly?: boolean
  /** 是否展示底部内置提交/重置操作栏。 */
  showToolbar?: boolean
  /** 外部提交中状态，用于禁用重复提交（R-34）。 */
  submitting?: boolean
  /** 宿主自定义界面文案。 */
  messages?: Partial<FormReactMessages>
  /** 宿主指定的弹出层挂载容器（R-32）。 */
  portalContainer?: HTMLElement | null
  /** 可选实时覆写的宿主能力端口（主要供受控独立入口同步变更，缺省时读取 `session.adapters`）。 */
  adaptersOverride?: DesignerRuntimeAdapters
  /** 可选实时覆写的选择器 Provider 映射（缺省时读取 `session.pickerProviders`）。 */
  pickerProvidersOverride?: FormPickerProviderMap
  /** 宿主 IANA 时区标识，缺省时读取 `session.timeZone`。 */
  timeZone?: string
  /** 当前文档词条语言代码（如 `zh-CN`）。 */
  locale?: string
  /** 宿主离线自定义图标解析器。 */
  iconResolver?: FormReactIconResolver
  /** 提交原子保存批次回调。 */
  onSubmission?: (batch: DesignerSubmissionBatch) => void
  /** 兼容提交回调（内部由独立入口使用）。 */
  onLegacySubmit?: () => void
  /** 重置完成回调。 */
  onReset?: () => void
  /** 表单按钮动作回调。 */
  onAction?: (payload: { nodeId: string; action: string }) => void
  /** 运行告警回调（缺 Adapter、无法定位的服务端错误等）。 */
  onRuntimeWarning?: (message: string) => void
  /** 弹层模块关闭回调。 */
  onOverlayClosed?: (moduleCode: string) => void
  /** 附加容器类名。 */
  className?: string
  /** React 19 命令式句柄引用。 */
  ref?: Ref<FormRendererHandle>
}

/**
 * 基于 `DesignerRuntimeSession` 的表单运行渲染器（`./renderer` 会话入口）。
 *
 * 严格兼容 React 19 `StrictMode`、React Compiler 与 `<Activity>`：
 * 卸载与隐藏均不销毁宿主会话，所有弹出层自动挂载至 `portalContainer` 或内置 `.dx-form-portal`。
 */
export function FormSessionRenderer(props: FormSessionRendererProps) {
  const { messages, portalContainer, timeZone, locale, iconResolver, className, session, ...rest } =
    props

  return (
    <FormReactProvider
      messages={messages}
      portalContainer={portalContainer}
      timeZone={timeZone ?? session.timeZone}
      locale={locale}
      iconResolver={iconResolver}
      className={cn('dxf:w-full', className)}
    >
      <FormSessionRendererInner session={session} {...rest} />
    </FormReactProvider>
  )
}

function FormSessionRendererInner({
  session,
  device = 'desktop',
  activeModule,
  overlayOnly = false,
  showToolbar = false,
  submitting = false,
  adaptersOverride,
  pickerProvidersOverride,
  onSubmission,
  onLegacySubmit,
  onReset,
  onAction,
  onRuntimeWarning,
  onOverlayClosed,
  ref,
}: Omit<
  FormSessionRendererProps,
  'messages' | 'portalContainer' | 'timeZone' | 'locale' | 'iconResolver' | 'className'
>) {
  const { messages, locale } = useFormReactContext()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const focusRafRef = useRef<number | null>(null)
  const [errorFocusTick, setErrorFocusTick] = useState(0)
  const snapshot = useRuntimeSessionSnapshot(session)
  const effectiveAdapters = adaptersOverride ?? session.adapters
  const effectivePickers = pickerProvidersOverride ?? session.pickerProviders
  const document = useMemo(() => session.document, [session])
  const rootRowKey = snapshot.value.root.clientRowKey
  const isDetail = session.mode === 'DETAIL'
  const isReadOnly = session.mode === 'READ_ONLY' || isDetail
  const isBusy = submitting || snapshot.status === 'PREPARING' || snapshot.status === 'SUBMITTING'

  useEffect(() => {
    return () => {
      if (focusRafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(focusRafRef.current)
        focusRafRef.current = null
      }
    }
  }, [])

  const scrollAndFocusElement = useCallback((target: HTMLElement) => {
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'center',
    })
    const focusable = target.querySelector<HTMLElement>(
      'input:not(:disabled), textarea:not(:disabled), select:not(:disabled), button:not(:disabled), [tabindex]:not([tabindex="-1"])',
    )
    if (focusable) {
      focusable.focus()
    } else {
      target.setAttribute('tabindex', '-1')
      target.focus()
    }
  }, [])

  const focusFirstError = useCallback((): boolean => {
    const container = rootRef.current
    if (!container) return false
    const latestFeedbacks = session.getSnapshot().feedbacks
    const errorKey = Object.entries(latestFeedbacks).find(([, fb]) => Boolean(fb?.error))?.[0]
    const findTarget = () =>
      errorKey
        ? container.querySelector<HTMLElement>(`[data-dxf-field-key="${CSS.escape(errorKey)}"]`)
        : container.querySelector<HTMLElement>('[data-dxf-field-error="true"]')

    const immediate = findTarget()
    if (immediate) {
      scrollAndFocusElement(immediate)
      return true
    }

    if (!errorKey) return false

    // 目标错误可能位于尚未切页的子表分页中，触发子表自动翻页并在下一帧重试定位
    setErrorFocusTick((n) => n + 1)
    if (typeof window !== 'undefined') {
      if (focusRafRef.current !== null) window.cancelAnimationFrame(focusRafRef.current)
      let remainingFrames = 3
      const retry = () => {
        const nextTarget = findTarget()
        if (nextTarget) {
          focusRafRef.current = null
          scrollAndFocusElement(nextTarget)
          return
        }
        remainingFrames -= 1
        if (remainingFrames > 0) {
          focusRafRef.current = window.requestAnimationFrame(retry)
        } else {
          focusRafRef.current = null
        }
      }
      focusRafRef.current = window.requestAnimationFrame(retry)
    }
    return true
  }, [scrollAndFocusElement, session])

  useImperativeHandle(
    ref,
    () => ({
      async validate() {
        const issues = await session.validate({ trigger: 'SUBMIT' })
        if (issues.length > 0) setErrorFocusTick((n) => n + 1)
        return { valid: issues.length === 0, issues }
      },
      focusFirstError,
      setServerErrors(serverIssues) {
        const result = session.applyServerIssues(serverIssues)
        if (result.matched.length > 0) {
          setErrorFocusTick((n) => n + 1)
        }
        for (const unmatched of result.unmatched) {
          onRuntimeWarning?.(unmatched.message)
        }
        return result
      },
      clearServerErrors() {
        session.clearServerIssues()
      },
    }),
    [focusFirstError, onRuntimeWarning, session],
  )

  const handleSubmit = async () => {
    if (onLegacySubmit) {
      onLegacySubmit()
      return
    }
    const batch = await session.prepareSubmission()
    if (!batch) {
      focusFirstError()
      return
    }
    onSubmission?.(batch)
  }

  const handleReset = () => {
    const result = session.reset()
    if (!result.ok && result.issues[0]) {
      onRuntimeWarning?.(result.issues[0].message)
      return
    }
    onReset?.()
  }

  const activeOverlay = activeModule
    ? document.uiSchema.overlays.find((overlay) => overlay.code === activeModule)
    : undefined

  return (
    <div
      ref={rootRef}
      data-slot="form-renderer"
      data-mode={session.mode}
      data-device={device}
      className="dxf-form-container dxf:flex dxf:w-full dxf:flex-col dxf:gap-(--dx-form-field-gap)"
    >
      {!overlayOnly ? (
        <RuntimeNodeList
          nodes={document.uiSchema.root}
          document={document}
          session={session}
          snapshot={snapshot}
          rowKey={rootRowKey}
          device={device}
          adapters={effectiveAdapters}
          pickerProviders={effectivePickers}
          errorFocusTick={errorFocusTick}
          onAction={onAction}
          onWarning={onRuntimeWarning}
        />
      ) : null}

      {!overlayOnly && showToolbar && !isReadOnly ? (
        <div
          data-slot="form-toolbar"
          className="dxf:flex dxf:items-center dxf:justify-end dxf:gap-2 dxf:border-t dxf:border-border dxf:pt-3"
        >
          <Button variant="outline" disabled={isBusy} onClick={handleReset}>
            {messages.reset}
          </Button>
          <Button loading={isBusy} onClick={() => void handleSubmit()}>
            {messages.submit}
          </Button>
        </div>
      ) : null}

      {activeOverlay ? (
        <OverlayModuleShell
          overlay={activeOverlay}
          title={resolveDesignerLocalizedText(
            document.i18n,
            designerModuleI18nKey(activeOverlay.code),
            locale,
            activeOverlay.name,
          )}
          onClose={() => onOverlayClosed?.(activeOverlay.code)}
        >
          <RuntimeNodeList
            nodes={activeOverlay.root}
            document={document}
            session={session}
            snapshot={snapshot}
            rowKey={rootRowKey}
            device={device}
            adapters={effectiveAdapters}
            pickerProviders={effectivePickers}
            errorFocusTick={errorFocusTick}
            onAction={onAction}
            onWarning={onRuntimeWarning}
          />
        </OverlayModuleShell>
      ) : null}
    </div>
  )
}

function OverlayModuleShell({
  overlay,
  title,
  onClose,
  children,
}: {
  overlay: DesignerOverlayModule
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  if (overlay.kind === 'DRAWER') {
    return (
      <Sheet open onOpenChange={(open) => !open && onClose()}>
        <SheetContent size={overlay.width && overlay.width >= 900 ? 'lg' : 'md'}>
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>
          <SheetBody>{children}</SheetBody>
        </SheetContent>
      </Sheet>
    )
  }
  const size =
    overlay.width && overlay.width >= 920
      ? 'xl'
      : overlay.width && overlay.width >= 720
        ? 'lg'
        : overlay.width && overlay.width <= 520
          ? 'sm'
          : 'md'
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent size={size}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
      </DialogContent>
    </Dialog>
  )
}

function RuntimeNodeList({
  nodes,
  document,
  session,
  snapshot,
  rowKey,
  device,
  adapters,
  pickerProviders,
  errorFocusTick,
  onAction,
  onWarning,
}: {
  nodes: readonly DesignerLayoutNode[]
  document: DesignerDocument
  session: DesignerRuntimeSession
  snapshot: DesignerRuntimeSnapshot
  rowKey: string
  device: DesignerDevice
  adapters: DesignerRuntimeAdapters
  pickerProviders: FormPickerProviderMap
  errorFocusTick: number
  onAction?: (payload: { nodeId: string; action: string }) => void
  onWarning?: (message: string) => void
}) {
  const fieldById = useMemo(
    () => new Map(document.dataSchema.fields.map((field) => [field.id, field])),
    [document.dataSchema.fields],
  )
  const row = session.readRow(rowKey)
  const fieldStates: Record<string, ReturnType<DesignerRuntimeSession['readFieldState']>> = {}
  const nodeStates: Record<string, ReturnType<DesignerRuntimeSession['readNodeState']>> = {}
  for (const node of nodes) {
    if (node.nodeType === 'FIELD') {
      fieldStates[node.fieldId] = session.readFieldState(rowKey, node.fieldId)
    } else {
      nodeStates[node.id] = session.readNodeState(rowKey, node.id)
    }
  }

  const visibleNodes = nodes.filter((node) =>
    designerLayoutNodeOccupiesRuntimeGrid(node, {
      mode: session.mode,
      fields: document.dataSchema.fields,
      fieldStates,
      nodeStates,
    }),
  )

  return (
    <div className="dxf:grid dxf:w-full dxf:grid-cols-24 dxf:gap-(--dx-form-field-gap)">
      {visibleNodes.map((node) => {
        const pcSpan = Math.max(1, Math.min(24, node.layout.pc.span))
        const mobileSpan = Math.max(1, Math.min(24, node.layout.mobile.span))
        const spanStyle = {
          '--dxf-pc-span': String(pcSpan),
          '--dxf-mobile-span': String(mobileSpan),
        } as CSSProperties
        return (
          <div key={node.id} style={spanStyle} className="dxf-grid-item dxf:min-w-0">
            {node.nodeType === 'FIELD' ? (
              <RuntimeFieldItem
                document={document}
                field={fieldById.get(node.fieldId)}
                session={session}
                snapshot={snapshot}
                rowKey={rowKey}
                value={row?.values[node.fieldId]}
                adapters={adapters}
                pickerProviders={pickerProviders}
                onWarning={onWarning}
              />
            ) : (
              <RuntimeContainerItem
                container={node}
                document={document}
                session={session}
                snapshot={snapshot}
                rowKey={rowKey}
                device={device}
                adapters={adapters}
                pickerProviders={pickerProviders}
                errorFocusTick={errorFocusTick}
                onAction={onAction}
                onWarning={onWarning}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

function RuntimeFieldItem({
  document,
  field,
  session,
  snapshot,
  rowKey,
  value,
  adapters,
  pickerProviders,
  onWarning,
}: {
  document: DesignerDocument
  field: DesignerField | undefined
  session: DesignerRuntimeSession
  snapshot: DesignerRuntimeSnapshot
  rowKey: string
  value: unknown
  adapters: DesignerRuntimeAdapters
  pickerProviders: FormPickerProviderMap
  onWarning?: (message: string) => void
}) {
  const { locale } = useFormReactContext()
  if (!field) return null
  const state = session.readFieldState(rowKey, field.id)
  if (!state.visible) return null
  const feedbackKey = createDesignerRuntimeFeedbackKey(rowKey, field.id)
  const feedback = snapshot.feedbacks[feedbackKey]
  const isDetail = isDesignerFieldDetailPresentation({
    mode: session.mode,
    accessLevel: state.accessLevel,
  })
  const controlId = `dxf-${rowKey}-${field.id}`
  const localizedLabel = resolveDesignerLocalizedText(
    document.i18n,
    designerFieldLabelI18nKey(field.key),
    locale,
    field.label,
  )
  const localizedHelp = field.helpText
    ? resolveDesignerLocalizedText(
        document.i18n,
        designerFieldHelpI18nKey(field.key),
        locale,
        field.helpText,
      )
    : ''

  return (
    <div
      data-slot="form-field"
      data-dxf-field-key={feedbackKey}
      data-dxf-field-error={feedback?.error ? 'true' : undefined}
      className="dxf:flex dxf:min-w-0 dxf:flex-col dxf:gap-1.5"
    >
      {field.componentType !== 'hidden' ? (
        <label
          htmlFor={isDetail ? undefined : controlId}
          className="dxf:inline-flex dxf:items-center dxf:gap-1 dxf:text-caption dxf:font-medium dxf:text-muted-foreground"
        >
          {state.required && !isDetail ? <span className="dxf:text-danger">*</span> : null}
          <span className={isDetail ? 'dxf:text-muted-foreground' : 'dxf:text-foreground'}>
            {localizedLabel}
          </span>
        </label>
      ) : null}

      {isDetail ? (
        <DetailFieldView
          field={field}
          value={value}
          assetAdapter={adapters.asset}
          adapterContext={session.adapterContext}
          onWarning={onWarning}
        />
      ) : (
        <FieldControl
          id={controlId}
          field={field}
          value={value}
          mode={session.mode}
          disabled={state.disabled}
          invalid={Boolean(feedback?.error)}
          adapters={adapters}
          pickerProviders={pickerProviders}
          adapterContext={session.adapterContext}
          onWarning={onWarning}
          onChange={(nextVal, assignedSource) => {
            void session.dispatch({
              type: 'SET_FIELD',
              rowKey,
              fieldId: field.id,
              value: nextVal,
            })
            if (assignedSource) {
              void session.dispatch({
                type: 'APPLY_FIELD_ASSIGNMENTS',
                rowKey,
                sourceFieldId: field.id,
                source: assignedSource,
              })
            }
          }}
          onBlur={() => {
            void session.validate({ rowKey, fieldId: field.id, trigger: 'BLUR' })
          }}
        />
      )}

      {feedback?.error ? (
        <span role="alert" aria-live="polite" className="dxf:text-caption dxf:text-danger">
          {feedback.error}
        </span>
      ) : feedback?.warning ? (
        <span className="dxf:text-caption dxf:text-warning">{feedback.warning}</span>
      ) : localizedHelp && !isDetail ? (
        <span className="dxf:text-caption dxf:text-muted-foreground">{localizedHelp}</span>
      ) : null}
    </div>
  )
}

function RuntimeContainerItem({
  container,
  document,
  session,
  snapshot,
  rowKey,
  device,
  adapters,
  pickerProviders,
  errorFocusTick,
  onAction,
  onWarning,
}: {
  container: DesignerContainerNode
  document: DesignerDocument
  session: DesignerRuntimeSession
  snapshot: DesignerRuntimeSnapshot
  rowKey: string
  device: DesignerDevice
  adapters: DesignerRuntimeAdapters
  pickerProviders: FormPickerProviderMap
  errorFocusTick: number
  onAction?: (payload: { nodeId: string; action: string }) => void
  onWarning?: (message: string) => void
}) {
  const { messages } = useFormReactContext()

  if (container.componentType === 'row-subtable' || container.componentType === 'block-subtable') {
    return (
      <SubtableContainer
        container={container}
        document={document}
        session={session}
        snapshot={snapshot}
        parentRowKey={rowKey}
        adapters={adapters}
        pickerProviders={pickerProviders}
        errorFocusTick={errorFocusTick}
        onWarning={onWarning}
      />
    )
  }

  if (container.componentType === 'group') {
    return (
      <GroupContainer
        container={container}
        document={document}
        session={session}
        snapshot={snapshot}
        rowKey={rowKey}
        device={device}
        adapters={adapters}
        pickerProviders={pickerProviders}
        errorFocusTick={errorFocusTick}
        onAction={onAction}
        onWarning={onWarning}
      />
    )
  }

  if (container.componentType === 'tabs') {
    const firstSlot = container.slots[0]?.slotCode ?? container.slots[0]?.id ?? 'tab-0'
    return (
      <Tabs defaultValue={firstSlot}>
        <TabsList>
          {container.slots.map((slot) => (
            <TabsTrigger key={slot.id} value={slot.slotCode || slot.id}>
              {slot.label || slot.slotCode}
            </TabsTrigger>
          ))}
        </TabsList>
        {container.slots.map((slot) => (
          <TabsContent key={slot.id} value={slot.slotCode || slot.id}>
            <RuntimeNodeList
              nodes={slot.children}
              document={document}
              session={session}
              snapshot={snapshot}
              rowKey={rowKey}
              device={device}
              adapters={adapters}
              pickerProviders={pickerProviders}
              errorFocusTick={errorFocusTick}
              onAction={onAction}
              onWarning={onWarning}
            />
          </TabsContent>
        ))}
      </Tabs>
    )
  }

  if (container.componentType === 'title') {
    const text = String(
      container.configuration.text ?? container.configuration.title ?? messages.defaultHeadingText,
    )
    return <h3 className="dxf:m-0 dxf:text-title dxf:font-semibold dxf:text-foreground">{text}</h3>
  }

  if (container.componentType === 'divider') {
    const text =
      typeof container.configuration.text === 'string' ? container.configuration.text : ''
    return (
      <div className="dxf:flex dxf:items-center dxf:gap-3 dxf:py-1">
        <div className="dxf:h-px dxf:flex-1 dxf:bg-border" />
        {text ? <span className="dxf:text-caption dxf:text-muted-foreground">{text}</span> : null}
        {text ? <div className="dxf:h-px dxf:flex-1 dxf:bg-border" /> : null}
      </div>
    )
  }

  if (container.componentType === 'alert') {
    const title = String(container.configuration.title ?? messages.defaultAlertTitle)
    const description =
      typeof container.configuration.description === 'string'
        ? container.configuration.description
        : ''
    // 与 Core 注册表保持一致，优先读取小写 `type`（兼容历史 `alertType`）
    const type = String(
      container.configuration.type ?? container.configuration.alertType ?? 'info',
    ).toLowerCase()
    const toneClass =
      type === 'error'
        ? 'dxf:border-danger/30 dxf:bg-danger/10 dxf:text-danger'
        : type === 'warning'
          ? 'dxf:border-warning/30 dxf:bg-warning/10 dxf:text-warning'
          : type === 'success'
            ? 'dxf:border-success/30 dxf:bg-success/10 dxf:text-success'
            : 'dxf:border-info/30 dxf:bg-info/10 dxf:text-info'
    return (
      <div
        role="note"
        className={cn(
          'dxf:flex dxf:flex-col dxf:gap-0.5 dxf:rounded-control dxf:border dxf:px-3 dxf:py-2 dxf:text-body',
          toneClass,
        )}
      >
        <strong className="dxf:font-medium">{title}</strong>
        {description ? (
          <span className="dxf:text-caption dxf:opacity-90">{description}</span>
        ) : null}
      </div>
    )
  }

  if (container.componentType === 'button') {
    const text = String(
      container.configuration.text ?? container.configuration.label ?? messages.defaultButtonText,
    )
    const action = String(container.configuration.action ?? 'CUSTOM')
    const buttonType = String(container.configuration.buttonType ?? 'primary').toLowerCase()
    const isPlain = container.configuration.plain === true
    const isRound = container.configuration.round === true
    const isDisabled = container.configuration.disabled === true
    const align = String(container.configuration.align ?? 'left').toLowerCase()
    const variant =
      buttonType === 'danger'
        ? isPlain
          ? 'destructive'
          : 'destructive-solid'
        : buttonType === 'primary'
          ? isPlain
            ? 'outline'
            : 'default'
          : 'outline'
    const alignClass =
      align === 'center'
        ? 'dxf:justify-center'
        : align === 'right'
          ? 'dxf:justify-end'
          : 'dxf:justify-start'
    return (
      <div className={cn('dxf:flex', alignClass)}>
        <Button
          variant={variant}
          disabled={isDisabled}
          className={cn(isRound && 'dxf:rounded-full')}
          onClick={() => {
            void session.dispatch({
              type: 'EVENT',
              nodeId: container.id,
              event: 'CLICK',
              rowKey,
            })
            onAction?.({ nodeId: container.id, action })
          }}
        >
          {text}
        </Button>
      </div>
    )
  }

  if (container.componentType === 'iframe') {
    return (
      <EmbeddedFrameContainer
        container={container}
        adapters={adapters}
        adapterContext={session.adapterContext}
        onWarning={onWarning}
      />
    )
  }

  if (container.componentType === 'captcha') {
    return (
      <FormUnavailableState
        capability={messages.captchaCapability}
        reason={messages.captchaUnavailableReason}
      />
    )
  }

  const primarySlot = container.slots[0]
  if (!primarySlot) return null
  return (
    <RuntimeNodeList
      nodes={primarySlot.children}
      document={document}
      session={session}
      snapshot={snapshot}
      rowKey={rowKey}
      device={device}
      adapters={adapters}
      pickerProviders={pickerProviders}
      errorFocusTick={errorFocusTick}
      onAction={onAction}
      onWarning={onWarning}
    />
  )
}

function GroupContainer({
  container,
  document,
  session,
  snapshot,
  rowKey,
  device,
  adapters,
  pickerProviders,
  errorFocusTick,
  onAction,
  onWarning,
}: {
  container: DesignerContainerNode
  document: DesignerDocument
  session: DesignerRuntimeSession
  snapshot: DesignerRuntimeSnapshot
  rowKey: string
  device: DesignerDevice
  adapters: DesignerRuntimeAdapters
  pickerProviders: FormPickerProviderMap
  errorFocusTick: number
  onAction?: (payload: { nodeId: string; action: string }) => void
  onWarning?: (message: string) => void
}) {
  const { messages } = useFormReactContext()
  const [open, setOpen] = useState(container.configuration.defaultCollapsed !== true)
  const title =
    typeof container.configuration.title === 'string' ? container.configuration.title : ''
  const collapsible = container.configuration.collapsible === true
  const resolvedAppearance = resolveDesignerContainerAppearance(document.appearance, container)
  const surface = resolvedAppearance?.style ?? document.appearance.containerStyle
  const surfaceClass =
    surface === 'NONE'
      ? 'dxf:p-0'
      : surface === 'SHADOW'
        ? 'dxf:rounded-card dxf:bg-surface dxf:p-(--dx-form-group-padding) dxf:shadow-raised'
        : 'dxf:rounded-card dxf:border dxf:border-border dxf:bg-surface dxf:p-(--dx-form-group-padding)'
  const children = container.slots[0]?.children ?? []

  if (!collapsible) {
    return (
      <section data-slot="group" className={cn('dxf:flex dxf:flex-col dxf:gap-3', surfaceClass)}>
        {title ? (
          <h4 className="dxf:m-0 dxf:text-body dxf:font-semibold dxf:text-foreground">{title}</h4>
        ) : null}
        <RuntimeNodeList
          nodes={children}
          document={document}
          session={session}
          snapshot={snapshot}
          rowKey={rowKey}
          device={device}
          adapters={adapters}
          pickerProviders={pickerProviders}
          errorFocusTick={errorFocusTick}
          onAction={onAction}
          onWarning={onWarning}
        />
      </section>
    )
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn('dxf:flex dxf:flex-col dxf:gap-3', surfaceClass)}
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="dxf:flex dxf:w-full dxf:items-center dxf:justify-between dxf:text-left dxf:text-body dxf:font-semibold dxf:text-foreground"
        >
          <span>{title || messages.defaultGroupTitle}</span>
          <FormIcon
            icon={open ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'}
            className="dxf:text-muted-foreground"
          />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <RuntimeNodeList
          nodes={children}
          document={document}
          session={session}
          snapshot={snapshot}
          rowKey={rowKey}
          device={device}
          adapters={adapters}
          pickerProviders={pickerProviders}
          errorFocusTick={errorFocusTick}
          onAction={onAction}
          onWarning={onWarning}
        />
      </CollapsibleContent>
    </Collapsible>
  )
}

function EmbeddedFrameContainer({
  container,
  adapters,
  adapterContext,
  onWarning,
}: {
  container: DesignerContainerNode
  adapters: DesignerRuntimeAdapters
  adapterContext: DesignerRuntimeSession['adapterContext']
  onWarning?: (message: string) => void
}) {
  const { messages } = useFormReactContext()
  const resourceCode =
    typeof container.configuration.resourceCode === 'string'
      ? container.configuration.resourceCode
      : ''
  const title = String(container.configuration.title ?? messages.defaultIframeTitle)
  const height =
    typeof container.configuration.height === 'number' && container.configuration.height >= 120
      ? container.configuration.height
      : 360
  const [url, setUrl] = useState<string>('')
  const [errorReason, setErrorReason] = useState<string>('')
  const adapter = adapters.embeddedResource

  useEffect(() => {
    if (!adapter || !resourceCode) return
    let cancelled = false
    void adapter
      .resolve({
        resourceCode,
        context: adapterContext,
      })
      .then((res) => {
        if (cancelled) return
        if (res?.url) setUrl(res.url)
        else setErrorReason(messages.iframeEmptyUrlReason)
      })
      .catch((error) => {
        if (cancelled) return
        const msg = error instanceof Error ? error.message : messages.iframeResolveFailed
        setErrorReason(msg)
        onWarning?.(msg)
      })
    return () => {
      cancelled = true
    }
  }, [
    adapter,
    resourceCode,
    container.id,
    adapterContext,
    onWarning,
    messages.iframeEmptyUrlReason,
    messages.iframeResolveFailed,
  ])

  if (!adapter || !resourceCode || errorReason) {
    return (
      <FormUnavailableState
        capability={title}
        reason={
          errorReason ||
          (!resourceCode ? messages.iframeMissingCodeReason : messages.iframeMissingAdapterReason)
        }
      />
    )
  }

  // 严格按 Schema 配置构造 iframe sandbox，默认不开放 allow-same-origin 防止沙箱逃逸
  const sandboxTokens: string[] = []
  if (container.configuration.allowForms !== false) sandboxTokens.push('allow-forms')
  if (container.configuration.allowPopups === true) sandboxTokens.push('allow-popups')
  if (container.configuration.allowScripts === true) sandboxTokens.push('allow-scripts')

  return (
    <iframe
      title={title}
      src={url}
      sandbox={sandboxTokens.join(' ')}
      style={{ height }}
      className="dxf:w-full dxf:rounded-control dxf:border dxf:border-border dxf:bg-background"
    />
  )
}
