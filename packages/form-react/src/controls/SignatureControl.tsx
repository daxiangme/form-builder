import { useRef, useState, type PointerEvent } from 'react'
import type {
  DesignerField,
  DesignerRuntimeAdapters,
  FormRuntimeAdapterContext,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { formatFormMessage } from '../lib/messages'
import { Button } from '../ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { FormUnavailableState } from '../primitives/StateViews'

/** 手写签名控件属性。 */
export interface SignatureControlProps {
  /** 字段定义。 */
  field: DesignerField
  /** 当前受控值（base64 图片或 assetId）。 */
  value: unknown
  /** 值变更回调。 */
  onChange: (value: string) => void
  /** 是否禁用。 */
  disabled?: boolean
  /** 是否设计态。 */
  designMode?: boolean
  /** 宿主 Adapter 集合。 */
  adapters?: DesignerRuntimeAdapters
  /** 宿主运行上下文。 */
  adapterContext?: FormRuntimeAdapterContext
  /** 运行警告回调。 */
  onWarning?: (message: string) => void
}

/** 内部手写签名控件，支持画板弹层、清空、个人签名复用与资产上传失败关闭。 */
export function SignatureControl({
  field,
  value,
  onChange,
  disabled = false,
  designMode = false,
  adapters,
  adapterContext = {},
  onWarning,
}: SignatureControlProps) {
  const { messages } = useFormReactContext()
  const [open, setOpen] = useState(false)
  const [hasStroke, setHasStroke] = useState(false)
  const [saving, setSaving] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)

  const usesAsset = field.configuration.storageMode === 'ASSET'
  const lineWidth =
    typeof field.configuration.lineWidth === 'number' ? field.configuration.lineWidth : 2
  const penColor =
    typeof field.configuration.penColor === 'string' ? field.configuration.penColor : '#111827'
  const allowPersonal = field.configuration.allowPersonalSignatureReuse === true
  const currentValue = typeof value === 'string' ? value : ''

  if (!designMode && usesAsset && !adapters?.asset) {
    return (
      <FormUnavailableState
        capability={messages.signatureAssetCapability}
        reason={messages.signatureAssetMissingReason}
        preservedSummary={currentValue || undefined}
      />
    )
  }

  const getPoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height,
    }
  }

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    canvas.setPointerCapture(event.pointerId)
    drawingRef.current = true
    const pt = getPoint(event)
    ctx.beginPath()
    ctx.moveTo(pt.x, pt.y)
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = penColor
    setHasStroke(true)
  }

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const pt = getPoint(event)
    ctx.lineTo(pt.x, pt.y)
    ctx.stroke()
  }

  const handlePointerUp = () => {
    drawingRef.current = false
  }

  const clearCanvas = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasStroke(false)
  }

  const confirmCanvas = async () => {
    const canvas = canvasRef.current
    if (!canvas || !hasStroke) return
    const dataUrl = canvas.toDataURL('image/png')
    if (!usesAsset) {
      onChange(dataUrl)
      setOpen(false)
      return
    }
    if (!adapters?.asset) return
    setSaving(true)
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error(messages.signatureExportFailed)
      const file = new File([blob], `signature-${Date.now()}.png`, { type: 'image/png' })
      const asset = await adapters.asset.upload({
        file,
        fieldId: field.id,
        fieldCode: field.key,
        context: adapterContext,
      })
      onChange(asset.assetId)
      setOpen(false)
    } catch (error) {
      onWarning?.(error instanceof Error ? error.message : messages.signatureUploadFailed)
    } finally {
      setSaving(false)
    }
  }

  const handleReusePersonal = async () => {
    if (!adapters?.personalSignature) {
      onWarning?.(messages.personalSignatureMissing)
      return
    }
    try {
      const result = await adapters.personalSignature.reuse({
        fieldId: field.id,
        fieldCode: field.key,
        context: adapterContext,
      })
      const next = result?.assetId || result?.downloadUrl || ''
      if (next) onChange(next)
    } catch (error) {
      onWarning?.(error instanceof Error ? error.message : messages.personalSignatureFailed)
    }
  }

  return (
    <div data-slot="signature-control" className="dxf:flex dxf:flex-col dxf:gap-2">
      <div className="dxf:flex dxf:flex-wrap dxf:items-center dxf:gap-2">
        <Button
          variant="outline"
          disabled={disabled || designMode}
          onClick={() => {
            setHasStroke(false)
            setOpen(true)
          }}
        >
          <FormIcon icon="ri:quill-pen-line" slot="inline-start" />
          {currentValue ? messages.resignButton : messages.signButton}
        </Button>
        {allowPersonal && !disabled && !designMode ? (
          <Button variant="ghost" size="sm" onClick={() => void handleReusePersonal()}>
            {messages.usePersonalSignature}
          </Button>
        ) : null}
        {currentValue && !disabled && !designMode ? (
          <Button variant="ghost" size="sm" onClick={() => onChange('')}>
            {messages.clear}
          </Button>
        ) : null}
      </div>

      {currentValue && currentValue.startsWith('data:image/') ? (
        <img
          src={currentValue}
          alt={field.label}
          className="dxf:h-20 dxf:w-fit dxf:rounded-control dxf:border dxf:border-border dxf:bg-background dxf:object-contain dxf:p-1"
        />
      ) : currentValue ? (
        <span className="dxf:font-mono dxf:text-caption dxf:text-muted-foreground">
          {formatFormMessage(messages.signedSummary, { value: currentValue })}
        </span>
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{field.label || messages.signatureTitle}</DialogTitle>
          </DialogHeader>
          <DialogBody className="dxf:flex dxf:flex-col dxf:gap-2">
            <canvas
              ref={canvasRef}
              width={560}
              height={220}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="dxf:w-full dxf:touch-none dxf:rounded-control dxf:border dxf:border-border dxf:bg-background"
            />
            <span className="dxf:text-caption dxf:text-muted-foreground">
              {messages.signatureCanvasHint}
            </span>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={clearCanvas}>
              {messages.clear}
            </Button>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {messages.cancel}
            </Button>
            <Button loading={saving} disabled={!hasStroke} onClick={() => void confirmCanvas()}>
              {messages.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
