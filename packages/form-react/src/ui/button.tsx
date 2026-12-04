import type { ComponentProps } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { FormIcon } from '../components/FormIcon'
import { cn } from '../lib/cn'

const buttonVariants = cva(
  'dxf:inline-flex dxf:shrink-0 dxf:items-center dxf:justify-center dxf:rounded-control dxf:border dxf:border-transparent dxf:bg-clip-padding dxf:text-body dxf:font-medium dxf:whitespace-nowrap dxf:transition-colors dxf:duration-(--dx-form-duration-feedback) dxf:outline-none dxf:select-none dxf:focus-visible:border-ring dxf:focus-visible:ring-3 dxf:focus-visible:ring-ring/40 dxf:disabled:pointer-events-none dxf:disabled:opacity-50 dxf:aria-invalid:border-danger dxf:aria-invalid:ring-3 dxf:aria-invalid:ring-danger/20',
  {
    variants: {
      variant: {
        default: 'dxf:bg-primary dxf:text-primary-foreground dxf:hover:bg-primary/90',
        outline:
          'dxf:border-border dxf:bg-background dxf:text-foreground dxf:hover:bg-hover dxf:aria-expanded:bg-hover',
        secondary: 'dxf:bg-inset dxf:text-foreground dxf:hover:bg-inset-hover',
        ghost:
          'dxf:bg-transparent dxf:text-foreground dxf:hover:bg-hover dxf:aria-expanded:bg-hover',
        destructive:
          'dxf:bg-danger/10 dxf:text-danger dxf:hover:bg-danger/20 dxf:focus-visible:border-danger/40 dxf:focus-visible:ring-danger/20',
        'destructive-solid': 'dxf:bg-danger dxf:text-danger-foreground dxf:hover:bg-danger/90',
        link: 'dxf:bg-transparent dxf:text-primary dxf:underline-offset-4 dxf:hover:underline dxf:h-auto dxf:px-1',
      },
      size: {
        default: 'dxf:h-8 dxf:gap-1.5 dxf:px-2.5',
        sm: 'dxf:h-7 dxf:gap-1 dxf:px-2.5 dxf:text-caption',
        xs: 'dxf:h-6 dxf:gap-1 dxf:px-2 dxf:text-caption',
        lg: 'dxf:h-9 dxf:gap-1.5 dxf:px-3',
        icon: 'dxf:size-8 dxf:p-0',
        'icon-sm': 'dxf:size-7 dxf:p-0',
        'icon-xs': 'dxf:size-6 dxf:p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

/** 内部 shadcn radix-nova 按钮属性。 */
export interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  /** 是否将样式透传给唯一子元素。 */
  asChild?: boolean
  /** 加载中状态，自动禁用并显示旋转图标。 */
  loading?: boolean
}

/** 内部 shadcn radix-nova 按钮，默认高度 32px（h-8）。 */
export function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  loading = false,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      type={asChild ? undefined : type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {loading && !asChild ? (
        <FormIcon icon="ri:loader-4-line" slot="inline-start" className="dxf-animate-spin" />
      ) : null}
      {children}
    </Comp>
  )
}
