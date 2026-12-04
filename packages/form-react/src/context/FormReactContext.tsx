import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import type { IconifyIcon } from '@iconify/react/offline'
import { Tooltip as TooltipPrimitive } from 'radix-ui'
import {
  DEFAULT_FORM_REACT_MESSAGES,
  resolveFormReactMessages,
  type FormReactMessages,
} from '../lib/messages'

/** 宿主可注入的自定义图标解析器；用于在离线子集之外解析业务自定义图标。 */
export type FormReactIconResolver = (iconName: string) => IconifyIcon | undefined

/** React 表单组件共享配置上下文。 */
export interface FormReactContextValue {
  /** 是否处于已挂载的 `FormReactProvider` 作用域内。 */
  hasProvider: boolean
  /** 合并后的界面文案表。 */
  messages: FormReactMessages
  /** 宿主指定的弹出层挂载容器；缺省时回退到顶层 `body` 下的 `.dx-form-portal`。 */
  portalContainer?: HTMLElement | null
  /** 获取实际生效的弹层挂载容器。 */
  getPortalContainer: () => HTMLElement | null
  /** IANA 时区标识，例如 `Asia/Shanghai`。 */
  timeZone?: string
  /** 当前文档词条语言代码，默认 `'zh-CN'`。 */
  locale: string
  /** 可选自定义图标解析器。 */
  iconResolver?: FormReactIconResolver
}

const FormReactContext = createContext<FormReactContextValue>({
  hasProvider: false,
  messages: { ...DEFAULT_FORM_REACT_MESSAGES },
  portalContainer: undefined,
  getPortalContainer: () => null,
  locale: 'zh-CN',
})

/** `FormReactProvider` 属性。 */
export interface FormReactProviderProps {
  /** 宿主覆盖的部分文案。 */
  messages?: Partial<FormReactMessages>
  /** 宿主指定的弹层挂载容器（用于嵌在宿主 Dialog/Sheet 内时保证定位与焦点）。 */
  portalContainer?: HTMLElement | null
  /** 宿主 IANA 时区标识。 */
  timeZone?: string
  /** 当前文档词条语言代码，默认 `'zh-CN'`。 */
  locale?: string
  /** 可选离线自定义图标解析器。 */
  iconResolver?: FormReactIconResolver
  /** 容器附加类名。 */
  className?: string
  /** 子树内容。 */
  children: ReactNode
}

/**
 * `@daxiangme/form-react` 根作用域提供器。
 *
 * 挂出 `.dx-form` 样式命名空间；未显式传入 `portalContainer` 且处于顶层时，
 * 在 `document.body` 下维护独立 `.dx-form-portal` 挂载点，避免被弹窗 `overflow: hidden` 或 `transform` 裁剪；
 * 嵌套使用时自动继承外层弹层挂载点。
 */
export function FormReactProvider({
  messages,
  portalContainer,
  timeZone,
  locale = 'zh-CN',
  iconResolver,
  className,
  children,
}: FormReactProviderProps) {
  const parent = useContext(FormReactContext)
  const bodyPortalRef = useRef<HTMLDivElement | null>(null)
  const fallbackPortalRef = useRef<HTMLDivElement | null>(null)
  const resolvedMessages = useMemo(() => resolveFormReactMessages(messages), [messages])

  const shouldCreateBodyPortal = !parent.hasProvider && portalContainer === undefined

  useEffect(() => {
    if (!shouldCreateBodyPortal || typeof window === 'undefined') return
    const el = window.document.createElement('div')
    el.className = 'dx-form-portal'
    el.dataset.slot = 'portal-root'
    window.document.body.appendChild(el)
    bodyPortalRef.current = el
    return () => {
      bodyPortalRef.current = null
      el.remove()
    }
  }, [shouldCreateBodyPortal])

  const contextValue = useMemo<FormReactContextValue>(
    () => ({
      hasProvider: true,
      messages: resolvedMessages,
      portalContainer: portalContainer ?? parent.portalContainer,
      getPortalContainer: () => {
        if (portalContainer !== undefined) return portalContainer
        if (parent.hasProvider) return parent.getPortalContainer()
        return bodyPortalRef.current ?? fallbackPortalRef.current
      },
      timeZone: timeZone ?? parent.timeZone,
      locale,
      iconResolver: iconResolver ?? parent.iconResolver,
    }),
    [resolvedMessages, portalContainer, parent, timeZone, locale, iconResolver],
  )

  const content = (
    <div className={className ? `dx-form ${className}` : 'dx-form'}>
      {children}
      {!parent.hasProvider && portalContainer === undefined ? (
        <div ref={fallbackPortalRef} className="dx-form-portal" data-slot="portal-fallback" />
      ) : null}
    </div>
  )

  return (
    <FormReactContext.Provider value={contextValue}>
      {parent.hasProvider ? (
        content
      ) : (
        <TooltipPrimitive.Provider delayDuration={180}>{content}</TooltipPrimitive.Provider>
      )}
    </FormReactContext.Provider>
  )
}

/** 读取当前 React 表单配置上下文。 */
export function useFormReactContext(): FormReactContextValue {
  return useContext(FormReactContext)
}
