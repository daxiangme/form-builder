import type { ComponentProps } from 'react'
import { Checkbox as CheckboxPrimitive } from 'radix-ui'
import { FormIcon } from '../components/FormIcon'
import { cn } from '../lib/cn'

/** 内部 shadcn radix-nova 复选框，支持半选态。 */
export function Checkbox({
  className,
  checked,
  ...props
}: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      checked={checked}
      className={cn(
        'dxf:peer dxf:inline-flex dxf:size-4 dxf:shrink-0 dxf:items-center dxf:justify-center dxf:rounded-[4px] dxf:border dxf:border-input dxf:bg-background dxf:text-primary-foreground dxf:transition-colors dxf:duration-(--dx-form-duration-feedback) dxf:outline-none dxf:focus-visible:border-ring dxf:focus-visible:ring-3 dxf:focus-visible:ring-ring/40 dxf:disabled:cursor-not-allowed dxf:disabled:opacity-50 dxf:data-[state=checked]:border-primary dxf:data-[state=checked]:bg-primary dxf:data-[state=indeterminate]:border-primary dxf:data-[state=indeterminate]:bg-primary',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="dxf:flex dxf:items-center dxf:justify-center dxf:text-current">
        <FormIcon
          icon={checked === 'indeterminate' ? 'ri:subtract-line' : 'ri:check-line'}
          className="dxf:size-3"
        />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}
