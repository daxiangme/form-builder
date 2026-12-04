import { useCallback, useSyncExternalStore } from 'react'
import type {
  DesignerCommandEngine,
  DesignerEngineSnapshot,
  DesignerRuntimeSession,
  DesignerRuntimeSnapshot,
} from '@daxiangme/form-core'

/**
 * 订阅 `@daxiangme/form-core` 运行会话的不可变快照。
 *
 * 基于 `useSyncExternalStore`，严格兼容 React 19 `StrictMode`、React Compiler 与 `<Activity>`。
 *
 * @param session 由宿主或表单组件持有的运行会话。
 * @returns 最新会话快照。
 */
export function useRuntimeSessionSnapshot(
  session: DesignerRuntimeSession,
): DesignerRuntimeSnapshot {
  const subscribe = useCallback(
    (onStoreChange: () => void) => session.subscribe(onStoreChange),
    [session],
  )
  const getSnapshot = useCallback(() => session.getSnapshot(), [session])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/**
 * 订阅 `@daxiangme/form-core` 设计器命令引擎快照。
 *
 * @param engine 无框架命令引擎实例。
 * @returns 最新命令引擎快照（含文档、选中节点、脏状态与撤销栈状态）。
 */
export function useDesignerEngineSnapshot(engine: DesignerCommandEngine): DesignerEngineSnapshot {
  const subscribe = useCallback(
    (onStoreChange: () => void) => engine.subscribe(onStoreChange),
    [engine],
  )
  const getSnapshot = useCallback(() => engine.getSnapshot(), [engine])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
