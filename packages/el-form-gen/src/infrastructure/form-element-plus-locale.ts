import type { InjectionKey } from 'vue'
import type { Language } from 'element-plus/es/locale'

/**
 * Element Plus 语言包。
 *
 * 与 `element-plus/es/locale/lang/*` 导出的对象相同，例如 `zh-cn`、`en`、`zh-tw`。
 * 宿主把项目里已在用的那份原样传入；分页等控件走语言包本身，查询 / 重置 / 确认选择等组件文案按 `name` 切换。
 */
export type ElFormElementPlusLocale = Language

/** 插件 `install` 时注入的默认语言，组件 `locale` 未传时使用。 */
export const formElementPlusLocaleKey: InjectionKey<ElFormElementPlusLocale | undefined> = Symbol(
  'el-form-element-plus-locale',
)
