import type { ComponentProps, CSSProperties, ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'
import { Button } from './button'

/** 对话框标准宽度档位，遵循 UI-07 与宿主弹层尺寸规范。 */
export type FormDialogSize = 'sm' | 'md' | 'lg' | 'xl'

const DIALOG_WIDTH_VAR: Readonly<Record<FormDialogSize, string>> = {
  sm: 'var(--dx-form-dialog-sm)',
  md: 'var(--dx-form-dialog-md)',
  lg: 'var(--dx-form-dialog-lg)',
  xl: 'var(--dx-form-dialog-xl)',
}

/** 内部对话框根组件。 */
export function Dialog(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

/** 内部对话框触发器。 */
export function DialogTrigger(props: ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

/** 内部对话框关闭按钮容器。 */
export function DialogClose(props: ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

/** 内部对话框内容面板，支持四档尺寸与内部滚动。 */
export function DialogContent({
  className,
  children,
  size = 'md',
  showCloseButton = true,
  style,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & {
  size?: FormDialogSize
  showCloseButton?: boolean
}) {
  const { getPortalContainer, messages } = useFormReactContext()
  const mergedStyle = {
    '--dxf-dialog-width': DIALOG_WIDTH_VAR[size],
    ...style,
  } as CSSProperties

  return (
    <DialogPrimitive.Portal container={getPortalContainer() ?? undefined}>
      <DialogPrimitive.Overlay
        data-slot="dialog-overlay"
        className="dx-form-portal dxf-animate-fade-in dxf:fixed dxf:inset-0 dxf:z-50 dxf:bg-black/30"
      />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        data-size={size}
        style={mergedStyle}
        className={cn(
          'dx-form-portal dxf-dialog-content dxf-animate-dialog dxf:fixed dxf:top-1/2 dxf:left-1/2 dxf:z-50 dxf:flex dxf:-translate-x-1/2 dxf:-translate-y-1/2 dxf:flex-col dxf:overflow-hidden dxf:rounded-popover dxf:border dxf:border-border dxf:bg-popover dxf:text-foreground dxf:shadow-popover dxf:outline-none',
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton ? (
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
        ) : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

/** 内部对话框吸附页眉。 */
export function DialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        'dxf:flex dxf:shrink-0 dxf:flex-col dxf:gap-1 dxf:border-b dxf:border-border dxf:px-5 dxf:py-3.5 dxf:pr-12',
        className,
      )}
      {...props}
    />
  )
}

/** 内部对话框唯一滚动内容区。 */
export function DialogBody({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      data-slot="dialog-body"
      className={cn('dxf:min-h-0 dxf:flex-1 dxf:overflow-y-auto dxf:p-5', className)}
    >
      {children}
    </div>
  )
}

/** 内部对话框吸附页脚操作栏。 */
export function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'dxf:flex dxf:shrink-0 dxf:items-center dxf:justify-end dxf:gap-2 dxf:border-t dxf:border-border dxf:px-5 dxf:py-3',
        className,
      )}
      {...props}
    />
  )
}

/** 内部对话框标题。 */
export function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('dxf:text-title dxf:font-semibold dxf:leading-snug', className)}
      {...props}
    />
  )
}

/** 内部对话框副标题说明。 */
export function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('dxf:text-caption dxf:text-muted-foreground', className)}
      {...props}
    />
  )
}
