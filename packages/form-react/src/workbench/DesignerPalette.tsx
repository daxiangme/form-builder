import { useMemo, useState } from 'react'
import { useDraggable } from '@dnd-kit/core'
import {
  resolveDesignerCatalogComponents,
  type DesignerComponentGroup,
  type DesignerComponentRegistration,
  type FormDesignerCatalogs,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'
import { formatFormMessage, type FormReactMessages } from '../lib/messages'
import { Input } from '../ui/input'
import { FormTooltip } from '../ui/tooltip'

/** 组件库面板属性。 */
export interface DesignerPaletteProps {
  /** 宿主可选的组件目录配置（严格遵守 AVAILABLE / CONDITIONAL / UNAVAILABLE 三态）。 */
  catalogs?: FormDesignerCatalogs
  /** 点击或按 Enter 插入组件回调。 */
  onInsertComponent: (componentType: string) => void
}

const GROUP_MESSAGE_KEY: Readonly<Record<DesignerComponentGroup, keyof FormReactMessages>> = {
  LAYOUT: 'groupLayout',
  BASIC: 'groupBasic',
  ADVANCED: 'groupAdvanced',
  DYNAMIC: 'groupDynamic',
  SUBTABLE: 'groupSubtable',
  AUXILIARY: 'groupAuxiliary',
}

const GROUP_ORDER: readonly DesignerComponentGroup[] = [
  'BASIC',
  'LAYOUT',
  'SUBTABLE',
  'ADVANCED',
  'DYNAMIC',
  'AUXILIARY',
]

/**
 * 表单设计器左侧组件库面板。
 *
 * 支持拖拽到画布，也支持键盘聚焦后按 Enter 或点击直接插入到当前选中节点之后（R-23 / UI-51）。
 */
export function DesignerPalette({ catalogs, onInsertComponent }: DesignerPaletteProps) {
  const { messages } = useFormReactContext()
  const [keyword, setKeyword] = useState('')
  const items = useMemo(() => resolveDesignerCatalogComponents(catalogs).components, [catalogs])

  const grouped = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    const filtered = kw
      ? items.filter(
          (item) =>
            item.name.toLowerCase().includes(kw) || item.componentType.toLowerCase().includes(kw),
        )
      : items
    return GROUP_ORDER.map((group) => ({
      group,
      label: messages[GROUP_MESSAGE_KEY[group]],
      items: filtered.filter((item) => item.group === group),
    })).filter((section) => section.items.length > 0)
  }, [items, keyword, messages])

  return (
    <div
      data-slot="designer-palette"
      className="dxf:flex dxf:h-full dxf:flex-col dxf:gap-3 dxf:p-3"
    >
      <div className="dxf:relative dxf:flex dxf:items-center">
        <FormIcon
          icon="ri:search-line"
          className="dxf:pointer-events-none dxf:absolute dxf:left-2.5 dxf:text-muted-foreground"
        />
        <Input
          value={keyword}
          placeholder={formatFormMessage(messages.paletteSearchPlaceholder, {
            title: messages.paletteTitle,
          })}
          onChange={(event) => setKeyword(event.target.value)}
          className="dxf:pl-8"
        />
      </div>

      <div className="dxf:flex dxf:min-h-0 dxf:flex-1 dxf:flex-col dxf:gap-4 dxf:overflow-y-auto dxf:pr-0.5">
        {grouped.map((section) => (
          <div key={section.group} className="dxf:flex dxf:flex-col dxf:gap-1.5">
            <div className="dxf:text-caption dxf:font-medium dxf:text-muted-foreground">
              {section.label}
            </div>
            <div className="dxf:grid dxf:grid-cols-2 dxf:items-start dxf:gap-1.5">
              {section.items.map((item) => (
                <PaletteDraggableItem
                  key={item.componentType}
                  item={item}
                  onInsert={() => onInsertComponent(item.componentType)}
                />
              ))}
            </div>
          </div>
        ))}
        {grouped.length === 0 ? (
          <div className="dxf:py-8 dxf:text-center dxf:text-caption dxf:text-muted-foreground">
            {messages.paletteNoMatch}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function PaletteDraggableItem({
  item,
  onInsert,
}: {
  item: DesignerComponentRegistration
  onInsert: () => void
}) {
  const { messages } = useFormReactContext()
  const unavailable = item.availability === 'UNAVAILABLE'
  const conditional = item.availability === 'CONDITIONAL'
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${item.componentType}`,
    disabled: unavailable,
    data: { source: 'PALETTE', componentType: item.componentType },
  })

  const tooltipContent = unavailable
    ? `${item.name} · ${item.unavailableReason || messages.badgeUnavailable}`
    : conditional
      ? `${item.name} · ${messages.badgeConditional}`
      : undefined

  const buttonNode = (
    <button
      ref={setNodeRef}
      type="button"
      disabled={unavailable}
      onClick={() => {
        if (!unavailable) onInsert()
      }}
      {...listeners}
      {...attributes}
      className={cn(
        'dxf:group dxf:flex dxf:h-9 dxf:w-full dxf:min-w-0 dxf:items-center dxf:justify-between dxf:gap-1.5 dxf:rounded-control dxf:border dxf:border-border dxf:bg-background dxf:px-2.5 dxf:text-left dxf:transition-colors dxf:duration-(--dx-form-duration-feedback) dxf:outline-none dxf:focus-visible:border-ring dxf:focus-visible:ring-2 dxf:focus-visible:ring-ring/40',
        unavailable
          ? 'dxf:bg-inset dxf:opacity-55'
          : 'dxf:hover:border-primary/50 dxf:hover:bg-hover',
        isDragging && 'dxf:opacity-50',
      )}
    >
      <span className="dxf:flex dxf:min-w-0 dxf:items-center dxf:gap-1.5">
        <FormIcon
          icon={item.icon || 'ri:apps-line'}
          className="dxf:size-4 dxf:shrink-0 dxf:text-muted-foreground dxf:group-hover:text-primary"
        />
        <span className="dxf:truncate dxf:text-caption dxf:font-medium dxf:text-foreground">
          {item.name}
        </span>
      </span>
      {unavailable ? (
        <span
          aria-label={messages.badgeUnavailable}
          className="dxf:size-1.5 dxf:shrink-0 dxf:rounded-full dxf:bg-danger"
        />
      ) : conditional ? (
        <span
          aria-label={messages.badgeConditional}
          className="dxf:size-1.5 dxf:shrink-0 dxf:rounded-full dxf:bg-warning"
        />
      ) : null}
    </button>
  )

  return tooltipContent ? (
    <FormTooltip side="right" content={tooltipContent}>
      <span className="dxf:block dxf:min-w-0">{buttonNode}</span>
    </FormTooltip>
  ) : (
    buttonNode
  )
}
