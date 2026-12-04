import { AnimatePresence, LazyMotion, domAnimation, m } from 'motion/react'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { formatFormMessage } from '../lib/messages'
import { FORM_EASE_ENTER, FORM_EASE_EXIT, useFormMotionDurationSeconds } from '../lib/motion'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'

/** 批量条操作项。 */
export interface FormBatchActionItem {
  /** 唯一标识。 */
  key: string
  /** 文案。 */
  label: string
  /** 可选图标。 */
  icon?: string
  /** 是否危险操作。 */
  danger?: boolean
  /** 点击回调。 */
  onClick: () => void
}

/** 底部胶囊批量条属性。 */
export interface FormBatchBarProps {
  /** 当前已选数量；大于 0 时出现。 */
  selectedCount: number
  /** 主操作按钮（可选）。 */
  primaryAction?: FormBatchActionItem
  /** 收进向上展开“操作”菜单的其余操作。 */
  actions?: readonly FormBatchActionItem[]
  /** 取消全部选择回调。 */
  onClearSelection: () => void
}

/**
 * 子表底部居中浮动批量条胶囊，遵循 `DxListBatchBar` 交互与动效规则。
 *
 * 仅通过 `opacity` 与 `y: 8px` 出现和退场，表格不位移；退场由 `AnimatePresence` 保持退场快照，不闪烁“已选 0 项”。
 */
export function FormBatchBar({
  selectedCount,
  primaryAction,
  actions = [],
  onClearSelection,
}: FormBatchBarProps) {
  const { messages } = useFormReactContext()
  const enterDuration = useFormMotionDurationSeconds('small')
  const exitDuration = enterDuration * 0.7

  return (
    <LazyMotion features={domAnimation}>
      <AnimatePresence>
        {selectedCount > 0 ? (
          <div
            key="batch-bar"
            className="dxf:pointer-events-none dxf:sticky dxf:bottom-4 dxf:z-20 dxf:flex dxf:justify-center dxf:px-3"
          >
            <m.div
              role="region"
              aria-label={formatFormMessage(messages.selectedCount, { count: selectedCount })}
              initial={{ opacity: 0, y: 8 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: enterDuration, ease: [...FORM_EASE_ENTER] },
              }}
              exit={{
                opacity: 0,
                y: 8,
                transition: { duration: exitDuration, ease: [...FORM_EASE_EXIT] },
              }}
              className="dxf:pointer-events-auto dxf:inline-flex dxf:items-center dxf:gap-1.5 dxf:rounded-full dxf:border dxf:border-border dxf:bg-popover dxf:px-2.5 dxf:py-1.5 dxf:shadow-popover"
            >
              <span
                aria-live="polite"
                className="dxf:px-1.5 dxf:text-caption dxf:font-medium dxf:text-foreground"
              >
                {formatFormMessage(messages.selectedCount, { count: selectedCount })}
              </span>
              {primaryAction ? (
                <Button
                  size="sm"
                  variant={primaryAction.danger ? 'destructive-solid' : 'default'}
                  className="dxf:rounded-full"
                  onClick={primaryAction.onClick}
                >
                  {primaryAction.icon ? (
                    <FormIcon icon={primaryAction.icon} slot="inline-start" />
                  ) : null}
                  {primaryAction.label}
                </Button>
              ) : null}
              {actions.length > 0 ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" variant="outline" className="dxf:rounded-full">
                      {messages.more}
                      <FormIcon icon="ri:arrow-up-s-line" slot="inline-end" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent side="top" align="center">
                    {actions.map((action) => (
                      <DropdownMenuItem
                        key={action.key}
                        variant={action.danger ? 'destructive' : 'default'}
                        onSelect={action.onClick}
                      >
                        {action.icon ? (
                          <FormIcon icon={action.icon} className="dxf:size-3.5" />
                        ) : null}
                        <span>{action.label}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
              <Button
                size="icon-xs"
                variant="ghost"
                className="dxf:rounded-full"
                aria-label={messages.clear}
                onClick={onClearSelection}
              >
                <FormIcon icon="ri:close-line" />
              </Button>
            </m.div>
          </div>
        ) : null}
      </AnimatePresence>
    </LazyMotion>
  )
}
