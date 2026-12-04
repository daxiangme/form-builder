/** 设计画布的受控视口档位。 */
export type DesignerCanvasViewportPreset =
  'FIT' | 'PC_1920' | 'PC_1440' | 'PC_1280' | 'PC_1024' | 'MOBILE_440' | 'MOBILE_375'

/** 工作区本地偏好；该对象不属于设计文档、命令历史或脏状态。 */
export interface DesignerWorkbenchPreferences {
  /** 偏好结构版本。 */
  version: 1
  /** 左侧面板是否折叠。 */
  leftCollapsed: boolean
  /** 右侧面板是否折叠。 */
  rightCollapsed: boolean
  /** 左侧面板宽度（px）。 */
  leftWidth: number
  /** 右侧面板宽度（px）。 */
  rightWidth: number
  /** 是否显示画布栅格辅助线。 */
  gridVisible: boolean
  /** 画布视口档位。 */
  viewport: DesignerCanvasViewportPreset
}

/** 宿主可注入的偏好存储端口，避免组件内部直接访问浏览器存储。 */
export interface FormPreferenceStorageAdapter {
  /** 读取键对应的序列化文本；不存在时返回 `null`。 */
  getItem(key: string): string | null
  /** 写入键对应的序列化文本。 */
  setItem(key: string, value: string): void
  /** 可选移除指定键。 */
  removeItem?(key: string): void
}

const STORAGE_PREFIX = 'dx-form:designer-workbench:v1:'
const LEGACY_STORAGE_PREFIX = 'daxiang-form:designer-workbench:v1:'
const DEFAULT_PREFERENCES: DesignerWorkbenchPreferences = {
  version: 1,
  leftCollapsed: false,
  rightCollapsed: false,
  leftWidth: 280,
  rightWidth: 380,
  gridVisible: false,
  viewport: 'FIT',
}

/**
 * 创建内存态偏好存储实现；宿主未注入偏好存储端口时作为默认回退。
 *
 * @returns 不依赖浏览器存储的内存端口实例。
 */
export function createMemoryPreferenceStorage(): FormPreferenceStorageAdapter {
  const store = new Map<string, string>()
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value)
    },
    removeItem: (key) => {
      store.delete(key)
    },
  }
}

/**
 * 获取默认工作区偏好副本。
 *
 * @returns 默认偏好对象。
 */
export function createDefaultDesignerWorkbenchPreferences(): DesignerWorkbenchPreferences {
  return { ...DEFAULT_PREFERENCES }
}

/**
 * 读取当前文档隔离的工作区偏好；存储缺失或内容非法时回退默认值且不抛出。
 *
 * @param documentId 当前设计文档标识。
 * @param storage 宿主注入的偏好存储端口；缺省时返回默认值。
 * @returns 规范化后的工作区偏好。
 */
export function loadDesignerWorkbenchPreferences(
  documentId: string,
  storage?: FormPreferenceStorageAdapter,
): DesignerWorkbenchPreferences {
  if (!storage) return { ...DEFAULT_PREFERENCES }
  try {
    const raw =
      storage.getItem(storageKey(documentId)) ?? storage.getItem(legacyStorageKey(documentId))
    if (!raw) return { ...DEFAULT_PREFERENCES }
    const source = JSON.parse(raw) as unknown
    if (!isRecord(source) || source.version !== 1) return { ...DEFAULT_PREFERENCES }
    return {
      version: 1,
      leftCollapsed: source.leftCollapsed === true,
      rightCollapsed: source.rightCollapsed === true,
      leftWidth: clampNumber(source.leftWidth, 240, 360, DEFAULT_PREFERENCES.leftWidth),
      rightWidth: clampNumber(source.rightWidth, 320, 480, DEFAULT_PREFERENCES.rightWidth),
      gridVisible: source.gridVisible === true,
      viewport: isViewportPreset(source.viewport) ? source.viewport : 'FIT',
    }
  } catch {
    return { ...DEFAULT_PREFERENCES }
  }
}

/**
 * 保存工作区偏好；未注入存储端口或存储异常时静默忽略，不阻断编辑。
 *
 * @param documentId 当前设计文档标识。
 * @param preferences 待保存的工作区偏好。
 * @param storage 宿主注入的偏好存储端口。
 */
export function saveDesignerWorkbenchPreferences(
  documentId: string,
  preferences: DesignerWorkbenchPreferences,
  storage?: FormPreferenceStorageAdapter,
): void {
  if (!storage) return
  try {
    storage.setItem(storageKey(documentId), JSON.stringify(preferences))
  } catch {
    // 工作区偏好不是业务数据，存储失败不阻断编辑与保存。
  }
}

/**
 * 将视口档位转换为画布设备和固定宽度；`FIT` 返回 `width: undefined` 表示自适应。
 *
 * @param preset 视口档位。
 * @returns 设备类型及可选固定宽度。
 */
export function resolveDesignerViewportPreset(preset: DesignerCanvasViewportPreset): {
  device: 'desktop' | 'mobile'
  width?: number
} {
  if (preset === 'FIT') return { device: 'desktop' }
  if (preset === 'MOBILE_440') return { device: 'mobile', width: 440 }
  if (preset === 'MOBILE_375') return { device: 'mobile', width: 375 }
  return {
    device: 'desktop',
    width: Number(preset.slice('PC_'.length)),
  }
}

function storageKey(documentId: string): string {
  return `${STORAGE_PREFIX}${encodeURIComponent(documentId || 'standalone')}`
}

function legacyStorageKey(documentId: string): string {
  return `${LEGACY_STORAGE_PREFIX}${encodeURIComponent(documentId || 'standalone')}`
}

function clampNumber(value: unknown, minimum: number, maximum: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(minimum, Math.min(maximum, Math.round(value)))
    : fallback
}

function isViewportPreset(value: unknown): value is DesignerCanvasViewportPreset {
  return ['FIT', 'PC_1920', 'PC_1440', 'PC_1280', 'PC_1024', 'MOBILE_440', 'MOBILE_375'].includes(
    String(value),
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
