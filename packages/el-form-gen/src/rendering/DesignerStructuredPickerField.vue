<template>
  <div class="dx-form-picker-field">
    <ElInput
      class="dx-form-picker-field__input"
      :model-value="displayText"
      :placeholder="placeholder"
      readonly
      :disabled="disabled"
    >
      <template #append>
        <FormButton :disabled="disabled || !provider" :icon="icon" @click="open">
          {{ buttonText }}
        </FormButton>
      </template>
    </ElInput>
    <small v-if="!provider && !disabled" class="dx-form-picker-field__hint">
      {{ unavailableReason }}
    </small>
    <DesignerPickerDialog
      v-if="provider"
      v-model="visible"
      :title="buttonText"
      :provider="provider"
      :multiple="multiple"
      :max-selections="maxSelections"
      :field-id="field.id"
      :field-code="field.key"
      :component-type="field.componentType"
      :parameters="parameters"
      :conditions="conditions"
      :adapter-context="adapterContext"
      :control-radius="controlRadius"
      @confirm="confirm"
      @runtime-warning="(message: string) => emit('runtime-warning', message)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import {
  createDirectoryPickerProvider,
  parseDesignerStructuredPickerBinding,
  projectDesignerPickerAssignmentSource,
  projectDesignerPickerFieldValue,
  resolveDesignerPickerConditions,
  resolveFormPickerProvider,
} from '@daxiangme/form-core'
import type {
  DesignerField,
  DesignerPickerFieldValue,
  DesignerRadiusValue,
  FormDirectoryAdapter,
  FormPickerProvider,
  FormPickerRow,
  FormRuntimeAdapterContext,
} from '@daxiangme/form-core'
import FormButton from '../infrastructure/FormButton.vue'
import { useFormLocale } from '../infrastructure/use-form-locale'
import DesignerPickerDialog from './DesignerPickerDialog.vue'
import { pickerProvidersKey } from './session-rendering-context'

defineOptions({ name: 'DesignerStructuredPickerField' })

const props = withDefaults(
  defineProps<{
    /** 当前字段值；单选为对象，多选为数组。 */
    modelValue: unknown
    /** 当前字段定义。 */
    field: DesignerField
    /** 触发按钮图标。 */
    icon: string
    /** 触发按钮文字。 */
    buttonText: string
    /** 只读或设计态时禁用交互。 */
    disabled: boolean
    /** 是否多选。 */
    multiple: boolean
    /** 多选上限；0 表示不限制。 */
    maxSelections?: number
    /**
     * 目录兼容端口。
     *
     * 人员、角色、组织与岗位未注册 Provider 时，用它合成名称与说明两列的选择器。
     */
    directoryAdapter?: FormDirectoryAdapter
    /** 不写入表单文档的宿主上下文。 */
    adapterContext?: FormRuntimeAdapterContext
    /** 当前作用域字段值，用于求解联动过滤条件。 */
    fieldValues?: Record<string, unknown>
    /** 控件圆角。 */
    controlRadius?: DesignerRadiusValue
  }>(),
  {
    maxSelections: 0,
    adapterContext: () => ({}),
    fieldValues: () => ({}),
  },
)
const emit = defineEmits<{
  'update:modelValue': [value: DesignerPickerFieldValue | DesignerPickerFieldValue[] | null]
  'apply-field-assignments': [source: Record<string, unknown>]
  'runtime-warning': [message: string]
}>()

const formLocale = useFormLocale()
const readPickerProviders = inject(pickerProvidersKey, undefined)
const binding = computed(() =>
  parseDesignerStructuredPickerBinding(props.field.configuration.picker),
)
const sourceCode = computed(() => binding.value.source.code)
const provider = computed<FormPickerProvider | undefined>(() => {
  const registered = resolveFormPickerProvider(readPickerProviders?.(), sourceCode.value)
  if (registered) return registered
  if (!props.directoryAdapter) return undefined
  return createDirectoryPickerProvider(
    props.directoryAdapter,
    sourceCode.value || props.field.componentType,
    props.buttonText,
  )
})
const unavailableReason = computed(() =>
  sourceCode.value
    ? formLocale.text('pickerProviderMissing', { code: sourceCode.value })
    : formLocale.text('pickerProviderUnbound'),
)
const selected = computed<DesignerPickerFieldValue[]>(() => {
  if (Array.isArray(props.modelValue)) return props.modelValue.filter(isPickerValue)
  return isPickerValue(props.modelValue) ? [props.modelValue] : []
})
const displayText = computed(() =>
  selected.value.map((item) => item.label).join(formLocale.text('listSeparator')),
)
const placeholder = computed(() =>
  props.multiple
    ? formLocale.text('placeholderSelectData')
    : formLocale.text('placeholderUnselected'),
)
const parameters = computed(() => ({ ...props.field.configuration }))
const conditions = computed(() =>
  resolveDesignerPickerConditions(binding.value.conditions, props.fieldValues),
)
const visible = ref(false)

function isPickerValue(value: unknown): value is DesignerPickerFieldValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as DesignerPickerFieldValue).id === 'string' &&
    typeof (value as DesignerPickerFieldValue).label === 'string'
  )
}

function open(): void {
  if (props.disabled) return
  if (!provider.value) {
    emit('runtime-warning', unavailableReason.value)
    return
  }
  visible.value = true
}

function confirm(rows: FormPickerRow[]): void {
  const values = rows.map((row) =>
    projectDesignerPickerFieldValue(row, binding.value.returnMappings),
  )
  emit('update:modelValue', props.multiple ? values : (values[0] ?? null))
  const last = rows.at(-1)
  if (last) emit('apply-field-assignments', projectDesignerPickerAssignmentSource(last))
}
</script>
