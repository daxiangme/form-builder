<template>
  <div class="designer-structured-picker-editor">
    <template v-if="!hideSource">
      <ElFormItem label="宿主选择器">
        <ElSelect
          :model-value="binding.source.code"
          filterable
          clearable
          placeholder="选择宿主注册的数据选择器"
          @update:model-value="patchSource({ code: String($event ?? '') })"
        >
          <ElOption
            v-for="item in providerOptions"
            :key="item.code"
            :label="item.label"
            :value="item.code"
          />
        </ElSelect>
      </ElFormItem>
      <p v-if="sourceHint" class="designer-structured-picker-editor__hint">{{ sourceHint }}</p>
    </template>

    <template v-if="columnOptions.length">
      <header>选择器提供的列</header>
      <div class="designer-structured-picker-editor__columns">
        <ElTag
          v-for="column in columnOptions"
          :key="column.code"
          effect="plain"
          :disable-transitions="true"
        >
          {{ column.label }}
        </ElTag>
      </div>
      <p class="designer-structured-picker-editor__hint">
        列、树形与取数由宿主 Provider 声明，表单只保存过滤条件与回填映射。
      </p>
    </template>

    <header>查询条件</header>
    <div
      v-for="(condition, index) in binding.conditions"
      :key="condition.id"
      class="designer-structured-picker-editor__condition"
    >
      <ElSelect
        v-if="columnOptions.length"
        :model-value="condition.column"
        filterable
        allow-create
        placeholder="列编码"
        @update:model-value="updateCondition(index, { column: String($event ?? '') })"
      >
        <ElOption
          v-for="column in columnOptions"
          :key="column.code"
          :label="column.label"
          :value="column.code"
        />
      </ElSelect>
      <ElInput
        v-else
        :model-value="condition.column"
        placeholder="列编码"
        @update:model-value="updateCondition(index, { column: $event })"
      />
      <ElSelect
        :model-value="condition.dataType"
        @update:model-value="updateCondition(index, { dataType: $event })"
      >
        <ElOption label="文本" value="STRING" />
        <ElOption label="数字" value="NUMBER" />
        <ElOption label="布尔" value="BOOLEAN" />
        <ElOption label="日期" value="DATE" />
        <ElOption label="日期时间" value="DATETIME" />
      </ElSelect>
      <ElSelect
        :model-value="condition.comparator"
        @update:model-value="updateCondition(index, { comparator: $event })"
      >
        <ElOption
          v-for="item in comparators"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </ElSelect>
      <ElSelect
        :model-value="condition.valueSource.type"
        @update:model-value="changeValueSource(index, String($event))"
      >
        <ElOption label="固定值" value="FIXED" />
        <ElOption label="表单字段" value="FIELD" />
        <ElOption label="字典" value="DICTIONARY" />
        <ElOption label="日期" value="DATE" />
        <ElOption label="动态参数" value="DYNAMIC_PARAM" />
      </ElSelect>
      <ElInput
        v-if="condition.valueSource.type === 'FIXED'"
        :model-value="String(condition.valueSource.value ?? '')"
        placeholder="固定值"
        @update:model-value="
          updateCondition(index, { valueSource: { type: 'FIXED', value: $event } })
        "
      />
      <ElSelect
        v-else-if="condition.valueSource.type === 'FIELD'"
        :model-value="condition.valueSource.fieldId"
        filterable
        placeholder="字段"
        @update:model-value="
          updateCondition(index, { valueSource: { type: 'FIELD', fieldId: String($event) } })
        "
      >
        <ElOption
          v-for="field in fieldCandidates"
          :key="field.id"
          :label="field.label"
          :value="field.id"
        />
      </ElSelect>
      <ElInput
        v-else-if="condition.valueSource.type === 'DICTIONARY'"
        :model-value="condition.valueSource.dictionaryKey"
        placeholder="字典编码"
        @update:model-value="
          updateCondition(index, { valueSource: { type: 'DICTIONARY', dictionaryKey: $event } })
        "
      />
      <ElSelect
        v-else-if="condition.valueSource.type === 'DATE'"
        :model-value="condition.valueSource.expression"
        @update:model-value="
          updateCondition(index, { valueSource: { type: 'DATE', expression: $event } })
        "
      >
        <ElOption label="今天" value="TODAY" />
        <ElOption label="此刻" value="NOW" />
      </ElSelect>
      <ElInput
        v-else
        :model-value="
          condition.valueSource.type === 'DYNAMIC_PARAM' ? condition.valueSource.paramCode : ''
        "
        placeholder="参数编码"
        @update:model-value="
          updateCondition(index, { valueSource: { type: 'DYNAMIC_PARAM', paramCode: $event } })
        "
      />
      <FormButton link type="danger" icon="ri:delete-bin-line" @click="removeCondition(index)" />
    </div>
    <FormButton link icon="ri:add-line" @click="addCondition">添加条件</FormButton>

    <header>回填映射</header>
    <div
      v-for="(mapping, index) in binding.returnMappings"
      :key="`map-${index}`"
      class="designer-structured-picker-editor__row"
    >
      <ElSelect
        v-if="columnOptions.length"
        :model-value="mapping.sourceColumn"
        filterable
        allow-create
        placeholder="源列"
        @update:model-value="updateMapping(index, { sourceColumn: String($event ?? '') })"
      >
        <ElOption
          v-for="column in columnOptions"
          :key="column.code"
          :label="column.label"
          :value="column.code"
        />
      </ElSelect>
      <ElInput
        v-else
        :model-value="mapping.sourceColumn"
        placeholder="源列"
        @update:model-value="updateMapping(index, { sourceColumn: $event })"
      />
      <ElSelect
        :model-value="mapping.targetFieldId"
        filterable
        clearable
        placeholder="目标字段"
        @update:model-value="updateMapping(index, { targetFieldId: String($event ?? '') })"
      >
        <ElOption
          v-for="field in fieldCandidates"
          :key="field.id"
          :label="field.label"
          :value="field.id"
        />
      </ElSelect>
      <ElSelect
        :model-value="mapping.role ?? 'VALUE'"
        @update:model-value="
          updateMapping(index, { role: $event === 'VALUE' ? undefined : $event })
        "
      >
        <ElOption label="普通回填" value="VALUE" />
        <ElOption label="主键" value="PRIMARY_KEY" />
        <ElOption label="展示名" value="DISPLAY_NAME" />
      </ElSelect>
      <FormButton link type="danger" icon="ri:delete-bin-line" @click="removeMapping(index)" />
    </div>
    <FormButton link icon="ri:add-line" @click="addMapping">添加回填</FormButton>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  createDesignerPickerCondition,
  createDesignerPickerReturnMapping,
  parseDesignerStructuredPickerBinding,
  resolveDesignerCatalogReferences,
  FORM_PICKER_SHAPE_LABELS,
  readFormPickerColumns,
  resolveFormPickerProvider,
} from '@daxiangme/form-core'
import type {
  DesignerPickerCondition,
  DesignerPickerReturnMapping,
  DesignerStructuredPickerBinding,
  FormDesignerCatalogs,
  FormPickerProviderMap,
} from '@daxiangme/form-core'
import FormButton from '../infrastructure/FormButton.vue'

defineOptions({ name: 'DesignerStructuredPickerEditor' })

const props = withDefaults(
  defineProps<{
    /** 字段 `configuration.picker` 当前值。 */
    modelValue: unknown
    /** 设计器目录，用于在未注入 Provider 时列出已发布编码。 */
    catalogs?: FormDesignerCatalogs
    /** 宿主注册的数据选择器，用于列出可选编码与列。 */
    pickerProviders?: FormPickerProviderMap
    /** 可作为条件取值与回填目标的字段。 */
    fieldCandidates?: Array<{ id: string; label: string }>
    /** 引用类控件在外层选已发布定义，这里隐藏来源选择。 */
    hideSource?: boolean
  }>(),
  { fieldCandidates: () => [], hideSource: false },
)
const emit = defineEmits<{ 'update:modelValue': [value: DesignerStructuredPickerBinding] }>()
const binding = computed(() => parseDesignerStructuredPickerBinding(props.modelValue))
const provider = computed(() =>
  resolveFormPickerProvider(props.pickerProviders, binding.value.source.code),
)
const providerOptions = computed(() => {
  const options = new Map<string, string>()
  for (const [code, item] of Object.entries(props.pickerProviders ?? {})) {
    options.set(code, item.title ? `${item.title}（${code}）` : code)
  }
  for (const item of resolveDesignerCatalogReferences(props.catalogs, 'OPTION_SOURCE')) {
    if (!options.has(item.code)) options.set(item.code, `${item.name}（${item.code}）`)
  }
  const current = binding.value.source.code
  if (current && !options.has(current)) options.set(current, `${current}（未注册）`)
  return [...options].map(([code, label]) => ({ code, label }))
})
const columnOptions = computed(() =>
  readFormPickerColumns(provider.value).map((column) => ({
    code: column.code,
    label: column.label ? `${column.label}（${column.code}）` : column.code,
  })),
)
const sourceHint = computed(() => {
  const code = binding.value.source.code
  if (!code) return '选择宿主已注册的选择器编码；运行期由 pickerProviders 提供列与取数'
  if (!props.pickerProviders || Object.keys(props.pickerProviders).length === 0) {
    return '当前设计器未注入 pickerProviders，无法预读列定义；运行态仍按宿主注册结果渲染'
  }
  if (!provider.value) return `宿主未注册 ${code}，运行态选择动作会失败关闭`
  const shape = FORM_PICKER_SHAPE_LABELS[provider.value.shape]
  return `当前形态：${shape}。列、树形与取数由宿主 Provider 声明，表单只保存过滤条件与回填映射。`
})
const comparators = [
  { label: '等于', value: 'EQ' },
  { label: '不等于', value: 'NE' },
  { label: '大于', value: 'GT' },
  { label: '大于等于', value: 'GTE' },
  { label: '小于', value: 'LT' },
  { label: '小于等于', value: 'LTE' },
  { label: '包含', value: 'LIKE' },
  { label: '属于', value: 'IN' },
  { label: '不属于', value: 'NOT_IN' },
  { label: '为空', value: 'IS_NULL' },
  { label: '不为空', value: 'IS_NOT_NULL' },
]

function commit(next: DesignerStructuredPickerBinding): void {
  emit('update:modelValue', next)
}

function patchSource(patch: Partial<DesignerStructuredPickerBinding['source']>): void {
  commit({ ...binding.value, source: { ...binding.value.source, ...patch } })
}

function updateCondition(index: number, patch: Partial<DesignerPickerCondition>): void {
  const conditions = binding.value.conditions.map((item, itemIndex) =>
    itemIndex === index ? { ...item, ...patch } : item,
  )
  commit({ ...binding.value, conditions })
}

function changeValueSource(index: number, type: string): void {
  if (type === 'FIELD') {
    updateCondition(index, {
      valueSource: { type: 'FIELD', fieldId: props.fieldCandidates[0]?.id ?? '' },
    })
    return
  }
  if (type === 'DICTIONARY') {
    updateCondition(index, { valueSource: { type: 'DICTIONARY', dictionaryKey: '' } })
    return
  }
  if (type === 'DATE') {
    updateCondition(index, { valueSource: { type: 'DATE', expression: 'TODAY' } })
    return
  }
  if (type === 'DYNAMIC_PARAM') {
    updateCondition(index, { valueSource: { type: 'DYNAMIC_PARAM', paramCode: '' } })
    return
  }
  updateCondition(index, { valueSource: { type: 'FIXED', value: '' } })
}

function addCondition(): void {
  commit({
    ...binding.value,
    conditions: [...binding.value.conditions, createDesignerPickerCondition()],
  })
}

function removeCondition(index: number): void {
  commit({
    ...binding.value,
    conditions: binding.value.conditions.filter((_, itemIndex) => itemIndex !== index),
  })
}

function updateMapping(index: number, patch: Partial<DesignerPickerReturnMapping>): void {
  const returnMappings = binding.value.returnMappings.map((item, itemIndex) =>
    itemIndex === index ? { ...item, ...patch } : item,
  )
  commit({ ...binding.value, returnMappings })
}

function addMapping(): void {
  commit({
    ...binding.value,
    returnMappings: [...binding.value.returnMappings, createDesignerPickerReturnMapping()],
  })
}

function removeMapping(index: number): void {
  commit({
    ...binding.value,
    returnMappings: binding.value.returnMappings.filter((_, itemIndex) => itemIndex !== index),
  })
}
</script>

<style scoped>
.designer-structured-picker-editor {
  display: grid;
  gap: var(--dx-form-space-2);
}

.designer-structured-picker-editor header {
  margin-top: var(--dx-form-space-2);
  color: var(--el-text-color-regular);
  font-size: 12px;
}

.designer-structured-picker-editor__hint {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.designer-structured-picker-editor__columns {
  display: flex;
  flex-wrap: wrap;
  gap: var(--dx-form-space-1);
}

.designer-structured-picker-editor__row,
.designer-structured-picker-editor__condition {
  display: grid;
  gap: var(--dx-form-space-2);
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)) auto;
  align-items: center;
}
</style>
