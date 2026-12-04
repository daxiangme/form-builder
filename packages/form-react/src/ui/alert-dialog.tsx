import { useRef } from 'react'
import { AlertDialog as AlertDialogPrimitive } from 'radix-ui'
import { useFormReactContext } from '../context/FormReactContext'
import { Button } from './button'

/** 内部受控二次确认对话框属性。 */
export interface ConfirmAlertDialogProps {
  /** 是否打开。 */
  open: boolean
  /** 开关变更回调。 */
  onOpenChange: (open: boolean) => void
  /** 对话框标题。 */
  title: string
  /** 详细说明。 */
  description?: string
  /** 确认按钮文案，默认取上下文文案。 */
  confirmText?: string
  /** 取消按钮文案，默认取上下文文案。 */
  cancelText?: string
  /** 是否危险确认（确认按钮危险实色，初始焦点默认落于取消按钮）。 */
  destructive?: boolean
  /** 确认回调。 */
  onConfirm: () => void
}

/** 内部标准 384px 二次确认对话框，初始焦点落在取消按钮以防止误删。 */
export function ConfirmAlertDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText,
  cancelText,
  destructive = true,
  onConfirm,
}: ConfirmAlertDialogProps) {
  const { getPortalContainer, messages } = useFormReactContext()
  const cancelRef = useRef<HTMLButtonElement | null>(null)

  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialogPrimitive.Portal container={getPortalContainer() ?? undefined}>
        <AlertDialogPrimitive.Overlay className="dx-form-portal dxf-animate-fade-in dxf:fixed dxf:inset-0 dxf:z-[70] dxf:bg-black/30" />
        <AlertDialogPrimitive.Content
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            cancelRef.current?.focus()
          }}
          className="dx-form-portal dxf-animate-dialog dxf:fixed dxf:top-1/2 dxf:left-1/2 dxf:z-[70] dxf:w-[min(384px,calc(100vw-32px))] dxf:-translate-x-1/2 dxf:-translate-y-1/2 dxf:rounded-popover dxf:border dxf:border-border dxf:bg-popover dxf:p-5 dxf:text-foreground dxf:shadow-popover dxf:outline-none"
        >
          <AlertDialogPrimitive.Title className="dxf:text-title dxf:font-semibold">
            {title}
          </AlertDialogPrimitive.Title>
          {description ? (
            <AlertDialogPrimitive.Description className="dxf:mt-2 dxf:text-body dxf:text-muted-foreground">
              {description}
            </AlertDialogPrimitive.Description>
          ) : null}
          <div className="dxf:mt-5 dxf:flex dxf:justify-end dxf:gap-2">
            <AlertDialogPrimitive.Cancel asChild>
              <Button ref={cancelRef} variant="outline">
                {cancelText ?? messages.cancel}
              </Button>
            </AlertDialogPrimitive.Cancel>
            <AlertDialogPrimitive.Action asChild>
              <Button variant={destructive ? 'destructive-solid' : 'default'} onClick={onConfirm}>
                {confirmText ?? messages.confirm}
              </Button>
            </AlertDialogPrimitive.Action>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  )
}
