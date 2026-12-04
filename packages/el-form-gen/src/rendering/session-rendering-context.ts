import type { InjectionKey } from 'vue'
import type { FormPickerProviderMap } from '@daxiangme/form-core'

/** 内部渲染树共享的提交入口；旧事件请求使用与动作栏相同的投影流程。 */
export const sessionSubmitKey: InjectionKey<() => Promise<void>> = Symbol('form-session-submit')

/**
 * 内部渲染树共享的数据选择器注册表。
 *
 * 选择类控件层级很深，用 provide / inject 传递避免逐层透传时漏传。
 */
export const pickerProvidersKey: InjectionKey<() => FormPickerProviderMap> =
  Symbol('form-picker-providers')
