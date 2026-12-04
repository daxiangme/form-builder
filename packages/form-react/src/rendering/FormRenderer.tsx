import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type Ref,
} from 'react'
import {
  cloneLegacyRuntimeValue,
  createDesignerRuntimeSession,
  createLegacyRuntimeInput,
  legacyRuntimeValuesEqual,
  projectLegacyRuntimeValue,
  restoreLegacySubmissionIdentities,
  serializeDesignerDocument,
  type DesignerDevice,
  type DesignerDocument,
  type DesignerPrintRequest,
  type DesignerRuntimeAdapters,
  type DesignerRuntimeMode,
  type DesignerRuntimeSession,
  type DesignerRuntimeValueStore,
  type DesignerSubmissionProjection,
  type FormFieldAccessFallback,
  type FormFieldRuntimePolicyMap,
  type FormPickerProviderMap,
  type FormRuntimeAdapterContext,
  type LegacyRuntimeIdentity,
} from '@daxiangme/form-core'
import { FormReactProvider, type FormReactIconResolver } from '../context/FormReactContext'
import type { FormReactMessages } from '../lib/messages'
import { FormErrorState } from '../primitives/StateViews'
import { FormSessionRenderer, type FormRendererHandle } from './FormSessionRenderer'

/** 独立表单入口渲染器属性（兼容一级子表与受控值仓）。 */
export interface FormRendererProps {
  /** 表单设计文档。 */
  document: DesignerDocument
  /** 受控运行值仓。 */
  value?: DesignerRuntimeValueStore
  /** 值变化回调。 */
  onValueChange?: (next: DesignerRuntimeValueStore) => void
  /** 运行模式，默认 `'CREATE'`。 */
  mode?: Exclude<DesignerRuntimeMode, 'DESIGN'>
  /** 渲染设备，默认 `'desktop'`。 */
  device?: DesignerDevice
  /** 字段三态运行策略；运行期间可动态更新。 */
  fieldRuntimePolicy?: FormFieldRuntimePolicyMap
  /** 传入策略后缺失字段的回退权限级别，默认 `'HIDDEN'`。 */
  fieldRuntimePolicyFallback?: FormFieldAccessFallback
  /** 细粒度宿主能力端口。 */
  adapters?: DesignerRuntimeAdapters
  /** 数据选择器 Provider 注册表。 */
  pickerProviders?: FormPickerProviderMap
  /** 不写入 Schema 的宿主运行上下文。 */
  adapterContext?: FormRuntimeAdapterContext
  /** 宿主提供的 IANA 时区标识。 */
  timeZone?: string
  /** 当前文档词条语言代码（如 `zh-CN`）。 */
  locale?: string
  /** 当前展示的弹窗/抽屉模块编码。 */
  activeModule?: string
  /** 仅渲染指定模块。 */
  overlayOnly?: boolean
  /** 是否显示内置提交与重置工具栏。 */
  showToolbar?: boolean
  /** 外部提交中状态，禁用重复提交。 */
  submitting?: boolean
  /** 宿主打印处理回调。 */
  print?: (request?: DesignerPrintRequest) => void
  /** 宿主自定义界面文案。 */
  messages?: Partial<FormReactMessages>
  /** 宿主指定的弹出层挂载容器（R-32）。 */
  portalContainer?: HTMLElement | null
  /** 宿主自定义离线图标解析器。 */
  iconResolver?: FormReactIconResolver
  /** 校验通过后发出的提交投影回调。 */
  onSubmit?: (projection: DesignerSubmissionProjection) => void
  /** 重置回调。 */
  onReset?: () => void
  /** 表单按钮动作回调。 */
  onAction?: (payload: { nodeId: string; action: string }) => void
  /** 运行警告回调。 */
  onRuntimeWarning?: (message: string) => void
  /** 弹层模块关闭回调。 */
  onOverlayClosed?: (moduleCode: string) => void
  /** 附加容器类名。 */
  className?: string
  /** React 19 命令式句柄引用。 */
  ref?: Ref<FormRendererHandle>
}

type LegacySessionParams = Pick<
  FormRendererProps,
  | 'document'
  | 'value'
  | 'mode'
  | 'fieldRuntimePolicy'
  | 'fieldRuntimePolicyFallback'
  | 'adapters'
  | 'pickerProviders'
  | 'adapterContext'
  | 'timeZone'
  | 'print'
>

interface ManagedLegacySnapshot {
  readonly docKey: string
  readonly session?: DesignerRuntimeSession
  readonly identities: Map<string, LegacyRuntimeIdentity>
  readonly error?: string
}

interface LegacySessionController {
  getSnapshot(): ManagedLegacySnapshot
  subscribe(listener: () => void): () => void
  sync(params: LegacySessionParams, docKey: string): void
  flushRetired(): void
  markObserved(projected: DesignerRuntimeValueStore): boolean
}

function buildLegacySnapshot(
  params: LegacySessionParams,
  docKey: string,
  includeDefaults: boolean,
): { snapshot: ManagedLegacySnapshot; projected?: DesignerRuntimeValueStore } {
  try {
    const input = createLegacyRuntimeInput(params.document, params.value, includeDefaults)
    const session = createDesignerRuntimeSession({
      compatibility: 'LEGACY',
      document: input.document,
      initialState: input.value,
      mode: params.mode ?? 'CREATE',
      fieldRuntimePolicy: params.fieldRuntimePolicy,
      fieldRuntimePolicyFallback: params.fieldRuntimePolicyFallback ?? 'HIDDEN',
      adapters: params.adapters,
      pickerProviders: params.pickerProviders,
      adapterContext: params.adapterContext,
      timeZone: params.timeZone,
      print: params.print,
    })
    const projected = cloneLegacyRuntimeValue(
      projectLegacyRuntimeValue(session.getSnapshot().value, input.identities),
    )
    return {
      snapshot: Object.freeze({ docKey, session, identities: input.identities }),
      projected,
    }
  } catch (error) {
    return {
      snapshot: Object.freeze({
        docKey,
        identities: new Map(),
        error: error instanceof Error ? error.message : '',
      }),
    }
  }
}

/**
 * 独立表单会话外部控制器，配合 `useSyncExternalStore` 使用。
 *
 * 确保 render 期零副作用、不在 `useEffect` 内直接 `setState`，
 * 并在 `<Activity>` 隐藏期间完整保留当前会话与校验状态。
 */
function createLegacySessionController(
  initialParams: LegacySessionParams,
  initialDocKey: string,
): LegacySessionController {
  const initial = buildLegacySnapshot(initialParams, initialDocKey, true)
  let current = initial.snapshot
  let lastObserved = initial.projected
  let lastExternalValue =
    initialParams.value !== undefined ? cloneLegacyRuntimeValue(initialParams.value) : undefined
  let lastEmitted: DesignerRuntimeValueStore | undefined
  const retired: DesignerRuntimeSession[] = []
  const listeners = new Set<() => void>()

  const notify = () => {
    for (const listener of [...listeners]) listener()
  }

  return {
    getSnapshot: () => current,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    sync(params, docKey) {
      const docChanged = current.docKey !== docKey
      const externalValueChanged =
        !docChanged &&
        params.value !== undefined &&
        !legacyRuntimeValuesEqual(params.value, lastExternalValue) &&
        !legacyRuntimeValuesEqual(params.value, lastEmitted) &&
        !legacyRuntimeValuesEqual(params.value, lastObserved)

      if (!docChanged && !externalValueChanged) return

      const previousSession = current.session
      const rebuilt = buildLegacySnapshot(params, docKey, docChanged)
      current = rebuilt.snapshot
      lastObserved = rebuilt.projected
      lastExternalValue =
        params.value !== undefined ? cloneLegacyRuntimeValue(params.value) : undefined
      lastEmitted = undefined
      if (previousSession && previousSession !== current.session) {
        retired.push(previousSession)
      }
      notify()
    },
    flushRetired() {
      if (retired.length === 0) return
      const pending = retired.splice(0, retired.length)
      for (const oldSession of pending) {
        if (oldSession !== current.session) {
          oldSession.dispose()
        }
      }
    },
    markObserved(projected) {
      if (legacyRuntimeValuesEqual(projected, lastObserved)) return false
      const cloned = cloneLegacyRuntimeValue(projected)
      lastObserved = cloned
      lastEmitted = cloneLegacyRuntimeValue(cloned)
      return true
    },
  }
}

/**
 * 独立表单运行渲染器（`./renderer` 独立入口）。
 *
 * 内部使用 `@daxiangme/form-core` 的 `LEGACY` 会话，放进 React `<Activity>` 隐藏再显示时
 * 完整保留表单值、校验反馈与滚动位置，隐藏期间不销毁会话、不发起请求。
 */
export function FormRenderer(props: FormRendererProps) {
  const {
    document,
    value,
    onValueChange,
    mode = 'CREATE',
    device = 'desktop',
    fieldRuntimePolicy,
    fieldRuntimePolicyFallback = 'HIDDEN',
    adapters,
    pickerProviders,
    adapterContext,
    timeZone,
    locale,
    activeModule,
    overlayOnly,
    showToolbar,
    submitting,
    print,
    messages,
    portalContainer,
    iconResolver,
    onSubmit,
    onReset,
    onAction,
    onRuntimeWarning,
    onOverlayClosed,
    className,
    ref,
  } = props

  const docKey = useMemo(() => serializeDesignerDocument(document), [document])
  const [controller] = useState<LegacySessionController>(() =>
    createLegacySessionController(
      {
        document,
        value,
        mode,
        fieldRuntimePolicy,
        fieldRuntimePolicyFallback,
        adapters,
        pickerProviders,
        adapterContext,
        timeZone,
        print,
      },
      docKey,
    ),
  )

  const subscribeController = useCallback(
    (onStoreChange: () => void) => controller.subscribe(onStoreChange),
    [controller],
  )
  const getControllerSnapshot = useCallback(() => controller.getSnapshot(), [controller])
  const managed = useSyncExternalStore(
    subscribeController,
    getControllerSnapshot,
    getControllerSnapshot,
  )

  const innerHandleRef = useRef<FormRendererHandle | null>(null)

  useImperativeHandle(
    ref,
    () => ({
      validate: async () =>
        (await innerHandleRef.current?.validate()) ?? { valid: false, issues: [] },
      focusFirstError: () => innerHandleRef.current?.focusFirstError() ?? false,
      setServerErrors: (issues) =>
        innerHandleRef.current?.setServerErrors(issues) ?? { matched: [], unmatched: [...issues] },
      clearServerErrors: () => innerHandleRef.current?.clearServerErrors(),
    }),
    [],
  )

  // 文档或外部受控值变更时在 Effect 中重建会话（render 期纯函数，StrictMode / Activity 安全）
  useEffect(() => {
    controller.sync(
      {
        document,
        value,
        mode,
        fieldRuntimePolicy,
        fieldRuntimePolicyFallback,
        adapters,
        pickerProviders,
        adapterContext,
        timeZone,
        print,
      },
      docKey,
    )
  }, [
    controller,
    document,
    docKey,
    value,
    mode,
    fieldRuntimePolicy,
    fieldRuntimePolicyFallback,
    adapters,
    pickerProviders,
    adapterContext,
    timeZone,
    print,
  ])

  // 新会话提交到视图后再安全释放旧会话，避免同一次提交内后续 Effect 访问已销毁会话
  useEffect(() => {
    if (controller.getSnapshot().session !== managed.session) return
    controller.flushRetired()
  }, [controller, managed.session])

  // 运行中动态同步权限策略与模式
  useEffect(() => {
    const activeSession = managed.session
    if (!activeSession || controller.getSnapshot().session !== activeSession) return
    activeSession.updateRuntimePolicy({
      mode,
      fieldRuntimePolicy,
      fieldRuntimePolicyFallback,
    })
  }, [controller, managed.session, mode, fieldRuntimePolicy, fieldRuntimePolicyFallback])

  // 订阅会话变化并向外回传受控值（Activity 隐藏时自动退订、不销毁会话）
  useEffect(() => {
    const activeSession = managed.session
    if (!activeSession || controller.getSnapshot().session !== activeSession) return
    return activeSession.subscribe((snap) => {
      try {
        const projected = projectLegacyRuntimeValue(snap.value, managed.identities)
        if (controller.markObserved(projected)) {
          onValueChange?.(cloneLegacyRuntimeValue(projected))
        }
      } catch {
        /* 仅一级快照允许投影 */
      }
    })
  }, [controller, managed.session, managed.identities, onValueChange])

  const activeSession = managed.session
  const handleLegacySubmit = useCallback(async () => {
    if (!activeSession) return
    const projection = await activeSession.projectLegacySubmission()
    if (!projection) {
      innerHandleRef.current?.focusFirstError()
      return
    }
    const restored = restoreLegacySubmissionIdentities(projection, managed.identities)
    onSubmit?.(restored)
  }, [activeSession, managed.identities, onSubmit])

  if (managed.error || !activeSession) {
    return (
      <FormReactProvider
        messages={messages}
        portalContainer={portalContainer}
        timeZone={timeZone}
        locale={locale}
        iconResolver={iconResolver}
        className={className}
      >
        <FormErrorState message={managed.error || undefined} />
      </FormReactProvider>
    )
  }

  return (
    <FormSessionRenderer
      ref={innerHandleRef}
      session={activeSession}
      device={device}
      activeModule={activeModule}
      overlayOnly={overlayOnly}
      showToolbar={showToolbar}
      submitting={submitting}
      adaptersOverride={adapters ?? {}}
      pickerProvidersOverride={pickerProviders ?? {}}
      messages={messages}
      portalContainer={portalContainer}
      timeZone={timeZone}
      locale={locale}
      iconResolver={iconResolver}
      onLegacySubmit={() => void handleLegacySubmit()}
      onReset={onReset}
      onAction={onAction}
      onRuntimeWarning={onRuntimeWarning}
      onOverlayClosed={onOverlayClosed}
      className={className}
    />
  )
}
