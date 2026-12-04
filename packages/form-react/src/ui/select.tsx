import type { ComponentProps } from 'react'
import { Select as SelectPrimitive } from 'radix-ui'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'

/** 内部下拉选择器根组件。 */
export function Select(props: ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />
}

/** 内部下拉选项分组，为选项提供统一内边距。 */
export function SelectGroup(props: ComponentProps<typeof SelectPrimitive.Group>) {
  return <SelectPrimitive.Group data-slot="select-group" className="dxf:p-1" {...props} />
}

/** 内部下拉选中值展示。 */
export function SelectValue(props: ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />
}

/** 内部下拉触发器（32px 固定高度）。 */
export function SelectTrigger({
  className,
  children,
  ...props
}: ComponentProps<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        'dxf:flex dxf:h-8 dxf:w-full dxf:items-center dxf:justify-between dxf:gap-2 dxf:rounded-control dxf:border dxf:border-input dxf:bg-background dxf:px-2.5 dxf:text-body dxf:text-foreground dxf:transition-colors dxf:duration-(--dx-form-duration-feedback) dxf:outline-none dxf:data-[placeholder]:text-placeholder dxf:focus-visible:border-ring dxf:focus-visible:ring-3 dxf:focus-visible:ring-ring/40 dxf:disabled:cursor-not-allowed dxf:disabled:bg-inset dxf:disabled:text-disabled-foreground dxf:aria-invalid:border-danger dxf:aria-invalid:ring-3 dxf:aria-invalid:ring-danger/20',
        className,
      )}
      {...props}
    >
      <span className="dxf:truncate">{children}</span>
      <SelectPrimitive.Icon asChild>
        <FormIcon icon="ri:arrow-down-s-line" className="dxf:text-muted-foreground" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

/** 内部下拉弹层内容，自动挂载到宿主或组件弹层容器内。 */
export function SelectContent({
  className,
  children,
  position = 'popper',
  ...props
}: ComponentProps<typeof SelectPrimitive.Content>) {
  const { getPortalContainer } = useFormReactContext()
  return (
    <SelectPrimitive.Portal container={getPortalContainer() ?? undefined}>
      <SelectPrimitive.Content
        data-slot="select-content"
        position={position}
        sideOffset={4}
        collisionPadding={12}
        className={cn(
          'dx-form-portal dxf-animate-popover dxf:pointer-events-auto dxf:relative dxf:z-[60] dxf:max-h-[min(18rem,var(--radix-select-content-available-height))] dxf:min-w-[8rem] dxf:overflow-hidden dxf:rounded-popover dxf:border dxf:border-border dxf:bg-popover dxf:text-foreground dxf:shadow-popover',
          position === 'popper' && 'dxf:min-w-[var(--radix-select-trigger-width)]',
          className,
        )}
        {...props}
      >
        <SelectPrimitive.Viewport className="dxf:max-h-72 dxf:overflow-y-auto">
          {children}
        </SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

/** 内部下拉选项条目。 */
export function SelectItem({
  className,
  children,
  ...props
}: ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        'dxf:relative dxf:flex dxf:w-full dxf:cursor-default dxf:items-center dxf:gap-2 dxf:rounded-[8px] dxf:py-1.5 dxf:pr-8 dxf:pl-2.5 dxf:text-body dxf:outline-none dxf:select-none dxf:focus:bg-hover dxf:data-[state=checked]:bg-selected dxf:data-[state=checked]:text-primary dxf:data-[disabled]:pointer-events-none dxf:data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <span className="dxf:absolute dxf:right-2 dxf:flex dxf:size-4 dxf:items-center dxf:justify-center">
        <SelectPrimitive.ItemIndicator>
          <FormIcon icon="ri:check-line" className="dxf:size-3.5" />
        </SelectPrimitive.ItemIndicator>
      </span>
    </SelectPrimitive.Item>
  )
}
