<template>
  <div class="designer-catalog-reference-select">
    <ElSelect
      :model-value="modelValue || undefined"
      filterable
      clearable
      :disabled="disabled"
      :placeholder="placeholder"
      @update:model-value="emit('update:modelValue', typeof $event === 'string' ? $event : '')"
    >
      <ElOption
        v-for="item in options"
        :key="item.code"
        :label="item.name"
        :value="item.code"
        :disabled="item.enabled === false && item.code !== modelValue"
      />
    </ElSelect>
    <small v-if="hint" class="designer-catalog-reference-select__hint">{{ hint }}</small>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  findDesignerCatalogReference,
  isDesignerCatalogReferenceEnabled,
  resolveDesignerCatalogReferences,
} from '@daxiangme/form-core'
import type { DesignerResourceReferenceType, FormDesignerCatalogs } from '@daxiangme/form-core'

defineOptions({ name: 'DesignerCatalogReferenceSelect' })

const props = withDefaults(
  defineProps<{
    modelValue: string
    catalogs?: FormDesignerCatalogs
    resourceType: DesignerResourceReferenceType
    placeholder?: string
    emptyReason?: string
  }>(),
  { placeholder: '从宿主目录选择', emptyReason: '当前未传入对应宿主目录' },
)
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const options = computed(() => resolveDesignerCatalogReferences(props.catalogs, props.resourceType))
const selected = computed(() =>
  findDesignerCatalogReference(props.catalogs, props.resourceType, props.modelValue),
)
const disabled = computed(() => options.value.length === 0)
const hint = computed(() => {
  if (options.value.length === 0) return props.emptyReason
  if (selected.value && !isDesignerCatalogReferenceEnabled(selected.value)) {
    return `「${selected.value.name}」已停用，请改选其他项`
  }
  return selected.value?.description ?? ''
})
</script>

<style scoped>
.designer-catalog-reference-select,
.designer-catalog-reference-select :deep(.el-select) {
  width: 100%;
}

.designer-catalog-reference-select__hint {
  display: block;
  margin-top: var(--dx-form-space-1);
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
</style>
