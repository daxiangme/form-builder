import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import {
  applyLayoutTemplate,
  createDesignerEngine,
  createDesignerOverlayModule,
  createMemoryPreferenceStorage,
  createNodeFromComponent,
  diagnoseDesignerDocument,
  duplicateDesignerNode,
  findDesignerComponent,
  insertDesignerNode,
  loadDesignerWorkbenchPreferences,
  moveDesignerNode,
  removeDesignerNode,
  resolveDesignerViewportPreset,
  saveDesignerWorkbenchPreferences,
  serializeDesignerDocument,
  type ApplyLayoutTemplateRequest,
  type ApplyLayoutTemplateResult,
  type DesignerCanvasViewportPreset,
  type DesignerDiagnostic,
  type DesignerDocument,
  type DesignerLayoutNode,
  type DesignerRuntimeAdapters,
  type DesignerRuntimeMode,
  type DesignerWorkbenchPreferences,
  type FormDesignerCatalogs,
  type FormPickerProviderMap,
  type FormRuntimeAdapterContext,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import {
  FormReactProvider,
  useFormReactContext,
  type FormReactIconResolver,
} from '../context/FormReactContext'
import { useDesignerEngineSnapshot } from '../hooks/use-runtime-session'
import { cn } from '../lib/cn'
import { formatFormMessage, type FormReactMessages } from '../lib/messages'
import { prefersReducedMotion } from '../lib/motion'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { FormTooltip } from '../ui/tooltip'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { FormRenderer } from '../rendering/FormRenderer'
import { DesignerCanvas } from './DesignerCanvas'
import { DesignerInspector } from './DesignerInspector'
import { DesignerDiagnosticsList, DesignerOutlinePanel } from './DesignerOutlinePanel'
import { DesignerPalette } from './DesignerPalette'

/** 设计器对外暴露的命令式句柄。 */
export interface FormDesignerHandle {
  /** 将当前文档标记为已保存基线。 */
  markClean(): void
  /** 读取当前是否存在未保存修改。 */
  isDirty(): boolean
  /** 替换当前文档；`keepHistory` 为真时作为可撤销命令提交。 */
  replaceDocument(document: DesignerDocument, keepHistory?: boolean): void
  /** 读取当前规范化文档快照。 */
  getCurrentDocument(): DesignerDocument
  /** 按宿主传入模板重写布局。 */
  applyLayoutTemplate(request: ApplyLayoutTemplateRequest): ApplyLayoutTemplateResult
}

/** 顶栏左侧宿主插槽上下文（遵循 R-21）。 */
export interface FormDesignerHeaderLeadingContext {
  /** 当前文档名称。 */
  documentName: string
  /** 当前是否存在未保存修改。 */
  dirty: boolean
}

/** React 表单设计器属性。 */
export interface FormDesignerProps {
  /** 受控设计文档。 */
  value: DesignerDocument
  /** 文档变更回调。 */
  onValueChange?: (next: DesignerDocument) => void
  /** 宿主可选组件目录配置。 */
  catalogs?: FormDesignerCatalogs
  /** 细粒度宿主能力端口（预览与偏好存储共用）。 */
  adapters?: DesignerRuntimeAdapters
  /** 数据选择器 Provider 注册表（预览使用）。 */
  pickerProviders?: FormPickerProviderMap
  /** 宿主运行上下文。 */
  adapterContext?: FormRuntimeAdapterContext
  /** 宿主提供的 IANA 时区标识。 */
  timeZone?: string
  /** 当前文档词条语言代码（如 `zh-CN`）。 */
  locale?: string
  /** 顶栏左侧插槽，供宿主放入返回按钮与文档标题（R-21）。 */
  headerLeading?: (context: FormDesignerHeaderLeadingContext) => ReactNode
  /** 外部保存中状态，避免重复点击保存。 */
  saving?: boolean
  /** 宿主自定义界面文案。 */
  messages?: Partial<FormReactMessages>
  /** 宿主指定的弹出层挂载容器。 */
  portalContainer?: HTMLElement | null
  /** 宿主离线自定义图标解析器。 */
  iconResolver?: FormReactIconResolver
  /** 保存请求回调；持久化由宿主负责（R-22）。 */
  onSaveRequest?: (document: DesignerDocument) => void
  /** 脏状态变更回调。 */
  onDirtyChange?: (dirty: boolean) => void
  /** 实时诊断结果回调。 */
  onDiagnosticsChange?: (diagnostics: DesignerDiagnostic[]) => void
  /** 附加容器类名。 */
  className?: string
  /** React 19 命令式句柄引用。 */
  ref?: Ref<FormDesignerHandle>
}

const VIEWPORT_PRESETS: readonly DesignerCanvasViewportPreset[] = [
  'FIT',
  'PC_1440',
  'PC_1280',
  'PC_1024',
  'MOBILE_440',
  'MOBILE_375',
]

function formatViewportLabel(
  preset: DesignerCanvasViewportPreset,
  messages: FormReactMessages,
): string {
  if (preset === 'FIT') return messages.viewportFit
  if (preset.startsWith('MOBILE_')) {
    return formatFormMessage(messages.viewportMobile, { width: preset.slice('MOBILE_'.length) })
  }
  return formatFormMessage(messages.viewportDesktop, { width: preset.slice('PC_'.length) })
}

/**
 * React 19 可视化表单设计器（`./designer` 独立入口）。
 *
 * 占满宿主容器且各区内部独立滚动；复用 `@daxiangme/form-core` 命令引擎，
 * 放进 React `<Activity>` 隐藏再显示时完整保留撤销栈、选中态与编辑内容。
 */
export function FormDesigner(props: FormDesignerProps) {
  const { messages, portalContainer, timeZone, locale, iconResolver, className, ...rest } = props
  return (
    <FormReactProvider
      messages={messages}
      portalContainer={portalContainer}
      timeZone={timeZone}
      locale={locale}
      iconResolver={iconResolver}
      className={cn('dxf:flex dxf:h-full dxf:w-full dxf:flex-col dxf:overflow-hidden', className)}
    >
      <FormDesignerInner timeZone={timeZone} locale={locale} {...rest} />
    </FormReactProvider>
  )
}

function FormDesignerInner({
  value,
  onValueChange,
  catalogs,
  adapters,
  pickerProviders,
  adapterContext,
  timeZone,
  locale,
  headerLeading,
  saving = false,
  onSaveRequest,
  onDirtyChange,
  onDiagnosticsChange,
  ref,
}: Omit<FormDesignerProps, 'messages' | 'portalContainer' | 'iconResolver' | 'className'>) {
  const { messages } = useFormReactContext()
  const [engine] = useState(() => createDesignerEngine(value))
  const snapshot = useDesignerEngineSnapshot(engine)
  const fallbackStorage = useMemo(() => createMemoryPreferenceStorage(), [])
  const preferenceStorage = adapters?.preferenceStorage ?? fallbackStorage

  const [preferences, setPreferences] = useState<DesignerWorkbenchPreferences>(() =>
    loadDesignerWorkbenchPreferences(value.id, preferenceStorage),
  )
  const [activeOverlayCode, setActiveOverlayCode] = useState('')
  const [overDropId, setOverDropId] = useState<string | null>(null)
  const [dropPlacement, setDropPlacement] = useState<'BEFORE' | 'AFTER'>('BEFORE')
  const [activeDrag, setActiveDrag] = useState<
    { source: 'PALETTE'; componentType: string } | { source: 'CANVAS'; nodeId: string } | null
  >(null)
  const lastPointerYRef = useRef<number | null>(null)
  const dropPlacementRef = useRef<'BEFORE' | 'AFTER'>('BEFORE')
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewMode, setPreviewMode] = useState<Exclude<DesignerRuntimeMode, 'DESIGN'>>('CREATE')
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop')
  const lastSerializedRef = useRef(serializeDesignerDocument(value))
  const prevDirtyRef = useRef(snapshot.dirty)

  const document = snapshot.document
  const diagnostics = useMemo(() => diagnoseDesignerDocument(document), [document])
  const errorCount = diagnostics.filter((d) => d.severity === 'ERROR').length
  const warningCount = diagnostics.filter((d) => d.severity === 'WARNING').length
  const viewportInfo = resolveDesignerViewportPreset(preferences.viewport)

  // 同步外部受控 value 变化（忽略由本组件刚刚向外发出的同一份文档）
  useEffect(() => {
    const incoming = serializeDesignerDocument(value)
    if (incoming !== lastSerializedRef.current) {
      lastSerializedRef.current = incoming
      engine.replaceDocument(value, false)
    }
  }, [engine, value])

  // 文档变化向外回调
  useEffect(() => {
    const current = serializeDesignerDocument(document)
    if (current !== lastSerializedRef.current) {
      lastSerializedRef.current = current
      onValueChange?.(document)
    }
  }, [document, onValueChange])

  useEffect(() => {
    if (prevDirtyRef.current !== snapshot.dirty) {
      prevDirtyRef.current = snapshot.dirty
      onDirtyChange?.(snapshot.dirty)
    }
  }, [snapshot.dirty, onDirtyChange])

  useEffect(() => {
    onDiagnosticsChange?.(diagnostics)
  }, [diagnostics, onDiagnosticsChange])

  const updatePreferences = useCallback(
    (updater: (prev: DesignerWorkbenchPreferences) => DesignerWorkbenchPreferences) => {
      setPreferences((prev) => {
        const next = updater(prev)
        saveDesignerWorkbenchPreferences(document.id, next, preferenceStorage)
        return next
      })
    },
    [document.id, preferenceStorage],
  )

  const activeNodes = useMemo(() => {
    if (!activeOverlayCode) return document.uiSchema.root
    return (
      document.uiSchema.overlays.find((overlay) => overlay.code === activeOverlayCode)?.root ??
      document.uiSchema.root
    )
  }, [document, activeOverlayCode])

  const mutateDocument = useCallback(
    (mutation: (draft: DesignerDocument) => void) => {
      engine.execute(mutation)
    },
    [engine],
  )

  const handleInsertComponent = useCallback(
    (componentType: string) => {
      let insertedId = ''
      engine.execute((draft) => {
        const created = createNodeFromComponent(draft, componentType)
        if (!created) return
        insertedId = created.id
        if (activeOverlayCode) {
          const overlay = draft.uiSchema.overlays.find((item) => item.code === activeOverlayCode)
          if (overlay) {
            overlay.root.push(created)
            return
          }
        }
        const located = locateInTree(draft.uiSchema.root, snapshot.selectedNodeId)
        if (located) {
          if (located.node.nodeType === 'CONTAINER' && located.node.slots[0]) {
            const inserted = insertDesignerNode(draft, created, {
              containerId: located.node.id,
              slotCode: located.node.slots[0].slotCode,
              index: located.node.slots[0].children.length,
              placement: 'INSIDE',
            })
            if (inserted) return
          }
          insertDesignerNode(draft, created, {
            containerId: located.containerId,
            slotCode: located.slotCode,
            index: located.index + 1,
            placement: 'AFTER',
          })
          return
        }
        insertDesignerNode(draft, created, {
          containerId: null,
          slotCode: 'root',
          index: draft.uiSchema.root.length,
          placement: 'AFTER',
        })
      })
      if (insertedId) engine.setSelectedNodeId(insertedId)
    },
    [activeOverlayCode, engine, snapshot.selectedNodeId],
  )

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      let copiedId = ''
      engine.execute((draft) => {
        const copy = duplicateDesignerNode(draft, nodeId)
        if (copy) copiedId = copy.id
      })
      if (copiedId) engine.setSelectedNodeId(copiedId)
    },
    [engine],
  )

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      engine.execute((draft) => {
        if (activeOverlayCode) {
          const overlay = draft.uiSchema.overlays.find((item) => item.code === activeOverlayCode)
          if (overlay) {
            removeFromList(overlay.root, nodeId)
            return
          }
        }
        removeDesignerNode(draft, nodeId)
      })
      if (snapshot.selectedNodeId === nodeId) engine.setSelectedNodeId('')
    },
    [activeOverlayCode, engine, snapshot.selectedNodeId],
  )

  const handleMoveNodeStep = useCallback(
    (nodeId: string, delta: -1 | 1) => {
      engine.execute((draft) => {
        const listRoot = activeOverlayCode
          ? (draft.uiSchema.overlays.find((o) => o.code === activeOverlayCode)?.root ??
            draft.uiSchema.root)
          : draft.uiSchema.root
        const located = locateInTree(listRoot, nodeId)
        if (!located) return
        const nextIndex = located.index + delta
        if (nextIndex < 0 || nextIndex >= located.collection.length) return
        if (!activeOverlayCode) {
          moveDesignerNode(draft, nodeId, {
            containerId: located.containerId,
            slotCode: located.slotCode,
            index: nextIndex,
          })
        } else {
          const [moved] = located.collection.splice(located.index, 1)
          located.collection.splice(nextIndex, 0, moved!)
        }
      })
    },
    [activeOverlayCode, engine],
  )

  // 全局键盘快捷键（遵循 R-23 / UI-51；输入框聚焦时不拦截）
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      const mod = event.metaKey || event.ctrlKey
      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) engine.redo()
        else engine.undo()
      } else if (mod && event.key.toLowerCase() === 'y') {
        event.preventDefault()
        engine.redo()
      } else if (mod && event.key.toLowerCase() === 's') {
        event.preventDefault()
        onSaveRequest?.(engine.getSnapshot().document)
      } else if (mod && event.key.toLowerCase() === 'd' && snapshot.selectedNodeId) {
        event.preventDefault()
        handleDuplicateNode(snapshot.selectedNodeId)
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && snapshot.selectedNodeId) {
        event.preventDefault()
        handleDeleteNode(snapshot.selectedNodeId)
      } else if (event.altKey && event.key === 'ArrowUp' && snapshot.selectedNodeId) {
        event.preventDefault()
        handleMoveNodeStep(snapshot.selectedNodeId, -1)
      } else if (event.altKey && event.key === 'ArrowDown' && snapshot.selectedNodeId) {
        event.preventDefault()
        handleMoveNodeStep(snapshot.selectedNodeId, 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    engine,
    handleDeleteNode,
    handleDuplicateNode,
    handleMoveNodeStep,
    onSaveRequest,
    snapshot.selectedNodeId,
  ])

  useImperativeHandle(
    ref,
    () => ({
      markClean: () => engine.markClean(),
      isDirty: () => engine.getSnapshot().dirty,
      replaceDocument: (nextDoc, keepHistory) => engine.replaceDocument(nextDoc, keepHistory),
      getCurrentDocument: () => engine.getSnapshot().document,
      applyLayoutTemplate: (request) => {
        let result: ApplyLayoutTemplateResult = {
          document: engine.getSnapshot().document,
          diagnostics: [],
        }
        engine.execute((draft) => {
          result = applyLayoutTemplate(draft, request, catalogs)
          if (!result.diagnostics.some((d) => d.severity === 'ERROR')) {
            draft.uiSchema = result.document.uiSchema
            draft.dataSchema = result.document.dataSchema
          }
        })
        return result
      },
    }),
    [catalogs, engine],
  )

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const collisionDetection: CollisionDetection = useCallback((args) => {
    if (args.pointerCoordinates) {
      lastPointerYRef.current = args.pointerCoordinates.y
    }
    const pointerCollisions = pointerWithin(args)
    if (pointerCollisions.length > 0) {
      const specific = pointerCollisions.filter((item) => item.id !== 'drop:root:root')
      return specific.length > 0 ? specific : pointerCollisions
    }
    if (args.pointerCoordinates) {
      const tail = args.droppableContainers.find((item) => item.id === 'drop:root:tail')
      const root = args.droppableContainers.find((item) => item.id === 'drop:root:root')
      const tailRect = tail ? args.droppableRects.get(tail.id) : undefined
      const rootRect = root ? args.droppableRects.get(root.id) : undefined
      if (tail && tailRect && args.pointerCoordinates.y >= tailRect.top) {
        return [{ id: tail.id, data: { droppableContainer: tail, value: 0 } }]
      }
      if (root && rootRect && args.pointerCoordinates.y >= rootRect.bottom) {
        const target = tail ?? root
        return [{ id: target.id, data: { droppableContainer: target, value: 0 } }]
      }
    }
    return closestCenter(args)
  }, [])

  const dropAnimation = useMemo(
    () =>
      prefersReducedMotion()
        ? null
        : {
            duration: 180,
            easing: 'cubic-bezier(0.2, 0, 0, 1)',
          },
    [],
  )

  const activeDragPreview = useMemo(() => {
    if (!activeDrag) return null
    if (activeDrag.source === 'PALETTE') {
      const reg = findDesignerComponent(activeDrag.componentType)
      return {
        icon: reg?.icon || 'ri:apps-line',
        title: reg?.name || activeDrag.componentType,
        badge: reg?.name || activeDrag.componentType,
        span: null as number | null,
      }
    }
    const foundNode = findNodeByIdInList(activeNodes, activeDrag.nodeId)
    if (!foundNode) return null
    const field =
      foundNode.nodeType === 'FIELD'
        ? document.dataSchema.fields.find((item) => item.id === foundNode.fieldId)
        : undefined
    const componentType =
      foundNode.nodeType === 'FIELD' ? (field?.componentType ?? '') : foundNode.componentType
    const reg = findDesignerComponent(componentType)
    const span =
      viewportInfo.device === 'mobile' ? foundNode.layout.mobile.span : foundNode.layout.pc.span
    return {
      icon: reg?.icon || 'ri:apps-line',
      title: field?.label || reg?.name || foundNode.id,
      badge: reg?.name || componentType,
      span,
    }
  }, [activeDrag, activeNodes, document.dataSchema.fields, viewportInfo.device])

  const updateDropTarget = (over: DragOverEvent['over']) => {
    if (!over) {
      setOverDropId((prev) => (prev === null ? prev : null))
      return
    }
    const nextId = String(over.id)
    const pointerY = lastPointerYRef.current
    const nextPlacement: 'BEFORE' | 'AFTER' = nextId.startsWith('drop:')
      ? 'AFTER'
      : pointerY !== null && pointerY >= over.rect.top + over.rect.height / 2
        ? 'AFTER'
        : 'BEFORE'
    dropPlacementRef.current = nextPlacement
    setOverDropId((prev) => (prev === nextId ? prev : nextId))
    setDropPlacement((prev) => (prev === nextPlacement ? prev : nextPlacement))
  }

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as
      | { source: 'PALETTE'; componentType: string }
      | { source: 'CANVAS'; nodeId: string }
      | undefined
    setActiveDrag(data ?? null)
  }

  const handleDragMove = (event: DragMoveEvent) => {
    updateDropTarget(event.over)
  }

  const handleDragOver = (event: DragOverEvent) => {
    updateDropTarget(event.over)
  }

  const handleDragCancel = () => {
    lastPointerYRef.current = null
    dropPlacementRef.current = 'BEFORE'
    setActiveDrag(null)
    setOverDropId(null)
    setDropPlacement('BEFORE')
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const placement = dropPlacementRef.current
    lastPointerYRef.current = null
    dropPlacementRef.current = 'BEFORE'
    setActiveDrag(null)
    setOverDropId(null)
    setDropPlacement('BEFORE')
    const { active, over } = event
    if (!over) return
    const activeData = active.data.current as
      | { source: 'PALETTE'; componentType: string }
      | { source: 'CANVAS'; nodeId: string }
      | undefined
    if (!activeData) return

    const overId = String(over.id)
    const overData = over.data.current as
      { containerId?: string | null; slotCode?: string; nodeId?: string } | undefined

    if (activeData.source === 'PALETTE') {
      let insertedId = ''
      engine.execute((draft) => {
        const targetContainerId = overId.startsWith('drop:')
          ? (overData?.containerId ?? null)
          : (locateInTree(draft.uiSchema.root, overId)?.containerId ?? null)
        const targetEntityCode = resolveTargetEntityCode(draft, targetContainerId)
        const created = createNodeFromComponent(draft, activeData.componentType, {
          entityCode: targetEntityCode,
        })
        if (!created) return
        insertedId = created.id
        if (activeOverlayCode) {
          const overlay = draft.uiSchema.overlays.find((item) => item.code === activeOverlayCode)
          if (overlay) {
            insertIntoNodeTree(overlay.root, created, overId, overData, placement)
            return
          }
        }
        if (overId.startsWith('drop:')) {
          const containerId = overData?.containerId ?? null
          const slotCode = overData?.slotCode ?? 'root'
          insertDesignerNode(draft, created, {
            containerId,
            slotCode,
            index: containerId
              ? (findSlotChildren(draft.uiSchema.root, containerId, slotCode)?.length ?? 0)
              : draft.uiSchema.root.length,
            placement: containerId ? 'INSIDE' : 'AFTER',
          })
          return
        }
        const targetLoc = locateInTree(draft.uiSchema.root, overId)
        if (targetLoc) {
          insertDesignerNode(draft, created, {
            containerId: targetLoc.containerId,
            slotCode: targetLoc.slotCode,
            index: placement === 'AFTER' ? targetLoc.index + 1 : targetLoc.index,
            placement,
          })
        } else {
          insertDesignerNode(draft, created, {
            containerId: null,
            slotCode: 'root',
            index: draft.uiSchema.root.length,
          })
        }
      })
      if (insertedId) engine.setSelectedNodeId(insertedId)
      return
    }

    if (activeData.source === 'CANVAS' && activeData.nodeId !== overId) {
      engine.execute((draft) => {
        if (activeOverlayCode) {
          const overlay = draft.uiSchema.overlays.find((item) => item.code === activeOverlayCode)
          if (overlay) {
            moveInNodeTree(overlay.root, activeData.nodeId, overId, overData, placement)
            return
          }
        }
        if (overId.startsWith('drop:')) {
          const containerId = overData?.containerId ?? null
          const slotCode = overData?.slotCode ?? 'root'
          moveDesignerNode(draft, activeData.nodeId, {
            containerId,
            slotCode,
            index: containerId
              ? (findSlotChildren(draft.uiSchema.root, containerId, slotCode)?.length ?? 0)
              : draft.uiSchema.root.length,
            placement: containerId ? 'INSIDE' : 'AFTER',
          })
          return
        }
        const targetLoc = locateInTree(draft.uiSchema.root, overId)
        if (targetLoc) {
          moveDesignerNode(draft, activeData.nodeId, {
            containerId: targetLoc.containerId,
            slotCode: targetLoc.slotCode,
            index: placement === 'AFTER' ? targetLoc.index + 1 : targetLoc.index,
            placement,
          })
        }
      })
    }
  }

  const handleLocateDiagnostic = (diag: DesignerDiagnostic) => {
    setDiagnosticsOpen(false)
    // 递归搜索主表单及全部弹窗/抽屉模块中的节点
    const found = findDiagnosticNode(document, diag)
    if (!found) return
    if (found.overlayCode !== activeOverlayCode) {
      setActiveOverlayCode(found.overlayCode)
    }
    engine.setSelectedNodeId(found.nodeId)
    const scrollToNode = () => {
      const dom = window.document.querySelector(`[data-dxf-canvas-node="${found.nodeId}"]`)
      dom?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'center',
      })
    }
    if (found.overlayCode !== activeOverlayCode && typeof window !== 'undefined') {
      window.requestAnimationFrame(scrollToNode)
    } else {
      scrollToNode()
    }
  }

  return (
    <div
      data-slot="form-designer"
      className="dxf:flex dxf:h-full dxf:w-full dxf:flex-col dxf:overflow-hidden dxf:bg-background dxf:text-foreground"
    >
      {/* 顶栏（全屏设计器连成一块，不拆卡片，遵循 R-20/R-21/UI-50） */}
      <header
        data-slot="designer-header"
        className="dxf:flex dxf:h-12 dxf:shrink-0 dxf:items-center dxf:justify-between dxf:gap-3 dxf:border-b dxf:border-border dxf:bg-background dxf:px-3"
      >
        {headerLeading ? (
          <div data-dxf-host-slot="" className="dxf:flex dxf:min-w-0 dxf:items-center dxf:gap-2">
            {headerLeading({ documentName: document.name, dirty: snapshot.dirty })}
          </div>
        ) : (
          <div className="dxf:flex dxf:min-w-0 dxf:items-center dxf:gap-2">
            <span className="dxf:truncate dxf:text-body dxf:font-semibold">
              {document.name || messages.unnamedForm}
            </span>
            {snapshot.dirty ? <Badge variant="warning">{messages.unsaved}</Badge> : null}
          </div>
        )}

        {/* 中央视口与辅助工具 */}
        <div className="dxf:flex dxf:items-center dxf:gap-2">
          <Select
            value={preferences.viewport}
            onValueChange={(next) =>
              updatePreferences((prev) => ({
                ...prev,
                viewport: next as DesignerCanvasViewportPreset,
              }))
            }
          >
            <SelectTrigger className="dxf:h-8 dxf:w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {VIEWPORT_PRESETS.map((preset) => (
                  <SelectItem key={preset} value={preset}>
                    {formatViewportLabel(preset, messages)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <FormTooltip side="bottom" content={messages.toggleGrid}>
            <Button
              variant={preferences.gridVisible ? 'outline' : 'ghost'}
              size="icon"
              aria-label={messages.toggleGrid}
              aria-pressed={preferences.gridVisible}
              className={
                preferences.gridVisible
                  ? 'dxf:border-primary/40 dxf:bg-selected dxf:text-primary dxf:hover:bg-selected/80'
                  : undefined
              }
              onClick={() =>
                updatePreferences((prev) => ({ ...prev, gridVisible: !prev.gridVisible }))
              }
            >
              <FormIcon icon="ri:grid-line" />
            </Button>
          </FormTooltip>
        </div>

        {/* 右侧操作：撤销、重做、诊断、预览、保存 */}
        <div className="dxf:flex dxf:shrink-0 dxf:items-center dxf:gap-1.5">
          <FormTooltip side="bottom" content={`${messages.undo} (⌘/Ctrl+Z)`}>
            <span className="dxf:inline-flex">
              <Button
                variant="ghost"
                size="icon"
                disabled={!snapshot.canUndo}
                aria-label={messages.undo}
                onClick={() => engine.undo()}
              >
                <FormIcon icon="ri:arrow-go-back-line" />
              </Button>
            </span>
          </FormTooltip>
          <FormTooltip side="bottom" content={`${messages.redo} (⇧⌘Z / Ctrl+Y)`}>
            <span className="dxf:inline-flex">
              <Button
                variant="ghost"
                size="icon"
                disabled={!snapshot.canRedo}
                aria-label={messages.redo}
                onClick={() => engine.redo()}
              >
                <FormIcon icon="ri:arrow-go-forward-line" />
              </Button>
            </span>
          </FormTooltip>

          <Button
            variant="outline"
            onClick={() => setDiagnosticsOpen(true)}
            className="dxf:gap-1.5"
          >
            <FormIcon
              icon={errorCount > 0 ? 'ri:error-warning-line' : 'ri:checkbox-circle-line'}
              slot="inline-start"
              className={
                errorCount > 0
                  ? 'dxf:text-danger'
                  : warningCount > 0
                    ? 'dxf:text-warning'
                    : 'dxf:text-success'
              }
            />
            <span>{messages.diagnostics}</span>
            {errorCount + warningCount > 0 ? (
              <Badge variant={errorCount > 0 ? 'danger' : 'warning'}>
                {errorCount + warningCount}
              </Badge>
            ) : null}
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              setPreviewDevice(viewportInfo.device)
              setPreviewOpen(true)
            }}
          >
            <FormIcon icon="ri:eye-line" slot="inline-start" />
            {messages.preview}
          </Button>

          {onSaveRequest ? (
            <Button loading={saving} onClick={() => onSaveRequest(document)}>
              <FormIcon icon="ri:save-line" slot="inline-start" />
              {messages.save}
            </Button>
          ) : null}
        </div>
      </header>

      {/* 主工作区：左组件/大纲 + 中画布 + 右属性检查器，各区独立滚动 */}
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragMove={handleDragMove}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="dxf:flex dxf:min-h-0 dxf:flex-1 dxf:overflow-hidden">
          <aside className="dxf:flex dxf:w-72 dxf:shrink-0 dxf:flex-col dxf:overflow-hidden dxf:border-r dxf:border-border dxf:bg-background">
            <Tabs defaultValue="palette" className="dxf:flex dxf:h-full dxf:flex-col dxf:gap-0">
              <div className="dxf:border-b dxf:border-border dxf:px-3 dxf:py-2">
                <TabsList className="dxf:w-full">
                  <TabsTrigger value="palette" className="dxf:flex-1">
                    {messages.paletteTitle}
                  </TabsTrigger>
                  <TabsTrigger value="outline" className="dxf:flex-1">
                    {messages.outlineAndModulesTab}
                  </TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="palette" className="dxf:min-h-0 dxf:flex-1 dxf:overflow-hidden">
                <DesignerPalette catalogs={catalogs} onInsertComponent={handleInsertComponent} />
              </TabsContent>
              <TabsContent value="outline" className="dxf:min-h-0 dxf:flex-1 dxf:overflow-hidden">
                <DesignerOutlinePanel
                  document={document}
                  selectedNodeId={snapshot.selectedNodeId}
                  activeOverlayCode={activeOverlayCode}
                  onSelectNode={(nodeId) => engine.setSelectedNodeId(nodeId)}
                  onSelectOverlay={setActiveOverlayCode}
                  onCreateOverlay={(kind) => {
                    let createdCode = ''
                    engine.execute((draft) => {
                      const overlay = createDesignerOverlayModule(draft, kind)
                      draft.uiSchema.overlays.push(overlay)
                      createdCode = overlay.code
                    })
                    if (createdCode) setActiveOverlayCode(createdCode)
                  }}
                  onRemoveOverlay={(code) => {
                    engine.execute((draft) => {
                      draft.uiSchema.overlays = draft.uiSchema.overlays.filter(
                        (item) => item.code !== code,
                      )
                    })
                    if (activeOverlayCode === code) setActiveOverlayCode('')
                  }}
                />
              </TabsContent>
            </Tabs>
          </aside>

          <DesignerCanvas
            document={document}
            nodes={activeNodes}
            selectedNodeId={snapshot.selectedNodeId}
            device={viewportInfo.device}
            canvasWidth={viewportInfo.width}
            gridVisible={preferences.gridVisible}
            overDropId={overDropId}
            dropPlacement={dropPlacement}
            isDraggingActive={activeDrag !== null}
            onSelectNode={(nodeId) => engine.setSelectedNodeId(nodeId)}
            onDuplicateNode={handleDuplicateNode}
            onDeleteNode={handleDeleteNode}
            onMoveNodeStep={handleMoveNodeStep}
          />

          <aside className="dxf:flex dxf:w-80 dxf:shrink-0 dxf:flex-col dxf:overflow-hidden dxf:border-l dxf:border-border dxf:bg-background">
            <DesignerInspector
              document={document}
              selectedNodeId={snapshot.selectedNodeId}
              onMutate={mutateDocument}
            />
          </aside>
        </div>

        <DragOverlay dropAnimation={dropAnimation}>
          {activeDragPreview ? (
            <div className="dxf:pointer-events-none dxf:flex dxf:w-64 dxf:max-w-[80vw] dxf:cursor-grabbing dxf:items-center dxf:gap-2.5 dxf:rounded-control dxf:border dxf:border-primary dxf:bg-background/95 dxf:px-3 dxf:py-2 dxf:shadow-popover dxf:ring-2 dxf:ring-primary/20">
              <FormIcon
                icon={activeDragPreview.icon}
                className="dxf:size-4 dxf:shrink-0 dxf:text-primary"
              />
              <span className="dxf:min-w-0 dxf:flex-1 dxf:truncate dxf:text-body dxf:font-medium dxf:text-foreground">
                {activeDragPreview.title}
              </span>
              {activeDragPreview.span !== null ? (
                <span className="dxf:shrink-0 dxf:font-mono dxf:text-[11px] dxf:text-muted-foreground">
                  {activeDragPreview.span}/24
                </span>
              ) : (
                <Badge
                  variant="default"
                  className="dxf:shrink-0 dxf:px-1.5 dxf:py-0 dxf:text-[11px]"
                >
                  {activeDragPreview.badge}
                </Badge>
              )}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* 诊断弹窗 */}
      <Dialog open={diagnosticsOpen} onOpenChange={setDiagnosticsOpen}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{messages.diagnostics}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DesignerDiagnosticsList
              diagnostics={diagnostics}
              onLocatePath={handleLocateDiagnostic}
            />
          </DialogBody>
        </DialogContent>
      </Dialog>

      {/* 运行态预览弹窗 */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent size="xl">
          <DialogHeader>
            <div className="dxf:flex dxf:items-center dxf:justify-between dxf:gap-3">
              <DialogTitle>
                {formatFormMessage(messages.runtimePreviewTitle, {
                  name: document.name || messages.unnamedForm,
                })}
              </DialogTitle>
              <div className="dxf:flex dxf:items-center dxf:gap-2">
                <Select
                  value={previewMode}
                  onValueChange={(next) =>
                    setPreviewMode(next as Exclude<DesignerRuntimeMode, 'DESIGN'>)
                  }
                >
                  <SelectTrigger className="dxf:h-7 dxf:w-28 dxf:text-caption">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="CREATE">{messages.modeCreate}</SelectItem>
                      <SelectItem value="EDIT">{messages.modeEdit}</SelectItem>
                      <SelectItem value="READ_ONLY">{messages.modeReadOnly}</SelectItem>
                      <SelectItem value="DETAIL">{messages.modeDetail}</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  variant={previewDevice === 'desktop' ? 'default' : 'outline'}
                  onClick={() => setPreviewDevice('desktop')}
                >
                  <FormIcon icon="ri:computer-line" slot="inline-start" />
                  {messages.desktop}
                </Button>
                <Button
                  size="sm"
                  variant={previewDevice === 'mobile' ? 'default' : 'outline'}
                  onClick={() => setPreviewDevice('mobile')}
                >
                  <FormIcon icon="ri:smartphone-line" slot="inline-start" />
                  {messages.mobile}
                </Button>
              </div>
            </div>
          </DialogHeader>
          <DialogBody className="dxf:flex dxf:justify-center dxf:bg-inset">
            <div
              style={{ width: previewDevice === 'mobile' ? '390px' : '100%' }}
              className="dxf:h-fit dxf:max-w-full dxf:rounded-card dxf:border dxf:border-border dxf:bg-background dxf:p-5"
            >
              <FormRenderer
                document={document}
                mode={previewMode}
                device={previewDevice}
                adapters={adapters}
                pickerProviders={pickerProviders}
                adapterContext={adapterContext}
                timeZone={timeZone}
                locale={locale}
                showToolbar
              />
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function locateInTree(
  nodes: DesignerLayoutNode[],
  targetId: string,
  containerId: string | null = null,
  slotCode = 'root',
):
  | {
      node: DesignerLayoutNode
      collection: DesignerLayoutNode[]
      index: number
      containerId: string | null
      slotCode: string
    }
  | undefined {
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i]!
    if (node.id === targetId) {
      return { node, collection: nodes, index: i, containerId, slotCode }
    }
    if (node.nodeType === 'CONTAINER') {
      for (const slot of node.slots) {
        const found = locateInTree(slot.children, targetId, node.id, slot.slotCode)
        if (found) return found
      }
    }
  }
  return undefined
}

function findSlotChildren(
  nodes: DesignerLayoutNode[],
  containerId: string,
  slotCode: string,
): DesignerLayoutNode[] | undefined {
  for (const node of nodes) {
    if (node.nodeType !== 'CONTAINER') continue
    if (node.id === containerId) {
      return node.slots.find((slot) => slot.slotCode === slotCode)?.children
    }
    for (const slot of node.slots) {
      const found = findSlotChildren(slot.children, containerId, slotCode)
      if (found) return found
    }
  }
  return undefined
}

function removeFromList(nodes: DesignerLayoutNode[], targetId: string): boolean {
  const idx = nodes.findIndex((n) => n.id === targetId)
  if (idx !== -1) {
    nodes.splice(idx, 1)
    return true
  }
  for (const node of nodes) {
    if (node.nodeType === 'CONTAINER') {
      for (const slot of node.slots) {
        if (removeFromList(slot.children, targetId)) return true
      }
    }
  }
  return false
}

function insertIntoNodeTree(
  root: DesignerLayoutNode[],
  created: DesignerLayoutNode,
  overId: string,
  overData: { containerId?: string | null; slotCode?: string; nodeId?: string } | undefined,
  placement: 'BEFORE' | 'AFTER' = 'BEFORE',
): void {
  if (overId.startsWith('drop:')) {
    const containerId = overData?.containerId ?? null
    const slotCode = overData?.slotCode ?? 'root'
    const targetList = containerId ? findSlotChildren(root, containerId, slotCode) : root
    ;(targetList ?? root).push(created)
    return
  }
  const targetLoc = locateInTree(root, overId)
  if (targetLoc) {
    targetLoc.collection.splice(
      placement === 'AFTER' ? targetLoc.index + 1 : targetLoc.index,
      0,
      created,
    )
  } else {
    root.push(created)
  }
}

function moveInNodeTree(
  root: DesignerLayoutNode[],
  sourceNodeId: string,
  overId: string,
  overData: { containerId?: string | null; slotCode?: string; nodeId?: string } | undefined,
  placement: 'BEFORE' | 'AFTER' = 'BEFORE',
): void {
  const sourceLoc = locateInTree(root, sourceNodeId)
  if (!sourceLoc) return
  const sourceNode = sourceLoc.node
  // 禁止将容器拖入自身或自身后代
  if (sourceNode.nodeType === 'CONTAINER') {
    const targetCheckId = overId.startsWith('drop:') ? (overData?.containerId ?? '') : overId
    if (
      targetCheckId &&
      (targetCheckId === sourceNode.id || locateInTree([sourceNode], targetCheckId))
    ) {
      return
    }
  }
  sourceLoc.collection.splice(sourceLoc.index, 1)
  insertIntoNodeTree(root, sourceNode, overId, overData, placement)
}

function findDiagnosticNode(
  document: DesignerDocument,
  diag: DesignerDiagnostic,
): { nodeId: string; overlayCode: string } | undefined {
  const fieldKeyById = new Map(document.dataSchema.fields.map((field) => [field.id, field.key]))
  const matches = (node: DesignerLayoutNode): boolean => {
    if (diag.path.includes(node.id)) return true
    if (node.nodeType === 'FIELD') {
      const key = fieldKeyById.get(node.fieldId)
      if (diag.path.includes(node.fieldId) || (key && diag.path.includes(key))) return true
    }
    return false
  }
  const search = (nodes: readonly DesignerLayoutNode[]): string | undefined => {
    for (const node of nodes) {
      if (matches(node)) return node.id
      if (node.nodeType === 'CONTAINER') {
        for (const slot of node.slots) {
          const found = search(slot.children)
          if (found) return found
        }
      }
    }
    return undefined
  }
  const inRoot = search(document.uiSchema.root)
  if (inRoot) return { nodeId: inRoot, overlayCode: '' }
  for (const overlay of document.uiSchema.overlays) {
    const inOverlay = search(overlay.root)
    if (inOverlay) return { nodeId: inOverlay, overlayCode: overlay.code }
  }
  return undefined
}

function findNodeByIdInList(
  nodes: readonly DesignerLayoutNode[],
  nodeId: string,
): DesignerLayoutNode | undefined {
  for (const node of nodes) {
    if (node.id === nodeId) return node
    if (node.nodeType === 'CONTAINER') {
      for (const slot of node.slots) {
        const found = findNodeByIdInList(slot.children, nodeId)
        if (found) return found
      }
    }
  }
  return undefined
}

function resolveTargetEntityCode(document: DesignerDocument, containerId: string | null): string {
  const rootCode = document.dataSchema.rootEntity.code
  if (!containerId) return rootCode
  const search = (
    nodes: readonly DesignerLayoutNode[],
    currentEntityCode: string,
  ): string | undefined => {
    for (const node of nodes) {
      if (node.nodeType !== 'CONTAINER') continue
      let nextEntityCode = currentEntityCode
      if (
        (node.componentType === 'row-subtable' || node.componentType === 'block-subtable') &&
        typeof node.configuration.relationCode === 'string'
      ) {
        const rel = document.dataSchema.relations.find(
          (item) => item.code === node.configuration.relationCode,
        )
        if (rel) {
          nextEntityCode = rel.childEntity.code
        }
      }
      if (node.id === containerId) return nextEntityCode
      for (const slot of node.slots) {
        const found = search(slot.children, nextEntityCode)
        if (found) return found
      }
    }
    return undefined
  }
  return search(document.uiSchema.root, rootCode) ?? rootCode
}
