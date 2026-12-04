<template>
  <ElConfigProvider v-if="resolvedLocale" :locale="resolvedLocale">
    <slot />
  </ElConfigProvider>
  <slot v-else />
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { formElementPlusLocaleKey, type ElFormElementPlusLocale } from './form-element-plus-locale'
import { mergeFormElementPlusLocale } from './form-locale-messages'

defineOptions({ name: 'FormConfigProvider' })

const props = defineProps<{
  /**
   * Element Plus 语言包。
   *
   * 未传时使用插件安装时的 `locale`；都未传则不包裹，跟随宿主的 `ElConfigProvider` 或 `app.use(ElementPlus, { locale })`。
   */
  locale?: ElFormElementPlusLocale
}>()

const injected = inject(formElementPlusLocaleKey, undefined)
const resolvedLocale = computed(() => {
  const locale = props.locale ?? injected
  return locale ? mergeFormElementPlusLocale(locale) : undefined
})
</script>
