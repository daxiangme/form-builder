import { computed } from 'vue'
import { useLocale } from 'element-plus'
import {
  interpolateFormLocaleMessage,
  readFormLocaleOverrides,
  resolveFormLocaleMessages,
  type ElFormLocaleMessageKey,
} from './form-locale-messages'

/**
 * 按当前 Element Plus 语言包解析组件自有文案。
 *
 * 跟随 `ElConfigProvider`、`app.use(ElementPlus, { locale })` 或本包的 `locale`。
 * 宿主可在语言包里写 `el.daxiangForm` 覆盖单条。
 */
export function useFormLocale() {
  const { locale, lang } = useLocale()
  const messages = computed(() => ({
    ...resolveFormLocaleMessages(lang.value),
    ...readFormLocaleOverrides(locale.value),
  }))

  function text(key: ElFormLocaleMessageKey, vars?: Record<string, string | number>): string {
    return interpolateFormLocaleMessage(messages.value[key], vars)
  }

  return { lang, messages, text }
}
