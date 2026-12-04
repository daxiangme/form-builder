import type { ComponentProps, ReactNode } from 'react'
import { Tooltip as TooltipPrimitive } from 'radix-ui'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'

/** 内部全局提示提供器，统一控制延迟时间。 */
export function TooltipProvider({
  delayDuration = 180,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Provider>) {
  return <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />
}

/** 内部文字提示根组件。 */
export function Tooltip(props: ComponentProps<typeof TooltipPrimitive.Root>) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

/** 内部文字提示触发器。 */
export function TooltipTrigger(props: ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

/** 内部文字提示浮层内容。 */
export function TooltipContent({
  className,
  sideOffset = 6,
  collisionPadding = 8,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Content>) {
  const { getPortalContainer } = useFormReactContext()
  return (
    <TooltipPrimitive.Portal container={getPortalContainer() ?? undefined}>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          'dx-form-portal dxf-animate-popover dxf:pointer-events-none dxf:z-[60] dxf:max-w-xs dxf:rounded-[8px] dxf:bg-foreground dxf:px-2.5 dxf:py-1 dxf:text-caption dxf:text-background dxf:shadow-popover',
          className,
        )}
        {...props}
      />
    </TooltipPrimitive.Portal>
  )
}

/** 便捷单行悬停提示包装组件，用于全部纯图标按钮。 */
export function FormTooltip({
  content,
  side = 'top',
  children,
}: {
  content: ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
  children: ReactNode
}) {
  if (!content) return <>{children}</>
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>{content}</TooltipContent>
    </Tooltip>
  )
}
