import type { ComponentProps } from 'react'
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui'
import { cn } from '../lib/cn'

/** 内部单选组容器。 */
export function RadioGroup({
  className,
  ...props
}: ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn('dxf:flex dxf:flex-wrap dxf:gap-3', className)}
      {...props}
    />
  )
}

/** 内部单选圆点项。 */
export function RadioGroupItem({
  className,
  ...props
}: ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        'dxf:inline-flex dxf:size-4 dxf:shrink-0 dxf:items-center dxf:justify-center dxf:rounded-full dxf:border dxf:border-input dxf:bg-background dxf:text-primary dxf:transition-colors dxf:duration-(--dx-form-duration-feedback) dxf:outline-none dxf:focus-visible:border-ring dxf:focus-visible:ring-3 dxf:focus-visible:ring-ring/40 dxf:disabled:cursor-not-allowed dxf:disabled:opacity-50 dxf:data-[state=checked]:border-primary',
        className,
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator className="dxf:flex dxf:items-center dxf:justify-center">
        <span className="dxf:size-2 dxf:rounded-full dxf:bg-primary" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  )
}
