import { useEffect, useState } from 'react'

/** 组件内部动效时长档位。 */
export type FormMotionDurationToken = 'feedback' | 'small' | 'panel' | 'spatial'

const FALLBACK_DURATION_MS: Readonly<Record<FormMotionDurationToken, number>> = {
  feedback: 120,
  small: 180,
  panel: 240,
  spatial: 300,
}

/** 标准缓动曲线，与 `--dx-form-ease-standard` 一致。 */
export const FORM_EASE_STANDARD: readonly [number, number, number, number] = [0.4, 0, 0.2, 1]

/** 进入缓动曲线，与 `--dx-form-ease-enter` 一致。 */
export const FORM_EASE_ENTER: readonly [number, number, number, number] = [0, 0, 0.2, 1]

/** 退出缓动曲线，与 `--dx-form-ease-exit` 一致。 */
export const FORM_EASE_EXIT: readonly [number, number, number, number] = [0.4, 0, 1, 1]

/**
 * 判断运行环境是否启用了减弱动效偏好（仅供事件处理或 Effect 中调用）。
 *
 * @returns 开启减弱动效时返回 `true`。
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * 读取指定档位的动效时长（单位：秒），仅供 Effect 或事件处理器中调用。
 *
 * 减弱动效开启时，除 `feedback` 外均直接归零。
 *
 * @param token 动效时长档位。
 * @param element 可选 DOM 元素，用于读取该节点上覆写的 `--dx-form-duration-*`。
 * @returns 换算为秒的动效时长。
 */
export function readFormMotionDurationSeconds(
  token: FormMotionDurationToken,
  element?: Element | null,
): number {
  if (prefersReducedMotion() && token !== 'feedback') return 0
  if (typeof window === 'undefined') return FALLBACK_DURATION_MS[token] / 1000
  const target = element ?? document.querySelector('.dx-form') ?? document.documentElement
  const raw = window.getComputedStyle(target).getPropertyValue(`--dx-form-duration-${token}`).trim()
  if (!raw) return FALLBACK_DURATION_MS[token] / 1000
  if (raw.endsWith('ms')) {
    const ms = Number.parseFloat(raw)
    return Number.isFinite(ms) ? ms / 1000 : FALLBACK_DURATION_MS[token] / 1000
  }
  if (raw.endsWith('s')) {
    const seconds = Number.parseFloat(raw)
    return Number.isFinite(seconds) ? seconds : FALLBACK_DURATION_MS[token] / 1000
  }
  return FALLBACK_DURATION_MS[token] / 1000
}

/**
 * 以符合 React Compiler 纯度的方式订阅动效时长变量与 `prefers-reduced-motion` 变化。
 *
 * 渲染期不直接读写 DOM 或 `getComputedStyle`，仅在 Effect 中同步，兼容 `<Activity>` 清理重建。
 *
 * @param token 动效时长档位。
 * @returns 换算为秒的动效时长。
 */
export function useFormMotionDurationSeconds(token: FormMotionDurationToken): number {
  const [seconds, setSeconds] = useState<number>(() => FALLBACK_DURATION_MS[token] / 1000)

  useEffect(() => {
    const sync = () => {
      setSeconds(readFormMotionDurationSeconds(token))
    }
    sync()
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    media.addEventListener('change', sync)
    return () => {
      media.removeEventListener('change', sync)
    }
  }, [token])

  return seconds
}
