import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import {
  createDesignerEngine,
  decodeDesignerImport,
  type DesignerDocument,
  type DesignerEngineSnapshot,
} from '@daxiangme/form-core'

export { decodeDesignerImport }

/** 独立设计器命令引擎。文档之外的路由、接口和权限状态不得进入该模块。 */
export interface DesignerEngine {
  document: Ref<DesignerDocument>
  selectedNodeId: Ref<string>
  dirty: Readonly<Ref<boolean>>
  canUndo: Readonly<Ref<boolean>>
  canRedo: Readonly<Ref<boolean>>
  execute: (mutation: (draft: DesignerDocument) => void) => void
  commitExternalMutation: () => void
  replaceDocument: (document: DesignerDocument, keepHistory?: boolean) => void
  undo: () => void
  redo: () => void
  markClean: () => void
}

/**
 * 创建文档快照驱动的命令引擎（底层委托给 `@daxiangme/form-core` 的 `createDesignerEngine`）。
 *
 * @param initialDocument 初始独立设计文档。
 * @param historyLimit 最大历史快照数量。
 * @returns 可由工作台装配的命令、历史、选择和脏状态。
 */
export function useDesignerEngine(
  initialDocument: DesignerDocument,
  historyLimit = 80,
): DesignerEngine {
  const core = createDesignerEngine(initialDocument, historyLimit)
  const snapshot = shallowRef<DesignerEngineSnapshot>(core.getSnapshot())
  const document = shallowRef<DesignerDocument>(snapshot.value.document)
  const selectedNodeId = ref<string>(snapshot.value.selectedNodeId)

  core.subscribe((next) => {
    snapshot.value = next
    document.value = next.document
    if (selectedNodeId.value !== next.selectedNodeId) selectedNodeId.value = next.selectedNodeId
  })

  watch(selectedNodeId, (nextId) => {
    if (core.getSnapshot().selectedNodeId !== nextId) core.setSelectedNodeId(nextId)
  })

  const dirty = computed(() => snapshot.value.dirty)
  const canUndo = computed(() => snapshot.value.canUndo)
  const canRedo = computed(() => snapshot.value.canRedo)

  return {
    document,
    selectedNodeId,
    dirty,
    canUndo,
    canRedo,
    execute: (mutation) => core.execute(mutation),
    commitExternalMutation: () => core.commitExternalMutation(document.value),
    replaceDocument: (next, keepHistory) => core.replaceDocument(next, keepHistory),
    undo: () => core.undo(),
    redo: () => core.redo(),
    markClean: () => core.markClean(),
  }
}
