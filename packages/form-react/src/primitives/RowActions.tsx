import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'

/** 表格或块子表行的单项操作描述。 */
export interface FormRowActionItem {
  /** 唯一键。 */
  key: string
  /** 按钮文案。 */
  label: string
  /** 可选图标。 */
  icon?: string
  /** 是否危险操作（固定收纳进“更多”菜单并以危险色展示）。 */
  danger?: boolean
  /** 不可执行或无权限时直接移除，不展示禁用占位。 */
  hidden?: boolean
  /** 点击回调。 */
  onClick: () => void
}

/** `FormRowActions` 属性。 */
export interface FormRowActionsProps {
  /** 行操作列表。 */
  items: readonly FormRowActionItem[]
  /** 直接展示的前置非危险项数量，默认 2（遵循 UI-22）。 */
  maxInline?: number
}

/**
 * 表格行操作组件（遵循 UI-22 / 宿主 `DxRowActions` 规则）。
 *
 * 前 2 项非危险操作直接展示为文字按钮，其余及全部危险操作统一收纳到“更多”下拉菜单中。
 */
export function FormRowActions({ items, maxInline = 2 }: FormRowActionsProps) {
  const { messages } = useFormReactContext()
  const visible = items.filter((item) => !item.hidden)
  if (!visible.length) return null

  const inlineItems: FormRowActionItem[] = []
  const overflowItems: FormRowActionItem[] = []
  for (const item of visible) {
    if (!item.danger && inlineItems.length < maxInline) {
      inlineItems.push(item)
    } else {
      overflowItems.push(item)
    }
  }

  return (
    <div data-slot="row-actions" className="dxf:inline-flex dxf:items-center dxf:gap-1">
      {inlineItems.map((item) => (
        <Button key={item.key} variant="link" size="xs" onClick={item.onClick}>
          {item.label}
        </Button>
      ))}
      {overflowItems.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="link" size="xs" className="dxf:text-muted-foreground">
              {messages.more}
              <FormIcon icon="ri:arrow-down-s-line" slot="inline-end" className="dxf:size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {overflowItems.map((item) => (
              <DropdownMenuItem
                key={item.key}
                variant={item.danger ? 'destructive' : 'default'}
                onSelect={item.onClick}
              >
                {item.icon ? <FormIcon icon={item.icon} className="dxf:size-3.5" /> : null}
                <span>{item.label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  )
}
