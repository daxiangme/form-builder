import {
  loadDesignerWorkbenchPreferences as loadCorePreferences,
  resolveDesignerViewportPreset,
  saveDesignerWorkbenchPreferences as saveCorePreferences,
  type DesignerCanvasViewportPreset,
  type DesignerWorkbenchPreferences,
  type FormPreferenceStorageAdapter,
} from '@daxiangme/form-core'

export {
  resolveDesignerViewportPreset,
  type DesignerCanvasViewportPreset,
  type DesignerWorkbenchPreferences,
}

function browserStorageFallback(): FormPreferenceStorageAdapter | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

/** 读取当前文档隔离的工作区偏好；优先使用宿主注入存储端口，否则回退浏览器存储或默认值。 */
export function loadDesignerWorkbenchPreferences(
  documentId: string,
  storage?: FormPreferenceStorageAdapter,
): DesignerWorkbenchPreferences {
  return loadCorePreferences(documentId, storage ?? browserStorageFallback())
}

/** 保存工作区偏好；存储不可用时保持当前会话状态。 */
export function saveDesignerWorkbenchPreferences(
  documentId: string,
  preferences: DesignerWorkbenchPreferences,
  storage?: FormPreferenceStorageAdapter,
): void {
  saveCorePreferences(documentId, preferences, storage ?? browserStorageFallback())
}
