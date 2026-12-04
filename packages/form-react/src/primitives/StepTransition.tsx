import type { ReactNode } from 'react'
import { AnimatePresence, LazyMotion, domAnimation, m } from 'motion/react'
import { FORM_EASE_EXIT, FORM_EASE_STANDARD, useFormMotionDurationSeconds } from '../lib/motion'

/** 步骤共享轴过渡组件属性。 */
export interface FormStepTransitionProps {
  /** 当前步骤键，仅在该键变化时播放过渡。 */
  stepKey: string | number
  /** 方向：`1` 表示下一步（右进左出），`-1` 表示上一步（左进右出）。 */
  direction: 1 | -1
  /** 当前步骤内容。 */
  children: ReactNode
}

/**
 * 步骤条共享轴过渡组件（遵循 UI-43 与宿主 `DxStepTransition` 规范）。
 *
 * 容器顶边固定，进入时长取 `spatial`，退出取 `0.7` 倍，透明度在 30% 处错开；减弱动效时直接切换。
 */
export function FormStepTransition({ stepKey, direction, children }: FormStepTransitionProps) {
  const spatial = useFormMotionDurationSeconds('spatial')
  const exitDuration = spatial * 0.7
  const offset = spatial === 0 ? 0 : 24 * direction

  return (
    <LazyMotion features={domAnimation}>
      <div className="dxf:relative dxf:overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout" custom={direction}>
          <m.div
            key={stepKey}
            initial={{ opacity: spatial === 0 ? 1 : 0, x: offset }}
            animate={{
              opacity: 1,
              x: 0,
              transition: {
                x: { duration: spatial, ease: [...FORM_EASE_STANDARD] },
                opacity: {
                  duration: spatial * 0.7,
                  delay: spatial * 0.3,
                  ease: [...FORM_EASE_STANDARD],
                },
              },
            }}
            exit={{
              opacity: 0,
              x: -offset,
              transition: {
                x: { duration: exitDuration, ease: [...FORM_EASE_EXIT] },
                opacity: { duration: exitDuration * 0.3, ease: [...FORM_EASE_EXIT] },
              },
            }}
          >
            {children}
          </m.div>
        </AnimatePresence>
      </div>
    </LazyMotion>
  )
}
