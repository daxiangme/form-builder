import type { ComponentProps } from 'react'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'

/** 内部气泡浮层根组件。 */
export function Popover(props: ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

/** 内部气泡浮层触发器。 */
export function PopoverTrigger(props: ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

/** 内部气泡浮层内容，自动挂载至顶层或指定弹层容器，并按可用高度自适应避让。 */
export function PopoverContent({
  className,
  align = 'start',
  sideOffset = 6,
  collisionPadding = 12,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>) {
  const { getPortalContainer } = useFormReactContext()
  return (
    <PopoverPrimitive.Portal container={getPortalContainer() ?? undefined}>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        avoidCollisions
        className={cn(
          'dx-form-portal dxf-animate-popover dxf:pointer-events-auto dxf:z-[60] dxf:max-h-[min(440px,var(--radix-popover-content-available-height))] dxf:overflow-y-auto dxf:rounded-popover dxf:border dxf:border-border dxf:bg-popover dxf:p-3 dxf:text-foreground dxf:shadow-popover dxf:outline-none',
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  )
}
