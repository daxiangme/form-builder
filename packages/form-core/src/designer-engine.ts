import {
  cloneDesignerDocument,
  decodeDesignerDocument,
  serializeDesignerDocument,
} from './designer-document'
import type { DesignerDocument, DesignerDocumentDecodeResult } from './types'

/** 无框架设计器命令引擎的不可变观察快照，适配 React `useSyncExternalStore` 与 Vue 响应式封装。 */
export interface DesignerEngineSnapshot {
  /** 当前文档对象。 */
  readonly document: DesignerDocument
  /** 当前选中布局节点 ID；未选中时为空字符串。 */
  readonly selectedNodeId: string
  /** 当前文档相对于最近保存基线是否存在未保存改动。 */
  readonly dirty: boolean
  /** 是否存在可撤销的历史快照。 */
  readonly canUndo: boolean
  /** 是否存在可重做的历史快照。 */
  readonly canRedo: boolean
  /** 单调递增修订号，每次快照变化递增。 */
  readonly revision: number
}

/** 独立无框架设计器命令引擎。文档之外的路由、接口和权限状态不得进入该模块。 */
export interface DesignerCommandEngine {
  /** 读取当前不可变快照。 */
  getSnapshot(): DesignerEngineSnapshot
  /** 订阅快照变化；返回取消订阅函数。 */
  subscribe(listener: (snapshot: DesignerEngineSnapshot) => void): () => void
  /** 更新当前选中节点 ID。 */
  setSelectedNodeId(nodeId: string): void
  /** 在克隆草稿中执行原子修改并提交一个历史快照。 */
  execute(mutation: (draft: DesignerDocument) => void): void
  /** 记录外部拖拽库已经完成的受控文档修改并提交历史快照。 */
  commitExternalMutation(nextDocument?: DesignerDocument): void
  /** 替换完整文档；`keepHistory` 为真时作为可撤销命令提交，否则重置历史与干净基线。 */
  replaceDocument(next: DesignerDocument, keepHistory?: boolean): void
  /** 撤销最近一次命令。 */
  undo(): void
  /** 重做最近一次被撤销的命令。 */
  redo(): void
  /** 将当前文档标记为已保存基线。 */
  markClean(): void
}

/**
 * 创建文档快照驱动的无框架命令引擎。
 *
 * @param initialDocument 初始独立设计文档。
 * @param historyLimit 最大历史快照数量，默认 80。
 * @returns 可供 Vue 与 React 工作台共同装配的命令引擎实例。
 */
export function createDesignerEngine(
  initialDocument: DesignerDocument,
  historyLimit = 80,
): DesignerCommandEngine {
  let document = cloneDesignerDocument(initialDocument)
  let selectedNodeId = ''
  const initialSerialized = serializeDesignerDocument(document)
  let history: string[] = [initialSerialized]
  let historyIndex = 0
  let cleanSnapshot = initialSerialized
  let revision = 0
  const listeners = new Set<(snapshot: DesignerEngineSnapshot) => void>()

  let cachedSnapshot: DesignerEngineSnapshot = buildSnapshot()

  function buildSnapshot(): DesignerEngineSnapshot {
    return Object.freeze({
      document,
      selectedNodeId,
      dirty: serializeDesignerDocument(document) !== cleanSnapshot,
      canUndo: historyIndex > 0,
      canRedo: historyIndex < history.length - 1,
      revision,
    })
  }

  function emit(): void {
    revision += 1
    cachedSnapshot = buildSnapshot()
    for (const listener of [...listeners]) listener(cachedSnapshot)
  }

  function commitDocument(next: DesignerDocument): void {
    const serialized = serializeDesignerDocument(next)
    const current = history[historyIndex]
    document = next
    if (serialized === current) {
      emit()
      return
    }
    history = history.slice(0, historyIndex + 1)
    history.push(serialized)
    if (history.length > historyLimit) history.shift()
    historyIndex = history.length - 1
    emit()
  }

  function restoreSnapshot(serialized: string): void {
    const parsed = JSON.parse(serialized) as unknown
    const decoded = decodeDesignerDocument(parsed)
    document = decoded.document ?? cloneDesignerDocument(parsed as DesignerDocument)
    if (!selectedNodeExists(document, selectedNodeId)) selectedNodeId = ''
    emit()
  }

  return {
    getSnapshot() {
      return cachedSnapshot
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setSelectedNodeId(nodeId) {
      if (selectedNodeId === nodeId) return
      selectedNodeId = nodeId
      emit()
    },
    execute(mutation) {
      const draft = cloneDesignerDocument(document)
      mutation(draft)
      commitDocument(draft)
    },
    commitExternalMutation(nextDocument) {
      commitDocument(cloneDesignerDocument(nextDocument ?? document))
    },
    replaceDocument(next, keepHistory = false) {
      if (keepHistory) {
        commitDocument(cloneDesignerDocument(next))
        return
      }
      const cloned = cloneDesignerDocument(next)
      const serialized = serializeDesignerDocument(cloned)
      document = cloned
      history = [serialized]
      historyIndex = 0
      cleanSnapshot = serialized
      selectedNodeId = ''
      emit()
    },
    undo() {
      if (historyIndex <= 0) return
      historyIndex -= 1
      restoreSnapshot(history[historyIndex]!)
    },
    redo() {
      if (historyIndex >= history.length - 1) return
      historyIndex += 1
      restoreSnapshot(history[historyIndex]!)
    },
    markClean() {
      const serialized = serializeDesignerDocument(document)
      if (cleanSnapshot === serialized) return
      cleanSnapshot = serialized
      emit()
    },
  }
}

/**
 * 将未知导入文本解码为可替换设计文档。
 *
 * @param source 待解析的 JSON 文本。
 * @returns 解码结果及诊断列表。
 */
export function decodeDesignerImport(source: string): DesignerDocumentDecodeResult {
  try {
    return decodeDesignerDocument(JSON.parse(source) as unknown)
  } catch {
    return {
      diagnostics: [
        { severity: 'ERROR', code: 'IMPORT_JSON', message: '导入文件不是合法 JSON', path: '$' },
      ],
    }
  }
}

function selectedNodeExists(document: DesignerDocument, nodeId: string): boolean {
  if (!nodeId) return false
  const visit = (nodes: DesignerDocument['uiSchema']['root']): boolean => {
    for (const node of nodes) {
      if (node.id === nodeId) return true
      if (node.nodeType === 'CONTAINER' && node.slots.some((slot) => visit(slot.children)))
        return true
    }
    return false
  }
  return [
    document.uiSchema.root,
    ...document.uiSchema.overlays.map((overlay) => overlay.root),
  ].some(visit)
}
