import type { ComponentProps } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../lib/cn'

const badgeVariants = cva(
  'dxf:inline-flex dxf:items-center dxf:gap-1 dxf:rounded-full dxf:border dxf:border-transparent dxf:px-2 dxf:py-0.5 dxf:text-caption dxf:font-medium dxf:whitespace-nowrap dxf:transition-colors',
  {
    variants: {
      variant: {
        default: 'dxf:bg-primary/10 dxf:text-primary',
        secondary: 'dxf:bg-inset dxf:text-foreground',
        outline: 'dxf:border-border dxf:bg-background dxf:text-foreground',
        success: 'dxf:bg-success/10 dxf:text-success',
        warning: 'dxf:bg-warning/10 dxf:text-warning',
        danger: 'dxf:bg-danger/10 dxf:text-danger',
        info: 'dxf:bg-info/10 dxf:text-info',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  },
)

/** 内部语义状态标签组件。 */
export function Badge({
  className,
  variant = 'secondary',
  ...props
}: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}
