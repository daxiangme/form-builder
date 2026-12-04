<template>
  <div class="designer-reference-lookup-editor">
    <ElFormItem :label="resourceType === 'PROCESS' ? '已发布流程' : '已发布表单'">
      <DesignerCatalogReferenceSelect
        :model-value="binding.source.code"
        :catalogs="catalogs"
        :resource-type="resourceType"
        :placeholder="resourceType === 'PROCESS' ? '选择已发布流程' : '选择已发布表单'"
        empty-reason="请通过 catalogs.resources 注入已发布定义"
        @update:model-value="patchSource({ code: $event })"
      />
    </ElFormItem>
    <DesignerStructuredPickerEditor
      :model-value="pickerModel"
      :catalogs="catalogs"
      :picker-providers="pickerProviders"
      :field-candidates="fieldCandidates"
      hide-source
      @update:model-value="syncFromPicker"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { parseDesignerReferenceLookupBinding } from '@daxiangme/form-core'
import type {
  DesignerReferenceLookupBinding,
  DesignerStructuredPickerBinding,
  FormDesignerCatalogs,
  FormPickerProviderMap,
} from '@daxiangme/form-core'
import DesignerCatalogReferenceSelect from './DesignerCatalogReferenceSelect.vue'
import DesignerStructuredPickerEditor from './DesignerStructuredPickerEditor.vue'

defineOptions({ name: 'DesignerReferenceLookupEditor' })

const props = withDefaults(
  defineProps<{
    /** 字段 `configuration.lookup` 当前值。 */
    modelValue: unknown
    /** 设计器目录，用于列出已发布表单或流程。 */
    catalogs?: FormDesignerCatalogs
    /** 宿主注册的数据选择器，用于预读记录列。 */
    pickerProviders?: FormPickerProviderMap
    /** 可作为条件取值与回填目标的字段。 */
    fieldCandidates?: Array<{ id: string; label: string }>
    /** 引用主体。 */
    resourceType?: 'FORM' | 'PROCESS'
  }>(),
  { fieldCandidates: () => [], resourceType: 'FORM' },
)
const emit = defineEmits<{ 'update:modelValue': [value: DesignerReferenceLookupBinding] }>()
const binding = computed(() => parseDesignerReferenceLookupBinding(props.modelValue))
const pickerModel = computed<DesignerStructuredPickerBinding>(() => ({ ...binding.value }))

function patchSource(patch: Partial<DesignerReferenceLookupBinding['source']>): void {
  emit('update:modelValue', { ...binding.value, source: { ...binding.value.source, ...patch } })
}

function syncFromPicker(next: DesignerStructuredPickerBinding): void {
  emit('update:modelValue', {
    source: binding.value.source,
    conditions: next.conditions,
    returnMappings: next.returnMappings,
  })
}
</script>

<style scoped>
.designer-reference-lookup-editor {
  display: grid;
  gap: var(--dx-form-space-2);
}
</style>
