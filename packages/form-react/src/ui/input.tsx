import type { ComponentProps } from 'react'
import { cn } from '../lib/cn'

/** 内部 shadcn radix-nova 单行文本输入框（固定 32px 高度）。 */
export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'dxf:flex dxf:h-8 dxf:w-full dxf:min-w-0 dxf:rounded-control dxf:border dxf:border-input dxf:bg-background dxf:px-2.5 dxf:py-1 dxf:text-body dxf:text-foreground dxf:transition-colors dxf:duration-(--dx-form-duration-feedback) dxf:outline-none dxf:placeholder:text-placeholder dxf:focus-visible:border-ring dxf:focus-visible:ring-3 dxf:focus-visible:ring-ring/40 dxf:disabled:cursor-not-allowed dxf:disabled:bg-inset dxf:disabled:text-disabled-foreground dxf:aria-invalid:border-danger dxf:aria-invalid:ring-3 dxf:aria-invalid:ring-danger/20',
        className,
      )}
      {...props}
    />
  )
}

/** 内部 shadcn radix-nova 多行文本输入框。 */
export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'dxf:flex dxf:min-h-16 dxf:w-full dxf:min-w-0 dxf:rounded-control dxf:border dxf:border-input dxf:bg-background dxf:px-2.5 dxf:py-2 dxf:text-body dxf:text-foreground dxf:transition-colors dxf:duration-(--dx-form-duration-feedback) dxf:outline-none dxf:placeholder:text-placeholder dxf:focus-visible:border-ring dxf:focus-visible:ring-3 dxf:focus-visible:ring-ring/40 dxf:disabled:cursor-not-allowed dxf:disabled:bg-inset dxf:disabled:text-disabled-foreground dxf:aria-invalid:border-danger dxf:aria-invalid:ring-3 dxf:aria-invalid:ring-danger/20',
        className,
      )}
      {...props}
    />
  )
}
