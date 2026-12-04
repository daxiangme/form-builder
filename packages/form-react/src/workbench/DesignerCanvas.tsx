import { useMemo } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, type SortingStrategy } from '@dnd-kit/sortable'
import {
  findDesignerComponent,
  resolveDesignerContainerAppearance,
  type DesignerContainerNode,
  type DesignerDevice,
  type DesignerDocument,
  type DesignerField,
  type DesignerLayoutNode,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'
import { formatFormMessage } from '../lib/messages'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { FormTooltip } from '../ui/tooltip'
import { FieldControl } from '../controls/FieldControl'

/** 设计器画布属性。 */
export interface DesignerCanvasProps {
  /** 当前设计文档。 */
  document: DesignerDocument
  /** 当前渲染的根节点集合（主表单或当前弹层模块）。 */
  nodes: readonly DesignerLayoutNode[]
  /** 当前选中节点 ID。 */
  selectedNodeId: string
  /** 画布设备模式。 */
  device: DesignerDevice
  /** 可选固定画布宽度（px）；省略时自适应填满。 */
  canvasWidth?: number
  /** 是否显示栅格参考线。 */
  gridVisible: boolean
  /** 当前拖放悬停目标 ID。 */
  overDropId?: string | null
  /** 当前落点方向（目标节点之前或之后）。 */
  dropPlacement?: 'BEFORE' | 'AFTER'
  /** 是否正处于拖拽中。 */
  isDraggingActive?: boolean
  /** 选中节点回调。 */
  onSelectNode: (nodeId: string) => void
  /** 复制节点回调。 */
  onDuplicateNode: (nodeId: string) => void
  /** 删除节点回调。 */
  onDeleteNode: (nodeId: string) => void
  /** 同级移动节点回调（支持键盘 Alt+↑/↓ 与快捷按钮）。 */
  onMoveNodeStep: (nodeId: string, delta: -1 | 1) => void
}

/**
 * 设计器画布区域（支持 `@dnd-kit` 拖拽排序/嵌套、24 栅格、设备视口平滑宽度切换）。
 */
export function DesignerCanvas({
  document,
  nodes,
  selectedNodeId,
  device,
  canvasWidth,
  gridVisible,
  overDropId,
  dropPlacement = 'BEFORE',
  isDraggingActive = false,
  onSelectNode,
  onDuplicateNode,
  onDeleteNode,
  onMoveNodeStep,
}: DesignerCanvasProps) {
  const { messages } = useFormReactContext()
  const fieldById = useMemo(
    () => new Map(document.dataSchema.fields.map((field) => [field.id, field])),
    [document.dataSchema.fields],
  )
  const { setNodeRef: setRootDropRef, isOver: isRootOver } = useDroppable({
    id: 'drop:root:root',
    data: { containerId: null, slotCode: 'root' },
  })

  return (
    <div
      data-slot="designer-canvas-viewport"
      onClick={(event) => {
        if (event.target === event.currentTarget) onSelectNode('')
      }}
      className="dxf:flex dxf:h-full dxf:min-h-0 dxf:flex-1 dxf:justify-center dxf:overflow-auto dxf:bg-inset dxf:p-5"
    >
      <div
        ref={setRootDropRef}
        style={{
          width: canvasWidth ? `${canvasWidth}px` : '100%',
          maxWidth: '100%',
          transition: 'width var(--dx-form-duration-spatial) var(--dx-form-ease-standard)',
        }}
        className={cn(
          'dxf:relative dxf:min-h-[520px] dxf:h-fit dxf:rounded-card dxf:border dxf:border-border dxf:bg-background dxf:p-5 dxf:shadow-raised',
          isRootOver && 'dxf:ring-2 dxf:ring-primary/50',
        )}
      >
        {gridVisible ? (
          <div
            aria-hidden="true"
            className="dxf:pointer-events-none dxf:absolute dxf:inset-5 dxf:grid dxf:grid-cols-24 dxf:gap-x-(--dx-form-field-gap)"
          >
            {Array.from({ length: 24 }).map((_, idx) => (
              <div key={idx} className="dxf:h-full dxf:rounded-[2px] dxf:bg-primary/[0.06]" />
            ))}
          </div>
        ) : null}

        <div className="dxf:relative dxf:z-[1]">
          {nodes.length === 0 ? (
            <div className="dxf:flex dxf:min-h-[380px] dxf:flex-col dxf:items-center dxf:justify-center dxf:gap-2 dxf:rounded-control dxf:border dxf:border-dashed dxf:border-border dxf:p-8 dxf:text-center dxf:text-muted-foreground">
              <FormIcon icon="ri:layout-grid-line" className="dxf:size-8 dxf:opacity-50" />
              <span className="dxf:text-body">{messages.canvasEmpty}</span>
              <span className="dxf:text-caption">{messages.canvasEmptyHint}</span>
            </div>
          ) : (
            <>
              <CanvasNodeGrid
                document={document}
                nodes={nodes}
                fieldById={fieldById}
                selectedNodeId={selectedNodeId}
                device={device}
                overDropId={overDropId}
                dropPlacement={dropPlacement}
                onSelectNode={onSelectNode}
                onDuplicateNode={onDuplicateNode}
                onDeleteNode={onDeleteNode}
                onMoveNodeStep={onMoveNodeStep}
              />
              <CanvasTailDropZone isDraggingActive={isDraggingActive} overDropId={overDropId} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/** 24 栅格混合跨度画布禁用就地缩放位移，改由 DragOverlay + 插入线提示，彻底消除拉伸抖动。 */
const NOOP_SORTING_STRATEGY: SortingStrategy = () => null

function CanvasTailDropZone({
  isDraggingActive,
  overDropId,
}: {
  isDraggingActive: boolean
  overDropId?: string | null
}) {
  const { messages } = useFormReactContext()
  const { setNodeRef, isOver } = useDroppable({
    id: 'drop:root:tail',
    data: { containerId: null, slotCode: 'root' },
  })
  const active = isDraggingActive && (isOver || overDropId === 'drop:root:tail')

  return (
    <div
      ref={setNodeRef}
      data-slot="canvas-tail-drop-zone"
      className={cn(
        'dxf:relative dxf:mt-4 dxf:flex dxf:min-h-14 dxf:items-center dxf:justify-center dxf:rounded-control dxf:border dxf:text-caption dxf:transition-colors dxf:duration-(--dx-form-duration-feedback)',
        !isDraggingActive
          ? 'dxf:border-transparent'
          : active
            ? 'dxf:border-dashed dxf:border-primary dxf:bg-selected/35 dxf:text-primary'
            : 'dxf:border-dashed dxf:border-border dxf:bg-inset/40 dxf:text-muted-foreground',
      )}
    >
      {active ? (
        <div
          aria-hidden="true"
          className="dxf:pointer-events-none dxf:absolute dxf:inset-x-0 dxf:-top-2.5 dxf:z-20 dxf:flex dxf:items-center"
        >
          <span className="dxf:size-2 dxf:shrink-0 dxf:rounded-full dxf:bg-primary" />
          <span className="dxf:h-0.5 dxf:flex-1 dxf:bg-primary" />
          <span className="dxf:size-2 dxf:shrink-0 dxf:rounded-full dxf:bg-primary" />
        </div>
      ) : null}
      {isDraggingActive ? <span>{messages.dropZoneHint}</span> : null}
    </div>
  )
}

function CanvasNodeGrid({
  document,
  nodes,
  fieldById,
  selectedNodeId,
  device,
  overDropId,
  dropPlacement = 'BEFORE',
  onSelectNode,
  onDuplicateNode,
  onDeleteNode,
  onMoveNodeStep,
}: {
  document: DesignerDocument
  nodes: readonly DesignerLayoutNode[]
  fieldById: Map<string, DesignerField>
  selectedNodeId: string
  device: DesignerDevice
  overDropId?: string | null
  dropPlacement?: 'BEFORE' | 'AFTER'
  onSelectNode: (nodeId: string) => void
  onDuplicateNode: (nodeId: string) => void
  onDeleteNode: (nodeId: string) => void
  onMoveNodeStep: (nodeId: string, delta: -1 | 1) => void
}) {
  const ids = useMemo(() => nodes.map((node) => node.id), [nodes])
  return (
    <SortableContext items={ids} strategy={NOOP_SORTING_STRATEGY}>
      <div className="dxf:grid dxf:w-full dxf:grid-cols-24 dxf:gap-x-(--dx-form-field-gap) dxf:gap-y-4">
        {nodes.map((node) => (
          <SortableCanvasNode
            key={node.id}
            document={document}
            node={node}
            fieldById={fieldById}
            selectedNodeId={selectedNodeId}
            device={device}
            overDropId={overDropId}
            dropPlacement={dropPlacement}
            onSelectNode={onSelectNode}
            onDuplicateNode={onDuplicateNode}
            onDeleteNode={onDeleteNode}
            onMoveNodeStep={onMoveNodeStep}
          />
        ))}
      </div>
    </SortableContext>
  )
}

function SortableCanvasNode({
  document,
  node,
  fieldById,
  selectedNodeId,
  device,
  overDropId,
  dropPlacement = 'BEFORE',
  onSelectNode,
  onDuplicateNode,
  onDeleteNode,
  onMoveNodeStep,
}: {
  document: DesignerDocument
  node: DesignerLayoutNode
  fieldById: Map<string, DesignerField>
  selectedNodeId: string
  device: DesignerDevice
  overDropId?: string | null
  dropPlacement?: 'BEFORE' | 'AFTER'
  onSelectNode: (nodeId: string) => void
  onDuplicateNode: (nodeId: string) => void
  onDeleteNode: (nodeId: string) => void
  onMoveNodeStep: (nodeId: string, delta: -1 | 1) => void
}) {
  const { messages } = useFormReactContext()
  const { attributes, listeners, setNodeRef, isDragging } = useSortable({
    id: node.id,
    data: { source: 'CANVAS', nodeId: node.id },
  })
  const selected = selectedNodeId === node.id
  const span = Math.max(
    1,
    Math.min(24, device === 'mobile' ? node.layout.mobile.span : node.layout.pc.span),
  )
  const field = node.nodeType === 'FIELD' ? fieldById.get(node.fieldId) : undefined
  const registration = findDesignerComponent(
    node.nodeType === 'FIELD' ? (field?.componentType ?? '') : node.componentType,
  )
  const isDropOver = overDropId === node.id && !isDragging
  const isFieldNode = node.nodeType === 'FIELD'

  return (
    <div
      ref={setNodeRef}
      data-dxf-canvas-node={node.id}
      tabIndex={0}
      aria-selected={selected}
      style={{
        gridColumn: `span ${span} / span ${span}`,
      }}
      onClick={(event) => {
        event.stopPropagation()
        onSelectNode(node.id)
      }}
      onKeyDown={(event) => {
        // 仅当焦点位于节点卡片自身时处理 Enter/Space 选中，避免拦截内部操作按钮的键盘事件
        if (event.target !== event.currentTarget) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          event.stopPropagation()
          onSelectNode(node.id)
        }
      }}
      onPointerDown={isFieldNode ? (event) => listeners?.onPointerDown?.(event) : undefined}
      className={cn(
        'dxf:group/node dxf:relative dxf:min-w-0 dxf:rounded-control dxf:border dxf:p-3 dxf:outline-none dxf:transition-colors dxf:duration-(--dx-form-duration-feedback) dxf:focus-visible:ring-2 dxf:focus-visible:ring-ring',
        isFieldNode && !isDragging && 'dxf:cursor-grab',
        isDragging
          ? 'dxf:border-dashed dxf:border-primary/60 dxf:bg-selected/20'
          : selected
            ? 'dxf:z-[2] dxf:border-primary dxf:bg-selected/25 dxf:ring-1 dxf:ring-primary'
            : 'dxf:border-border/70 dxf:bg-background dxf:hover:z-[2] dxf:hover:border-primary/45',
        isDropOver && 'dxf:border-primary/50',
      )}
    >
      {/* 拖拽目标插入提示线（上半区显示在顶部，下半区显示在底部） */}
      {isDropOver ? (
        <div
          aria-hidden="true"
          className={cn(
            'dxf:pointer-events-none dxf:absolute dxf:inset-x-0 dxf:z-20 dxf:flex dxf:items-center',
            dropPlacement === 'AFTER' ? 'dxf:-bottom-2.5' : 'dxf:-top-2.5',
          )}
        >
          <span className="dxf:size-2 dxf:shrink-0 dxf:rounded-full dxf:bg-primary" />
          <span className="dxf:h-0.5 dxf:flex-1 dxf:bg-primary" />
          <span className="dxf:size-2 dxf:shrink-0 dxf:rounded-full dxf:bg-primary" />
        </div>
      ) : null}

      {/* 节点悬浮/选中浮动操作条（不占用未选中时的垂直高度） */}
      {!isDragging ? (
        <div
          className={cn(
            'dxf:pointer-events-none dxf:absolute dxf:inset-x-2 dxf:-top-3 dxf:z-10 dxf:flex dxf:items-center dxf:justify-between dxf:gap-1 dxf:text-caption dxf:transition-opacity dxf:duration-(--dx-form-duration-feedback)',
            selected
              ? 'dxf:opacity-100'
              : 'dxf:opacity-0 dxf:group-hover/node:opacity-100 dxf:group-focus-within/node:opacity-100',
          )}
        >
          <div className="dxf:pointer-events-auto dxf:flex dxf:items-center dxf:gap-1 dxf:rounded-full dxf:border dxf:border-border dxf:bg-background dxf:px-1.5 dxf:py-0.5 dxf:shadow-raised">
            <FormTooltip
              content={formatFormMessage(messages.canvasDragSortLabel, {
                name: field?.label ?? registration?.name ?? node.id,
              })}
            >
              <button
                type="button"
                aria-label={formatFormMessage(messages.canvasDragSortLabel, {
                  name: field?.label ?? registration?.name ?? node.id,
                })}
                className="dxf:inline-flex dxf:size-4 dxf:cursor-grab dxf:items-center dxf:justify-center dxf:rounded dxf:text-muted-foreground dxf:outline-none dxf:hover:bg-hover dxf:hover:text-foreground dxf:focus-visible:ring-2 dxf:focus-visible:ring-ring"
                {...listeners}
                {...attributes}
                onPointerDown={(event) => {
                  event.stopPropagation()
                  listeners?.onPointerDown?.(event)
                }}
              >
                <FormIcon icon="ri:draggable" className="dxf:size-3.5" />
              </button>
            </FormTooltip>
            <Badge
              variant={selected ? 'default' : 'secondary'}
              className="dxf:px-1.5 dxf:py-0 dxf:text-[11px]"
            >
              {registration?.name ??
                (node.nodeType === 'FIELD' ? field?.componentType : node.componentType)}
            </Badge>
            <span className="dxf:pr-0.5 dxf:font-mono dxf:text-[11px] dxf:text-muted-foreground">
              {span}/24
            </span>
          </div>
          <div
            className="dxf:pointer-events-auto dxf:flex dxf:items-center dxf:gap-0.5 dxf:rounded-full dxf:border dxf:border-border dxf:bg-background dxf:px-1 dxf:py-0.5 dxf:shadow-raised"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <FormTooltip content={messages.moveUp}>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={messages.moveUp}
                className="dxf:size-5 dxf:rounded-full"
                onClick={() => onMoveNodeStep(node.id, -1)}
              >
                <FormIcon icon="ri:arrow-up-s-line" className="dxf:size-3.5" />
              </Button>
            </FormTooltip>
            <FormTooltip content={messages.moveDown}>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={messages.moveDown}
                className="dxf:size-5 dxf:rounded-full"
                onClick={() => onMoveNodeStep(node.id, 1)}
              >
                <FormIcon icon="ri:arrow-down-s-line" className="dxf:size-3.5" />
              </Button>
            </FormTooltip>
            <FormTooltip content={messages.duplicateNode}>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={messages.duplicateNode}
                className="dxf:size-5 dxf:rounded-full"
                onClick={() => onDuplicateNode(node.id)}
              >
                <FormIcon icon="ri:file-copy-line" className="dxf:size-3.5" />
              </Button>
            </FormTooltip>
            <FormTooltip content={messages.deleteNode}>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={messages.deleteNode}
                className="dxf:size-5 dxf:rounded-full dxf:text-danger dxf:hover:bg-danger/10"
                onClick={() => onDeleteNode(node.id)}
              >
                <FormIcon icon="ri:delete-bin-line" className="dxf:size-3.5" />
              </Button>
            </FormTooltip>
          </div>
        </div>
      ) : null}

      {/* 节点主体渲染 */}
      <div className={cn(isDragging && 'dxf:opacity-30')}>
        {node.nodeType === 'FIELD' && field ? (
          <div className="dxf:pointer-events-none dxf:flex dxf:flex-col dxf:gap-1.5">
            <div className="dxf:flex dxf:items-center dxf:gap-1 dxf:text-caption dxf:font-medium dxf:text-foreground">
              {field.required ? <span className="dxf:text-danger">*</span> : null}
              <span>{field.label}</span>
              <code className="dxf:ml-auto dxf:font-mono dxf:text-[11px] dxf:text-muted-foreground">
                {field.key}
              </code>
            </div>
            <FieldControl
              field={field}
              value={field.defaultValue}
              mode="DESIGN"
              onChange={() => undefined}
            />
          </div>
        ) : node.nodeType === 'CONTAINER' ? (
          <CanvasContainerBody
            document={document}
            container={node}
            fieldById={fieldById}
            selectedNodeId={selectedNodeId}
            device={device}
            overDropId={overDropId}
            dropPlacement={dropPlacement}
            onSelectNode={onSelectNode}
            onDuplicateNode={onDuplicateNode}
            onDeleteNode={onDeleteNode}
            onMoveNodeStep={onMoveNodeStep}
          />
        ) : null}
      </div>
    </div>
  )
}

function CanvasContainerBody({
  document,
  container,
  fieldById,
  selectedNodeId,
  device,
  overDropId,
  dropPlacement = 'BEFORE',
  onSelectNode,
  onDuplicateNode,
  onDeleteNode,
  onMoveNodeStep,
}: {
  document: DesignerDocument
  container: DesignerContainerNode
  fieldById: Map<string, DesignerField>
  selectedNodeId: string
  device: DesignerDevice
  overDropId?: string | null
  dropPlacement?: 'BEFORE' | 'AFTER'
  onSelectNode: (nodeId: string) => void
  onDuplicateNode: (nodeId: string) => void
  onDeleteNode: (nodeId: string) => void
  onMoveNodeStep: (nodeId: string, delta: -1 | 1) => void
}) {
  const { messages } = useFormReactContext()
  if (container.componentType === 'title') {
    return (
      <h3 className="dxf:m-0 dxf:text-title dxf:font-semibold">
        {String(
          container.configuration.text ??
            container.configuration.title ??
            messages.defaultHeadingText,
        )}
      </h3>
    )
  }
  if (container.componentType === 'divider') {
    return (
      <div className="dxf:flex dxf:items-center dxf:gap-2 dxf:py-2">
        <div className="dxf:h-px dxf:flex-1 dxf:bg-border" />
        {container.configuration.text ? (
          <span className="dxf:text-caption dxf:text-muted-foreground">
            {String(container.configuration.text)}
          </span>
        ) : null}
        <div className="dxf:h-px dxf:flex-1 dxf:bg-border" />
      </div>
    )
  }
  if (container.componentType === 'alert') {
    const alertTone = String(
      container.configuration.type ?? container.configuration.alertType ?? 'info',
    ).toLowerCase()
    const toneClass =
      alertTone === 'error'
        ? 'dxf:border-danger/30 dxf:bg-danger/10 dxf:text-danger'
        : alertTone === 'warning'
          ? 'dxf:border-warning/30 dxf:bg-warning/10 dxf:text-warning'
          : alertTone === 'success'
            ? 'dxf:border-success/30 dxf:bg-success/10 dxf:text-success'
            : 'dxf:border-info/30 dxf:bg-info/10 dxf:text-info'
    return (
      <div
        className={cn(
          'dxf:rounded-control dxf:border dxf:px-3 dxf:py-2 dxf:text-caption',
          toneClass,
        )}
      >
        {String(container.configuration.title ?? messages.defaultAlertTitle)}
      </div>
    )
  }
  if (container.componentType === 'button') {
    const buttonType = String(container.configuration.buttonType ?? 'primary').toLowerCase()
    const isPlain = container.configuration.plain === true
    const isRound = container.configuration.round === true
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
      <div className={cn('dxf:pointer-events-none dxf:flex', alignClass)}>
        <Button variant={variant} className={cn(isRound && 'dxf:rounded-full')}>
          {String(
            container.configuration.text ??
              container.configuration.label ??
              messages.defaultButtonText,
          )}
        </Button>
      </div>
    )
  }
  if (container.componentType === 'iframe') {
    return (
      <div className="dxf:flex dxf:h-24 dxf:items-center dxf:justify-center dxf:rounded-control dxf:border dxf:border-dashed dxf:border-border dxf:bg-inset dxf:text-caption dxf:text-muted-foreground">
        {formatFormMessage(messages.canvasIframePlaceholder, {
          code: String(container.configuration.resourceCode || messages.unconfigured),
        })}
      </div>
    )
  }

  if (container.componentType === 'row-subtable') {
    const slot = container.slots[0]
    const showIndex = container.configuration.showIndex !== false
    const showSummary = container.configuration.showSummary === true
    const summaryLabel = container.configuration.summaryMethod === 'AVG' ? '平均' : '合计'
    const allowCreate = container.configuration.allowCreate !== false
    const title =
      typeof container.configuration.title === 'string' && container.configuration.title
        ? container.configuration.title
        : messages.defaultRowSubtableTitle

    return (
      <RowSubtableDesignView
        containerId={container.id}
        slotCode={slot?.slotCode ?? 'content'}
        title={title}
        relationCode={
          typeof container.configuration.relationCode === 'string'
            ? container.configuration.relationCode
            : ''
        }
        showIndex={showIndex}
        showSummary={showSummary}
        summaryLabel={summaryLabel}
        allowCreate={allowCreate}
        nodes={slot?.children ?? []}
        fieldById={fieldById}
        selectedNodeId={selectedNodeId}
        overDropId={overDropId}
        onSelectNode={onSelectNode}
        onDuplicateNode={onDuplicateNode}
        onDeleteNode={onDeleteNode}
        onMoveNodeStep={onMoveNodeStep}
      />
    )
  }

  const appearance = resolveDesignerContainerAppearance(document.appearance, container)
  const title =
    typeof container.configuration.title === 'string' && container.configuration.title
      ? container.configuration.title
      : container.componentType === 'row-subtable'
        ? messages.defaultRowSubtableTitle
        : container.componentType === 'block-subtable'
          ? messages.defaultBlockSubtableTitle
          : messages.canvasGroupContainer

  return (
    <div
      className={cn(
        'dxf:flex dxf:flex-col dxf:gap-2 dxf:rounded-control dxf:p-3',
        appearance?.style === 'SHADOW'
          ? 'dxf:bg-surface dxf:shadow-raised'
          : 'dxf:border dxf:border-dashed dxf:border-border dxf:bg-inset/40',
      )}
    >
      <div className="dxf:flex dxf:items-center dxf:justify-between">
        <span className="dxf:text-body dxf:font-medium dxf:text-foreground">{title}</span>
        {container.configuration.relationCode ? (
          <Badge variant="outline" className="dxf:font-mono dxf:text-[11px]">
            {String(container.configuration.relationCode)}
          </Badge>
        ) : null}
      </div>
      {container.slots.map((slot) => (
        <ContainerSlotDropZone
          key={slot.id}
          containerId={container.id}
          slotCode={slot.slotCode}
          slotLabel={container.slots.length > 1 ? slot.label : undefined}
          document={document}
          nodes={slot.children}
          fieldById={fieldById}
          selectedNodeId={selectedNodeId}
          device={device}
          overDropId={overDropId}
          dropPlacement={dropPlacement}
          onSelectNode={onSelectNode}
          onDuplicateNode={onDuplicateNode}
          onDeleteNode={onDeleteNode}
          onMoveNodeStep={onMoveNodeStep}
        />
      ))}
    </div>
  )
}

function ContainerSlotDropZone({
  containerId,
  slotCode,
  slotLabel,
  document,
  nodes,
  fieldById,
  selectedNodeId,
  device,
  overDropId,
  dropPlacement = 'BEFORE',
  onSelectNode,
  onDuplicateNode,
  onDeleteNode,
  onMoveNodeStep,
}: {
  containerId: string
  slotCode: string
  slotLabel?: string
  document: DesignerDocument
  nodes: readonly DesignerLayoutNode[]
  fieldById: Map<string, DesignerField>
  selectedNodeId: string
  device: DesignerDevice
  overDropId?: string | null
  dropPlacement?: 'BEFORE' | 'AFTER'
  onSelectNode: (nodeId: string) => void
  onDuplicateNode: (nodeId: string) => void
  onDeleteNode: (nodeId: string) => void
  onMoveNodeStep: (nodeId: string, delta: -1 | 1) => void
}) {
  const { messages } = useFormReactContext()
  const dropId = `drop:${containerId}:${slotCode}`
  const { setNodeRef, isOver } = useDroppable({
    id: dropId,
    data: { containerId, slotCode },
  })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'dxf:min-h-14 dxf:rounded-control dxf:border dxf:border-dashed dxf:border-border/70 dxf:bg-background/70 dxf:p-2 dxf:transition-colors',
        isOver && 'dxf:border-primary dxf:bg-selected/30',
      )}
    >
      {slotLabel ? (
        <div className="dxf:mb-1.5 dxf:text-caption dxf:font-medium dxf:text-muted-foreground">
          {slotLabel}
        </div>
      ) : null}
      {nodes.length === 0 ? (
        <div className="dxf:py-3 dxf:text-center dxf:text-caption dxf:text-muted-foreground">
          {messages.dropZoneHint}
        </div>
      ) : (
        <CanvasNodeGrid
          document={document}
          nodes={nodes}
          fieldById={fieldById}
          selectedNodeId={selectedNodeId}
          device={device}
          overDropId={overDropId}
          dropPlacement={dropPlacement}
          onSelectNode={onSelectNode}
          onDuplicateNode={onDuplicateNode}
          onDeleteNode={onDeleteNode}
          onMoveNodeStep={onMoveNodeStep}
        />
      )}
    </div>
  )
}

function RowSubtableDesignView({
  containerId,
  slotCode,
  title,
  relationCode,
  showIndex,
  showSummary,
  summaryLabel,
  allowCreate,
  nodes,
  fieldById,
  selectedNodeId,
  overDropId,
  onSelectNode,
  onDuplicateNode,
  onDeleteNode,
  onMoveNodeStep,
}: {
  containerId: string
  slotCode: string
  title: string
  relationCode: string
  showIndex: boolean
  showSummary: boolean
  summaryLabel: string
  allowCreate: boolean
  nodes: readonly DesignerLayoutNode[]
  fieldById: Map<string, DesignerField>
  selectedNodeId: string
  overDropId?: string | null
  onSelectNode: (nodeId: string) => void
  onDuplicateNode: (nodeId: string) => void
  onDeleteNode: (nodeId: string) => void
  onMoveNodeStep: (nodeId: string, delta: -1 | 1) => void
}) {
  const { messages } = useFormReactContext()
  const dropId = `drop:${containerId}:${slotCode}`
  const { setNodeRef, isOver } = useDroppable({
    id: dropId,
    data: { containerId, slotCode },
  })
  const ids = useMemo(() => nodes.map((node) => node.id), [nodes])
  const isDropActive = isOver || overDropId === dropId

  return (
    <div data-slot="row-subtable-design" className="dxf:flex dxf:flex-col dxf:gap-2">
      <div className="dxf:flex dxf:items-center dxf:justify-between dxf:gap-2">
        <div className="dxf:flex dxf:items-center dxf:gap-2">
          <FormIcon icon="ri:table-line" className="dxf:size-4 dxf:text-primary" />
          <span className="dxf:text-body dxf:font-medium dxf:text-foreground">{title}</span>
          <span className="dxf:text-caption dxf:text-muted-foreground">{nodes.length} 列</span>
          {relationCode ? (
            <Badge variant="outline" className="dxf:font-mono dxf:text-[11px]">
              {relationCode}
            </Badge>
          ) : null}
        </div>
        {allowCreate ? (
          <span className="dxf:inline-flex dxf:items-center dxf:gap-1 dxf:rounded-control dxf:border dxf:border-border dxf:bg-background dxf:px-2 dxf:py-0.5 dxf:text-caption dxf:text-muted-foreground">
            <FormIcon icon="ri:add-line" className="dxf:size-3.5" />
            {messages.add}
          </span>
        ) : null}
      </div>

      <div
        ref={setNodeRef}
        className={cn(
          'dxf:overflow-x-auto dxf:rounded-control dxf:border dxf:bg-background dxf:transition-colors',
          isDropActive ? 'dxf:border-primary dxf:ring-2 dxf:ring-primary/25' : 'dxf:border-border',
        )}
      >
        {nodes.length === 0 ? (
          <div className="dxf:flex dxf:flex-col">
            <div className="dxf:flex dxf:items-center dxf:border-b dxf:border-border dxf:bg-inset dxf:text-caption dxf:font-medium dxf:text-muted-foreground">
              {showIndex ? (
                <div className="dxf:w-12 dxf:shrink-0 dxf:border-r dxf:border-border dxf:px-2 dxf:py-2 dxf:text-center">
                  #
                </div>
              ) : null}
              <div className="dxf:flex-1 dxf:px-3 dxf:py-2">{messages.dropZoneHint}</div>
              <div className="dxf:w-20 dxf:shrink-0 dxf:border-l dxf:border-border dxf:px-2 dxf:py-2 dxf:text-center">
                {messages.actionsColumn}
              </div>
            </div>
            <div className="dxf:py-6 dxf:text-center dxf:text-caption dxf:text-muted-foreground">
              拖入左侧组件作为数据表格列（支持自定义列宽、合计行与虚拟滚动）
            </div>
          </div>
        ) : (
          <SortableContext items={ids} strategy={NOOP_SORTING_STRATEGY}>
            <div className="dxf:flex dxf:w-max dxf:min-w-full dxf:items-stretch">
              {showIndex ? (
                <div className="dxf:flex dxf:w-12 dxf:shrink-0 dxf:flex-col dxf:border-r dxf:border-border">
                  <div className="dxf:flex dxf:h-9 dxf:items-center dxf:justify-center dxf:border-b dxf:border-border dxf:bg-inset dxf:text-caption dxf:font-medium dxf:text-muted-foreground">
                    #
                  </div>
                  <div className="dxf:flex dxf:min-h-[54px] dxf:flex-1 dxf:items-center dxf:justify-center dxf:text-caption dxf:text-muted-foreground">
                    1
                  </div>
                  {showSummary ? (
                    <div className="dxf:flex dxf:h-8 dxf:items-center dxf:justify-center dxf:border-t dxf:border-border dxf:bg-inset dxf:text-caption dxf:font-medium dxf:text-foreground">
                      {summaryLabel}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {nodes.map((childNode) => (
                <RowSubtableDesignColumn
                  key={childNode.id}
                  node={childNode}
                  field={
                    childNode.nodeType === 'FIELD' ? fieldById.get(childNode.fieldId) : undefined
                  }
                  selected={selectedNodeId === childNode.id}
                  isDropOver={overDropId === childNode.id}
                  showSummary={showSummary}
                  onSelect={() => onSelectNode(childNode.id)}
                  onMoveStep={(delta) => onMoveNodeStep(childNode.id, delta)}
                  onDuplicate={() => onDuplicateNode(childNode.id)}
                  onDelete={() => onDeleteNode(childNode.id)}
                />
              ))}

              <div className="dxf:flex dxf:w-24 dxf:shrink-0 dxf:flex-col dxf:border-l dxf:border-border">
                <div className="dxf:flex dxf:h-9 dxf:items-center dxf:justify-center dxf:border-b dxf:border-border dxf:bg-inset dxf:text-caption dxf:font-medium dxf:text-muted-foreground">
                  {messages.actionsColumn}
                </div>
                <div className="dxf:flex dxf:min-h-[54px] dxf:flex-1 dxf:items-center dxf:justify-center dxf:gap-1.5 dxf:text-caption dxf:text-muted-foreground">
                  <span>{messages.copy}</span>
                  <span className="dxf:text-danger/70">{messages.delete}</span>
                </div>
                {showSummary ? (
                  <div className="dxf:h-8 dxf:border-t dxf:border-border dxf:bg-inset" />
                ) : null}
              </div>
            </div>
          </SortableContext>
        )}
      </div>
    </div>
  )
}

function RowSubtableDesignColumn({
  node,
  field,
  selected,
  isDropOver,
  showSummary,
  onSelect,
  onMoveStep,
  onDuplicate,
  onDelete,
}: {
  node: DesignerLayoutNode
  field?: DesignerField
  selected: boolean
  isDropOver: boolean
  showSummary: boolean
  onSelect: () => void
  onMoveStep: (delta: -1 | 1) => void
  onDuplicate: () => void
  onDelete: () => void
}) {
  const { messages } = useFormReactContext()
  const { attributes, listeners, setNodeRef, isDragging } = useSortable({
    id: node.id,
    data: { source: 'CANVAS', nodeId: node.id },
  })
  const rawWidth = field?.configuration.columnWidth
  const customWidth =
    typeof rawWidth === 'number' && Number.isFinite(rawWidth) && rawWidth >= 80
      ? Math.min(800, Math.round(rawWidth))
      : undefined
  const isNumeric = field?.componentType === 'number' || field?.semanticType === 'NUMBER'

  return (
    <div
      ref={setNodeRef}
      data-dxf-canvas-node={node.id}
      tabIndex={0}
      aria-selected={selected}
      style={customWidth ? { width: `${customWidth}px` } : undefined}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
      onKeyDown={(event) => {
        // 仅当焦点位于子表列卡片自身时响应 Enter/Space 选中，拖拽手柄与列操作按钮独立响应键盘
        if (event.target !== event.currentTarget) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          event.stopPropagation()
          onSelect()
        }
      }}
      onPointerDown={(event) => listeners?.onPointerDown?.(event)}
      className={cn(
        'dxf:group/col dxf:relative dxf:flex dxf:cursor-grab dxf:flex-col dxf:border-r dxf:border-border dxf:outline-none dxf:transition-colors dxf:focus-visible:ring-2 dxf:focus-visible:ring-ring dxf:focus-visible:ring-inset',
        !customWidth && 'dxf:min-w-[180px] dxf:flex-1',
        selected && 'dxf:z-[2] dxf:bg-selected/25 dxf:ring-2 dxf:ring-primary dxf:ring-inset',
        isDragging && 'dxf:opacity-35',
        isDropOver && !isDragging && 'dxf:border-l-2 dxf:border-l-primary',
      )}
    >
      <div className="dxf:flex dxf:h-9 dxf:items-center dxf:justify-between dxf:gap-1.5 dxf:border-b dxf:border-border dxf:bg-inset dxf:px-2.5 dxf:text-caption">
        <span className="dxf:flex dxf:min-w-0 dxf:items-center dxf:gap-1 dxf:font-medium dxf:text-foreground">
          {field?.required ? <span className="dxf:text-danger">*</span> : null}
          <span className="dxf:truncate">{field?.label ?? node.id}</span>
        </span>
        <div
          className={cn(
            'dxf:flex dxf:shrink-0 dxf:items-center dxf:gap-0.5 dxf:transition-opacity',
            selected
              ? 'dxf:opacity-100'
              : 'dxf:opacity-0 dxf:group-hover/col:opacity-100 dxf:group-focus-within/col:opacity-100',
          )}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <FormTooltip
            content={formatFormMessage(messages.canvasDragSortLabel, {
              name: field?.label ?? node.id,
            })}
          >
            <button
              type="button"
              aria-label={formatFormMessage(messages.canvasDragSortLabel, {
                name: field?.label ?? node.id,
              })}
              className="dxf:inline-flex dxf:size-5 dxf:cursor-grab dxf:items-center dxf:justify-center dxf:rounded dxf:text-muted-foreground dxf:outline-none dxf:hover:bg-hover dxf:hover:text-foreground dxf:focus-visible:ring-2 dxf:focus-visible:ring-ring"
              {...listeners}
              {...attributes}
              onPointerDown={(event) => {
                event.stopPropagation()
                listeners?.onPointerDown?.(event)
              }}
            >
              <FormIcon icon="ri:draggable" className="dxf:size-3.5" />
            </button>
          </FormTooltip>
          <FormTooltip content={messages.moveUp}>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={messages.moveUp}
              className="dxf:size-5"
              onClick={() => onMoveStep(-1)}
            >
              <FormIcon icon="ri:arrow-left-s-line" className="dxf:size-3.5" />
            </Button>
          </FormTooltip>
          <FormTooltip content={messages.moveDown}>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={messages.moveDown}
              className="dxf:size-5"
              onClick={() => onMoveStep(1)}
            >
              <FormIcon icon="ri:arrow-right-s-line" className="dxf:size-3.5" />
            </Button>
          </FormTooltip>
          <FormTooltip content={messages.duplicateNode}>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={messages.duplicateNode}
              className="dxf:size-5"
              onClick={onDuplicate}
            >
              <FormIcon icon="ri:file-copy-line" className="dxf:size-3" />
            </Button>
          </FormTooltip>
          <FormTooltip content={messages.deleteNode}>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={messages.deleteNode}
              className="dxf:size-5 dxf:text-danger dxf:hover:bg-danger/10"
              onClick={onDelete}
            >
              <FormIcon icon="ri:delete-bin-line" className="dxf:size-3" />
            </Button>
          </FormTooltip>
        </div>
      </div>

      <div className="dxf:pointer-events-none dxf:flex dxf:min-h-[54px] dxf:flex-1 dxf:items-center dxf:p-2">
        {field ? (
          <FieldControl
            field={field}
            value={field.defaultValue}
            mode="DESIGN"
            onChange={() => undefined}
          />
        ) : (
          <span className="dxf:text-caption dxf:text-muted-foreground">{node.id}</span>
        )}
      </div>

      {showSummary ? (
        <div
          className={cn(
            'dxf:flex dxf:h-8 dxf:items-center dxf:border-t dxf:border-border dxf:bg-inset dxf:px-2.5 dxf:font-mono dxf:text-caption dxf:text-muted-foreground',
            isNumeric ? 'dxf:justify-end' : 'dxf:justify-start',
          )}
        >
          {isNumeric ? '0.00' : '—'}
        </div>
      ) : null}
    </div>
  )
}
