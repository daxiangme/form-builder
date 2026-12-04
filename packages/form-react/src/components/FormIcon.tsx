import { Icon, type IconifyIcon } from '@iconify/react/offline'
import { useFormReactContext } from '../context/FormReactContext'
import { RI_ICON_SUBSET } from '../icons/ri-subset'
import { cn } from '../lib/cn'

/** `FormIcon` 属性。 */
export interface FormIconProps {
  /** Remix 图标名称，支持 `ri:calendar-line` 或不带前缀的图标短名。 */
  icon: string
  /** 附加布局或尺寸类名。 */
  className?: string
  /** 按钮内图标位置标记，对应宿主 `data-icon` 约定。 */
  slot?: 'inline-start' | 'inline-end'
  /** 无障碍标签；缺省时默认 `aria-hidden="true"`。 */
  ariaLabel?: string
}

const FALLBACK_ICON: IconifyIcon = RI_ICON_SUBSET['apps-line'] ?? {
  body: '<path fill="currentColor" d="M6 6h4v4H6zm8 0h4v4h-4zM6 14h4v4H6zm8 0h4v4h-4z"/>',
  width: 24,
  height: 24,
}

/**
 * 离线 Remix 图标组件。
 *
 * 严格使用构建期提取的静态图标对象或宿主注入的离线解析器，运行时零网络请求，也不修改全局 Iconify 注册表。
 */
export function FormIcon({ icon, className, slot, ariaLabel }: FormIconProps) {
  const { iconResolver } = useFormReactContext()
  const normalized = icon.startsWith('ri:') ? icon.slice(3) : icon
  const resolved: IconifyIcon =
    iconResolver?.(icon) ??
    iconResolver?.(normalized) ??
    RI_ICON_SUBSET[normalized] ??
    FALLBACK_ICON

  return (
    <Icon
      icon={resolved}
      data-icon={slot}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      className={cn('dxf:inline-block dxf:size-4 dxf:shrink-0', className)}
    />
  )
}
