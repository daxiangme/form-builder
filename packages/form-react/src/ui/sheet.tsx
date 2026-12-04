import type { ComponentProps, CSSProperties, ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'
import { Button } from './button'

/** 侧滑面板宽度档位。 */
export type FormSheetSize = 'md' | 'lg'

const SHEET_WIDTH_VAR: Readonly<Record<FormSheetSize, string>> = {
  md: 'var(--dx-form-sheet-md)',
  lg: 'var(--dx-form-sheet-lg)',
}

/** 内部右侧侧滑面板根组件。 */
export function Sheet(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="sheet" {...props} />
}

/** 内部右侧侧滑面板内容容器。 */
export function SheetContent({
  className,
  children,
  size = 'md',
  style,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & { size?: FormSheetSize }) {
  const { getPortalContainer, messages } = useFormReactContext()
  const mergedStyle = {
    '--dxf-sheet-width': SHEET_WIDTH_VAR[size],
    ...style,
  } as CSSProperties

  return (
    <DialogPrimitive.Portal container={getPortalContainer() ?? undefined}>
      <DialogPrimitive.Overlay className="dx-form-portal dxf-animate-fade-in dxf:fixed dxf:inset-0 dxf:z-50 dxf:bg-black/30" />
      <DialogPrimitive.Content
        data-slot="sheet-content"
        data-size={size}
        style={mergedStyle}
        className={cn(
          'dx-form-portal dxf-sheet-content dxf-animate-sheet-right dxf:fixed dxf:inset-y-0 dxf:right-0 dxf:z-50 dxf:flex dxf:flex-col dxf:border-l dxf:border-border dxf:bg-popover dxf:text-foreground dxf:shadow-popover dxf:outline-none',
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={messages.close}
            className="dxf:absolute dxf:top-3 dxf:right-3"
          >
            <FormIcon icon="ri:close-line" />
          </Button>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

/** 侧滑面板页眉。 */
export function SheetHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-header"
      className={cn(
        'dxf:flex dxf:shrink-0 dxf:flex-col dxf:gap-1 dxf:border-b dxf:border-border dxf:px-5 dxf:py-3.5 dxf:pr-12',
        className,
      )}
      {...props}
    />
  )
}

/** 侧滑面板唯一滚动内容区。 */
export function SheetBody({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      data-slot="sheet-body"
      className={cn('dxf:min-h-0 dxf:flex-1 dxf:overflow-y-auto dxf:p-5', className)}
    >
      {children}
    </div>
  )
}

/** 侧滑面板页脚。 */
export function SheetFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn(
        'dxf:flex dxf:shrink-0 dxf:items-center dxf:justify-end dxf:gap-2 dxf:border-t dxf:border-border dxf:px-5 dxf:py-3',
        className,
      )}
      {...props}
    />
  )
}

/** 侧滑面板标题。 */
export function SheetTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="sheet-title"
      className={cn('dxf:text-title dxf:font-semibold', className)}
      {...props}
    />
  )
}
