import type { ComponentProps } from 'react'
import { Switch as SwitchPrimitive } from 'radix-ui'
import { cn } from '../lib/cn'

/** 内部 shadcn radix-nova 开关控件。 */
export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'dxf:peer dxf:inline-flex dxf:h-5 dxf:w-9 dxf:shrink-0 dxf:items-center dxf:rounded-full dxf:border dxf:border-transparent dxf:bg-input dxf:p-0.5 dxf:transition-colors dxf:duration-(--dx-form-duration-feedback) dxf:outline-none dxf:focus-visible:ring-3 dxf:focus-visible:ring-ring/40 dxf:disabled:cursor-not-allowed dxf:disabled:opacity-50 dxf:data-[state=checked]:bg-primary',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="dxf:pointer-events-none dxf:block dxf:size-4 dxf:rounded-full dxf:bg-background dxf:shadow-raised dxf:transition-transform dxf:duration-(--dx-form-duration-feedback) dxf:data-[state=checked]:translate-x-4 dxf:data-[state=unchecked]:translate-x-0" />
    </SwitchPrimitive.Root>
  )
}
