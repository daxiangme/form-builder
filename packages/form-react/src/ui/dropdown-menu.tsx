import type { ComponentProps } from 'react'
import { DropdownMenu as DropdownMenuPrimitive } from 'radix-ui'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'

/** 内部下拉菜单根组件。 */
export function DropdownMenu(props: ComponentProps<typeof DropdownMenuPrimitive.Root>) {
  return <DropdownMenuPrimitive.Root data-slot="dropdown-menu" {...props} />
}

/** 内部下拉菜单触发器。 */
export function DropdownMenuTrigger(props: ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
  return <DropdownMenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
}

/** 内部下拉菜单内容面板。 */
export function DropdownMenuContent({
  className,
  sideOffset = 4,
  align = 'end',
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.Content>) {
  const { getPortalContainer } = useFormReactContext()
  return (
    <DropdownMenuPrimitive.Portal container={getPortalContainer() ?? undefined}>
      <DropdownMenuPrimitive.Content
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        collisionPadding={12}
        align={align}
        className={cn(
          'dx-form-portal dxf-animate-popover dxf:pointer-events-auto dxf:z-[60] dxf:min-w-36 dxf:rounded-popover dxf:border dxf:border-border dxf:bg-popover dxf:p-1 dxf:text-foreground dxf:shadow-popover dxf:outline-none',
          className,
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  )
}

/** 内部下拉菜单项，支持危险变体。 */
export function DropdownMenuItem({
  className,
  variant = 'default',
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.Item> & {
  variant?: 'default' | 'destructive'
}) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-variant={variant}
      className={cn(
        'dxf:relative dxf:flex dxf:cursor-default dxf:items-center dxf:gap-2 dxf:rounded-[8px] dxf:px-2.5 dxf:py-1.5 dxf:text-body dxf:outline-none dxf:select-none dxf:focus:bg-hover dxf:data-[disabled]:pointer-events-none dxf:data-[disabled]:opacity-50',
        variant === 'destructive' && 'dxf:text-danger dxf:focus:bg-danger/10 dxf:focus:text-danger',
        className,
      )}
      {...props}
    />
  )
}

/** 内部下拉菜单分隔线。 */
export function DropdownMenuSeparator({
  className,
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn('dxf:my-1 dxf:h-px dxf:bg-border', className)}
      {...props}
    />
  )
}
