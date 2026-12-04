import type { ComponentProps } from 'react'
import { Tabs as TabsPrimitive } from 'radix-ui'
import { cn } from '../lib/cn'

/** 内部页签容器。 */
export function Tabs({ className, ...props }: ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn('dxf:flex dxf:flex-col dxf:gap-3', className)}
      {...props}
    />
  )
}

/** 内部页签头列表。 */
export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        'dxf:inline-flex dxf:h-9 dxf:w-fit dxf:items-center dxf:gap-1 dxf:rounded-control dxf:bg-inset dxf:p-1',
        className,
      )}
      {...props}
    />
  )
}

/** 内部页签切换按钮。 */
export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        'dxf:inline-flex dxf:h-7 dxf:items-center dxf:justify-center dxf:gap-1.5 dxf:rounded-[8px] dxf:px-3 dxf:text-body dxf:font-medium dxf:text-muted-foreground dxf:transition-colors dxf:duration-(--dx-form-duration-feedback) dxf:outline-none dxf:hover:text-foreground dxf:focus-visible:ring-3 dxf:focus-visible:ring-ring/40 dxf:data-[state=active]:bg-background dxf:data-[state=active]:text-foreground dxf:data-[state=active]:shadow-raised',
        className,
      )}
      {...props}
    />
  )
}

/** 内部页签内容面板。 */
export function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn('dxf:outline-none', className)}
      {...props}
    />
  )
}
