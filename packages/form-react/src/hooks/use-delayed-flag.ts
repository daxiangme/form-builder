import { useEffect, useState } from 'react'

/** 默认骨架展示延迟（200ms），与宿主 `DxListView` 规则一致。 */
export const FORM_LOADING_DELAY_MS = 200

/**
 * 延迟展示加载态标志，避免 200ms 内完成的快速请求闪烁骨架。
 *
 * 当 `active` 变为 `false` 时立即关闭；放入 React `<Activity>` 隐藏时清理定时器，不产生后台泄漏。
 *
 * @param active 当前是否处于加载中。
 * @param delayMs 延迟毫秒数，默认 200ms。
 * @returns 是否应当展示骨架。
 */
export function useDelayedFlag(active: boolean, delayMs = FORM_LOADING_DELAY_MS): boolean {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!active) return
    const timer = window.setTimeout(() => {
      setReady(true)
    }, delayMs)
    return () => {
      window.clearTimeout(timer)
      setReady(false)
    }
  }, [active, delayMs])

  return active && ready
}
