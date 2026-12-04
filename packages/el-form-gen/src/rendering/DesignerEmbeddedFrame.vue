<template>
  <div class="designer-embedded-frame">
    <strong>{{ title || '外部页面' }}</strong>
    <small v-if="summary">{{ summary }}</small>
    <iframe
      v-if="url"
      :src="url"
      :title="title || '外部页面'"
      :style="{ height: `${height}px` }"
      :sandbox="sandbox"
    />
    <small v-else class="designer-embedded-frame__error">{{ error || '尚未解析受控页面' }}</small>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import type { FormEmbeddedResourceAdapter, FormRuntimeAdapterContext } from '@daxiangme/form-core'

defineOptions({ name: 'DesignerEmbeddedFrame' })

const props = withDefaults(
  defineProps<{
    /** 无障碍标题。 */
    title: string
    /** 目录中的受控资源编码；运行期由 Adapter 解析为 HTTPS 地址。 */
    resourceCode: string
    /** 内嵌高度，单位像素。 */
    height: number
    /** 是否允许表单提交。 */
    allowForms: boolean
    /** 是否允许弹出窗口。 */
    allowPopups: boolean
    /** 是否允许脚本。 */
    allowScripts: boolean
    /** 把资源编码解析为真实 URL 的端口。 */
    adapter?: FormEmbeddedResourceAdapter
    /** 不写入文档的宿主上下文。 */
    adapterContext?: FormRuntimeAdapterContext
  }>(),
  { adapterContext: () => ({}) },
)
const emit = defineEmits<{ 'runtime-warning': [message: string] }>()
const url = ref('')
const summary = ref('')
const error = ref('')
const sandbox = computed(() => {
  const tokens = ['allow-same-origin']
  if (props.allowForms) tokens.push('allow-forms')
  if (props.allowPopups) tokens.push('allow-popups')
  if (props.allowScripts) tokens.push('allow-scripts')
  return tokens.join(' ')
})

async function resolve(): Promise<void> {
  url.value = ''
  summary.value = ''
  if (!props.resourceCode) {
    error.value = '尚未选择受控资源，页面未加载'
    return
  }
  if (!props.adapter) {
    error.value = '当前宿主未提供页面解析 Adapter，第三方页面未加载'
    emit('runtime-warning', error.value)
    return
  }
  try {
    const result = await props.adapter.resolve({
      resourceCode: props.resourceCode,
      context: props.adapterContext,
    })
    if (!result.url.startsWith('https://')) {
      error.value = '解析结果不是 HTTPS 地址，页面未加载'
      emit('runtime-warning', error.value)
      return
    }
    url.value = result.url
    summary.value = result.sandboxSummary
    error.value = ''
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '受控页面解析失败'
    emit('runtime-warning', error.value)
  }
}

onMounted(() => {
  void resolve()
})
watch(
  () => [props.resourceCode, props.adapter],
  () => {
    void resolve()
  },
)
</script>

<style scoped>
.designer-embedded-frame {
  display: grid;
  gap: var(--dx-form-space-1);
}

.designer-embedded-frame iframe {
  width: 100%;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
  background: var(--el-bg-color);
}

.designer-embedded-frame__error {
  color: var(--el-color-danger);
}
</style>
