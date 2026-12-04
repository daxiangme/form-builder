import {
  createDesignerOutline,
  type DesignerDiagnostic,
  type DesignerDocument,
  type DesignerOutlineItem,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'
import { formatFormMessage } from '../lib/messages'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'

/** 大纲与模块管理面板属性。 */
export interface DesignerOutlinePanelProps {
  /** 当前设计文档。 */
  document: DesignerDocument
  /** 当前选中节点 ID。 */
  selectedNodeId: string
  /** 当前激活视图编码（空字符串代表主表单，否则为弹窗/抽屉模块编码）。 */
  activeOverlayCode: string
  /** 选中节点回调。 */
  onSelectNode: (nodeId: string) => void
  /** 切换视图回调。 */
  onSelectOverlay: (code: string) => void
  /** 新建弹窗或抽屉模块回调。 */
  onCreateOverlay: (kind: 'DIALOG' | 'DRAWER') => void
  /** 删除弹层模块回调。 */
  onRemoveOverlay: (code: string) => void
}

/** 左侧结构大纲与弹窗/抽屉模块管理面板。 */
export function DesignerOutlinePanel({
  document,
  selectedNodeId,
  activeOverlayCode,
  onSelectNode,
  onSelectOverlay,
  onCreateOverlay,
  onRemoveOverlay,
}: DesignerOutlinePanelProps) {
  const { messages } = useFormReactContext()
  const outline = createDesignerOutline(document)

  return (
    <div className="dxf:flex dxf:h-full dxf:flex-col dxf:gap-4 dxf:overflow-y-auto dxf:p-3">
      {/* 视图与弹层模块 */}
      <div className="dxf:flex dxf:flex-col dxf:gap-1.5">
        <div className="dxf:flex dxf:items-center dxf:justify-between">
          <span className="dxf:text-caption dxf:font-medium dxf:text-muted-foreground">
            {messages.outlineViewsTitle}
          </span>
          <div className="dxf:flex dxf:gap-1">
            <Button
              size="xs"
              variant="ghost"
              title={messages.createDialogModuleTitle}
              onClick={() => onCreateOverlay('DIALOG')}
            >
              {messages.createDialogModuleShort}
            </Button>
            <Button
              size="xs"
              variant="ghost"
              title={messages.createDrawerModuleTitle}
              onClick={() => onCreateOverlay('DRAWER')}
            >
              {messages.createDrawerModuleShort}
            </Button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectOverlay('')}
          className={cn(
            'dxf:flex dxf:h-8 dxf:items-center dxf:gap-2 dxf:rounded-[8px] dxf:px-2.5 dxf:text-left dxf:text-body dxf:transition-colors',
            activeOverlayCode === ''
              ? 'dxf:bg-selected dxf:font-medium dxf:text-primary'
              : 'dxf:hover:bg-hover',
          )}
        >
          <FormIcon icon="ri:layout-grid-line" className="dxf:size-4" />
          <span className="dxf:truncate">{messages.mainFormView}</span>
        </button>

        {document.uiSchema.overlays.map((overlay) => {
          const active = activeOverlayCode === overlay.code
          return (
            <div
              key={overlay.code}
              className={cn(
                'dxf:flex dxf:h-8 dxf:items-center dxf:justify-between dxf:gap-1 dxf:rounded-[8px] dxf:px-2.5 dxf:text-body dxf:transition-colors',
                active ? 'dxf:bg-selected dxf:font-medium dxf:text-primary' : 'dxf:hover:bg-hover',
              )}
            >
              <button
                type="button"
                onClick={() => onSelectOverlay(overlay.code)}
                className="dxf:flex dxf:min-w-0 dxf:flex-1 dxf:items-center dxf:gap-1.5 dxf:text-left"
              >
                <FormIcon
                  icon={overlay.kind === 'DRAWER' ? 'ri:side-bar-line' : 'ri:apps-line'}
                  className="dxf:size-4 dxf:shrink-0"
                />
                <span className="dxf:truncate">{overlay.name}</span>
              </button>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={formatFormMessage(messages.deleteLabel, { name: overlay.name })}
                onClick={() => onRemoveOverlay(overlay.code)}
              >
                <FormIcon icon="ri:close-line" className="dxf:size-3.5" />
              </Button>
            </div>
          )
        })}
      </div>

      {/* 节点大纲树 */}
      <div className="dxf:flex dxf:flex-col dxf:gap-1">
        <span className="dxf:text-caption dxf:font-medium dxf:text-muted-foreground">
          {messages.outlineTreeTitle}
        </span>
        {outline.length === 0 ? (
          <span className="dxf:py-4 dxf:text-center dxf:text-caption dxf:text-muted-foreground">
            {messages.outlineEmpty}
          </span>
        ) : (
          outline.map((item) => (
            <OutlineBranch
              key={item.id}
              item={item}
              depth={0}
              selectedNodeId={selectedNodeId}
              onSelect={onSelectNode}
            />
          ))
        )}
      </div>
    </div>
  )
}

function OutlineBranch({
  item,
  depth,
  selectedNodeId,
  onSelect,
}: {
  item: DesignerOutlineItem
  depth: number
  selectedNodeId: string
  onSelect: (id: string) => void
}) {
  const active = selectedNodeId === item.id
  return (
    <div>
      <button
        type="button"
        onClick={() => onSelect(item.id)}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        className={cn(
          'dxf:flex dxf:h-8 dxf:w-full dxf:items-center dxf:justify-between dxf:gap-2 dxf:rounded-[8px] dxf:pr-2 dxf:text-left dxf:text-caption dxf:transition-colors',
          active
            ? 'dxf:bg-selected dxf:font-medium dxf:text-primary'
            : 'dxf:text-foreground dxf:hover:bg-hover',
        )}
      >
        <span className="dxf:truncate">{item.label}</span>
        <span className="dxf:shrink-0 dxf:text-[11px] dxf:text-muted-foreground">
          {item.typeLabel}
        </span>
      </button>
      {item.children.map((child) => (
        <OutlineBranch
          key={child.id}
          item={child}
          depth={depth + 1}
          selectedNodeId={selectedNodeId}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}

/** 诊断列表面板（点击问题自动定位到对应节点，遵循 UI-55）。 */
export function DesignerDiagnosticsList({
  diagnostics,
  onLocatePath,
}: {
  diagnostics: readonly DesignerDiagnostic[]
  onLocatePath: (diagnostic: DesignerDiagnostic) => void
}) {
  const { messages } = useFormReactContext()
  if (diagnostics.length === 0) {
    return (
      <div className="dxf:flex dxf:flex-col dxf:items-center dxf:gap-2 dxf:py-8 dxf:text-caption dxf:text-muted-foreground">
        <FormIcon icon="ri:checkbox-circle-line" className="dxf:size-8 dxf:text-success" />
        <span>{messages.diagnosticsEmpty}</span>
      </div>
    )
  }

  return (
    <ul className="dxf:m-0 dxf:flex dxf:list-none dxf:flex-col dxf:gap-2 dxf:p-0">
      {diagnostics.map((diag, idx) => (
        <li key={`${diag.code}-${diag.path}-${idx}`}>
          <button
            type="button"
            onClick={() => onLocatePath(diag)}
            className="dxf:flex dxf:w-full dxf:flex-col dxf:gap-1 dxf:rounded-control dxf:border dxf:border-border dxf:bg-background dxf:p-2.5 dxf:text-left dxf:transition-colors dxf:hover:bg-hover"
          >
            <div className="dxf:flex dxf:items-center dxf:gap-2">
              <Badge variant={diag.severity === 'ERROR' ? 'danger' : 'warning'}>
                {diag.severity === 'ERROR' ? messages.severityError : messages.severityWarning}
              </Badge>
              <code className="dxf:font-mono dxf:text-caption dxf:text-muted-foreground">
                {diag.code}
              </code>
            </div>
            <span className="dxf:text-body dxf:text-foreground">{diag.message}</span>
            <code className="dxf:truncate dxf:font-mono dxf:text-[11px] dxf:text-muted-foreground">
              {diag.path}
            </code>
          </button>
        </li>
      ))}
    </ul>
  )
}
