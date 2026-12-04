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
      v-if="definitionProvider"
      v-model="definitionVisible"
      :title="definitionTitle"
      :provider="definitionProvider"
      :field-id="field.id"
      :field-code="field.key"
      :component-type="field.componentType"
      :parameters="parameters"
      :adapter-context="adapterContext"
      :control-radius="controlRadius"
      @confirm="openRecords"
      @runtime-warning="(message: string) => emit('runtime-warning', message)"
    />

    <DesignerPickerDialog
      v-if="recordProvider"
      v-model="recordVisible"
      :title="recordTitle"
      :provider="recordProvider"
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
  FORM_PICKER_COMPACT_DIALOG_WIDTH,
  FORM_PICKER_DEFINITION_COLUMNS,
  parseDesignerReferenceLookupBinding,
  projectDesignerPickerAssignmentSource,
  projectDesignerPickerFieldValue,
  resolveDesignerPickerConditions,
  resolveFormPickerProvider,
  resolveFormPickerRecordProvider,
  runFormPickerDefinitionQuery,
} from '@daxiangme/form-core'
import type {
  DesignerField,
  DesignerPickerFieldValue,
  DesignerRadiusValue,
  FormPickerDefinitionItem,
  FormPickerListProvider,
  FormPickerProvider,
  FormPickerRecordProvider,
  FormPickerRow,
  FormReferenceLookupSubject,
  FormRuntimeAdapterContext,
} from '@daxiangme/form-core'
import FormButton from '../infrastructure/FormButton.vue'
import { useFormLocale } from '../infrastructure/use-form-locale'
import DesignerPickerDialog from './DesignerPickerDialog.vue'
import { pickerProvidersKey } from './session-rendering-context'

defineOptions({ name: 'DesignerReferenceLookupField' })

const props = withDefaults(
  defineProps<{
    /** 当前字段值；单选为对象，多选为数组。 */
    modelValue: unknown
    /** 当前字段定义。 */
    field: DesignerField
    /** 引用主体，决定弹窗文案与展示名校验。 */
    subject: FormReferenceLookupSubject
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
  parseDesignerReferenceLookupBinding(props.field.configuration.lookup),
)
const sourceCode = computed(() => binding.value.source.code)
const provider = computed<FormPickerProvider | undefined>(() =>
  resolveFormPickerProvider(readPickerProviders?.(), sourceCode.value),
)
const unavailableReason = computed(() =>
  sourceCode.value
    ? formLocale.text('lookupProviderMissing', { code: sourceCode.value })
    : formLocale.text('lookupProviderUnbound'),
)
const definitionTitle = computed(() =>
  props.subject === 'PROCESS'
    ? formLocale.text('definitionTitleProcess')
    : formLocale.text('definitionTitleForm'),
)
const definitionProvider = computed<FormPickerListProvider | undefined>(() => {
  if (provider.value?.shape !== 'REFERENCE') return undefined
  const stage = provider.value.definitions
  const boundCode = sourceCode.value
  const context = props.adapterContext
  return {
    shape: 'LIST',
    title: stage.title || definitionTitle.value,
    dialogWidth: FORM_PICKER_COMPACT_DIALOG_WIDTH,
    searchPlaceholder: stage.searchPlaceholder || formLocale.text('searchDefinition'),
    columns: stage.columns ?? FORM_PICKER_DEFINITION_COLUMNS,
    rowKey: 'code',
    labelKey: 'name',
    async search(query) {
      const result = await runFormPickerDefinitionQuery(stage, {
        keyword: query.keyword,
        ...(boundCode ? { boundCode } : {}),
        context,
      })
      return { items: result.items, ...(result.reason ? { reason: result.reason } : {}) }
    },
  }
})
const selected = computed<DesignerPickerFieldValue[]>(() => {
  if (Array.isArray(props.modelValue)) return props.modelValue.filter(isPickerValue)
  return isPickerValue(props.modelValue) ? [props.modelValue] : []
})
const displayText = computed(() =>
  selected.value.map((item) => item.label).join(formLocale.text('listSeparator')),
)
const placeholder = computed(() =>
  props.subject === 'PROCESS'
    ? formLocale.text('placeholderSelectProcessInstance')
    : formLocale.text('placeholderSelectFormRecord'),
)
const parameters = computed(() => ({ ...props.field.configuration }))
const conditions = computed(() =>
  resolveDesignerPickerConditions(binding.value.conditions, props.fieldValues),
)
const definitionVisible = ref(false)
const recordVisible = ref(false)
const recordProvider = ref<FormPickerRecordProvider>()
const definition = ref<FormPickerDefinitionItem>()
const recordTitle = computed(
  () =>
    definition.value?.name ||
    recordProvider.value?.title ||
    (props.subject === 'PROCESS'
      ? formLocale.text('recordTitleProcess')
      : formLocale.text('recordTitleForm')),
)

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
  const current = provider.value
  if (!current) {
    emit('runtime-warning', unavailableReason.value)
    return
  }
  definition.value = undefined
  if (current.shape === 'REFERENCE') {
    definitionVisible.value = true
    return
  }
  recordProvider.value = current
  recordVisible.value = true
}

async function openRecords(rows: FormPickerRow[]): Promise<void> {
  const row = rows[0]
  const current = provider.value
  if (!row || !current) return
  const picked: FormPickerDefinitionItem = {
    code: row.id,
    name: row.label,
    ...(typeof row.values.description === 'string' ? { description: row.values.description } : {}),
    ...(typeof row.values.revision === 'number' ? { revision: row.values.revision } : {}),
  }
  definition.value = picked
  definitionVisible.value = false
  try {
    recordProvider.value = await resolveFormPickerRecordProvider(current, picked)
    recordVisible.value = true
  } catch (reason) {
    emit(
      'runtime-warning',
      reason instanceof Error ? reason.message : formLocale.text('resolveRecordProviderFailed'),
    )
  }
}

function confirm(rows: FormPickerRow[]): void {
  const values: DesignerPickerFieldValue[] = []
  for (const row of rows) {
    if (props.subject === 'PROCESS' && (!row.label || row.label === row.id)) {
      emit('runtime-warning', formLocale.text('processDisplayNameInvalid'))
      return
    }
    const label =
      row.label || projectDesignerPickerFieldValue(row, binding.value.returnMappings).label
    values.push({ id: row.id, label })
  }
  recordVisible.value = false
  emit('update:modelValue', props.multiple ? values : (values[0] ?? null))
  const last = rows.at(-1)
  if (last) emit('apply-field-assignments', projectDesignerPickerAssignmentSource(last))
}
</script>
