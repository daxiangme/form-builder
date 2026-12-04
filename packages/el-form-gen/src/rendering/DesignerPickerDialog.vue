<template>
  <DModal
    v-model="visible"
    dialog-class="dx-form-picker-dialog"
    :title="dialogTitle"
    :width="dialogWidth"
    :cancel-text="formLocale.text('cancel')"
    :confirm-text="formLocale.text('confirmSelection')"
    :confirm-disabled="!canConfirm"
    :close-on-click-modal="false"
    :radius="controlRadius"
    @confirm="confirm"
    @cancel="handleCancel"
  >
    <div class="dx-form-picker" :class="{ 'dx-form-picker--with-aside': leftTreeNodes.length > 0 }">
      <aside v-if="leftTreeNodes.length" class="dx-form-picker__aside" :style="asideStyle">
        <header class="dx-form-picker__aside-title">{{ leftTreeTitle }}</header>
        <button
          type="button"
          class="dx-form-picker__aside-all"
          :class="{ 'is-active': !leftTreeNodeId }"
          @click="selectLeftTree('')"
        >
          {{ formLocale.text('all') }}
        </button>
        <ElTree
          ref="leftTreeRef"
          :data="leftTreeNodes"
          node-key="id"
          highlight-current
          :current-node-key="leftTreeNodeId || undefined"
          default-expand-all
          :expand-on-click-node="false"
          :props="{ label: 'label', children: 'children' }"
          @node-click="(node: FormPickerRow) => selectLeftTree(node.id)"
        />
      </aside>

      <div class="dx-form-picker__main">
        <div class="dx-form-picker__toolbar">
          <ElInput
            v-model="keyword"
            class="dx-form-picker__search"
            clearable
            :placeholder="searchPlaceholder"
            @keyup.enter="search"
          >
            <template #prefix><DxSvgIcon icon="ri:search-line" /></template>
          </ElInput>
          <div class="dx-form-picker__actions">
            <ElButton type="primary" :loading="loading" @click="search">
              {{ formLocale.text('search') }}
            </ElButton>
            <ElButton :disabled="loading" @click="reset">{{ formLocale.text('reset') }}</ElButton>
          </div>
          <span v-if="selectionHint" class="dx-form-picker__hint">{{ selectionHint }}</span>
        </div>

        <p v-if="error" class="dx-form-picker__error">{{ error }}</p>

        <ElTable
          ref="tableRef"
          v-loading="loading"
          class="dx-form-picker__table"
          style="width: 100%"
          :data="items"
          row-key="id"
          max-height="380"
          :highlight-current-row="!multiple"
          :default-expand-all="expandAll"
          :lazy="lazyTree"
          :load="loadChildren"
          :tree-props="treeMode ? { children: 'children', hasChildren: 'hasChildren' } : undefined"
          @current-change="selectSingle"
          @selection-change="selectMultiple"
        >
          <ElTableColumn v-if="multiple" type="selection" width="46" :selectable="isSelectable" />
          <ElTableColumn
            v-for="column in columns"
            :key="column.code"
            :prop="column.code"
            :label="column.label || column.code"
            :width="column.width"
            :min-width="column.width ? undefined : (column.minWidth ?? 120)"
            :align="column.align ?? 'left'"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ formatCell(row, column) }}</template>
          </ElTableColumn>
        </ElTable>

        <ElEmpty
          v-if="!loading && !items.length"
          :description="error || formLocale.text('noMatchingRecords')"
          :image-size="56"
        />
      </div>
    </div>

    <template #footer-leading>
      <ElPagination
        v-if="showPagination"
        class="dx-form-picker__pagination"
        v-model:current-page="pageNo"
        v-model:page-size="pageSize"
        :page-sizes="pageSizes"
        :total="totalCount"
        :disabled="loading"
        layout="total, sizes, prev, pager, next"
        small
        @current-change="load"
        @size-change="changePageSize"
      />
    </template>
  </DModal>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch, type CSSProperties } from 'vue'
import {
  formatFormPickerCell,
  isFormPickerRowSelectable,
  resolveFormPickerRuntimeSpec,
  runFormPickerLeftTreeQuery,
  runFormPickerQuery,
} from '@daxiangme/form-core'
import type {
  DesignerRadiusValue,
  FormPickerColumn,
  FormPickerProvider,
  FormPickerRow,
  FormResolvedPickerCondition,
  FormRuntimeAdapterContext,
} from '@daxiangme/form-core'
import DModal from '../infrastructure/FormModalShell.vue'
import DxSvgIcon from '../infrastructure/FormIcon.vue'
import { useFormLocale } from '../infrastructure/use-form-locale'

defineOptions({ name: 'DesignerPickerDialog' })

const props = withDefaults(
  defineProps<{
    /** 弹窗是否可见。 */
    modelValue: boolean
    /** 兜底标题；Provider 声明 `title` 时优先使用 Provider。 */
    title: string
    /** 宿主注册的数据选择器。 */
    provider: FormPickerProvider
    /** 是否多选。 */
    multiple?: boolean
    /** 多选上限；0 表示不限制。 */
    maxSelections?: number
    /** 触发查询的字段身份。 */
    fieldId: string
    /** 触发查询的字段编码。 */
    fieldCode: string
    /** 触发查询的组件类型。 */
    componentType: string
    /** 组件配置透传，进入 `query.parameters`。 */
    parameters?: Record<string, unknown>
    /** 已按当前表单值求解的过滤条件。 */
    conditions?: FormResolvedPickerCondition[]
    /** 不写入表单文档的宿主上下文。 */
    adapterContext?: FormRuntimeAdapterContext
    /** 弹窗圆角。 */
    controlRadius?: DesignerRadiusValue
  }>(),
  {
    multiple: false,
    maxSelections: 0,
    parameters: () => ({}),
    conditions: () => [],
    adapterContext: () => ({}),
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  confirm: [rows: FormPickerRow[]]
  cancel: []
  'runtime-warning': [message: string]
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})
const keyword = ref('')
const leftTreeNodeId = ref('')
const leftTreeRef = ref<{ setCurrentKey?: (key?: string | number | null) => void }>()
const tableRef = ref<{
  clearSelection?: () => void
  setCurrentRow?: (row?: FormPickerRow) => void
}>()
const leftTreeNodes = ref<FormPickerRow[]>([])
const items = ref<FormPickerRow[]>([])
const selected = ref<FormPickerRow[]>([])
const pageNo = ref(1)
const pageSize = ref(20)
const totalCount = ref(0)
const loading = ref(false)
const error = ref('')
const standardPageSizes = [10, 20, 50, 100]

const formLocale = useFormLocale()
const spec = computed(() => resolveFormPickerRuntimeSpec(props.provider))
const columns = computed<readonly FormPickerColumn[]>(() => spec.value.columns)
const dialogTitle = computed(() => props.provider.title || props.title)
const dialogWidth = computed(() => spec.value.dialogWidth)
const searchPlaceholder = computed(() => {
  if (props.provider.shape !== 'REFERENCE' && props.provider.searchPlaceholder)
    return props.provider.searchPlaceholder
  return formLocale.text('searchPlaceholder')
})
const pageSizes = computed(() => {
  const sizes = new Set<number>(standardPageSizes)
  if (spec.value.pageSize > 0) sizes.add(spec.value.pageSize)
  return [...sizes].sort((a, b) => a - b)
})
const treeMode = computed(() => spec.value.treeMode)
const lazyTree = computed(() => spec.value.lazyTree)
const expandAll = computed(() => spec.value.expandAll)
const leftTreeTitle = computed(() => spec.value.leftTreeTitle)
const asideStyle = computed<CSSProperties>(() => ({
  width: `${spec.value.leftTreeWidth}px`,
}))
const overLimit = computed(
  () => props.multiple && props.maxSelections > 0 && selected.value.length > props.maxSelections,
)
const canConfirm = computed(() => selected.value.length > 0 && !overLimit.value)
const selectionHint = computed(() => {
  if (overLimit.value) return formLocale.text('maxSelections', { count: props.maxSelections })
  if (props.multiple && selected.value.length)
    return formLocale.text('selectedCount', { count: selected.value.length })
  return ''
})
const showPagination = computed(() => spec.value.paginated)

// 引用类控件在选定定义后才挂载弹窗，此时 modelValue 已经是 true，必须 immediate 才会取数。
watch(
  [() => props.modelValue, () => props.provider],
  ([open]) => {
    if (!open) return
    keyword.value = ''
    leftTreeNodeId.value = ''
    selected.value = []
    pageSize.value = spec.value.pageSize
    void loadLeftTree().then(() => {
      clearLeftTreeCurrent()
    })
    void load(1)
  },
  { immediate: true },
)

function formatCell(row: FormPickerRow, column: FormPickerColumn): string {
  return formatFormPickerCell(row, column)
}

function isSelectable(row: FormPickerRow): boolean {
  return isFormPickerRowSelectable(row, props.provider)
}

function search(): void {
  void load(1)
}

function reset(): void {
  keyword.value = ''
  leftTreeNodeId.value = ''
  selected.value = []
  pageSize.value = spec.value.pageSize
  clearLeftTreeCurrent()
  tableRef.value?.clearSelection?.()
  tableRef.value?.setCurrentRow?.()
  void load(1)
}

function changePageSize(size: number): void {
  pageSize.value = size
  void load(1)
}

function selectLeftTree(nodeId: string): void {
  leftTreeNodeId.value = nodeId
  if (!nodeId) clearLeftTreeCurrent()
  void load(1)
}

function clearLeftTreeCurrent(): void {
  void nextTick(() => {
    leftTreeRef.value?.setCurrentKey?.(null)
  })
}

function selectSingle(row: FormPickerRow | undefined): void {
  if (props.multiple) return
  if (!row || !isSelectable(row)) {
    selected.value = []
    return
  }
  selected.value = [row]
}

function selectMultiple(rows: FormPickerRow[]): void {
  if (!props.multiple) return
  selected.value = rows.filter(isSelectable)
}

async function load(nextPage: number): Promise<void> {
  pageNo.value = nextPage
  loading.value = true
  error.value = ''
  try {
    const outcome = await runFormPickerQuery(props.provider, buildQuery(nextPage))
    items.value = outcome.items
    totalCount.value = outcome.totalCount
    if (outcome.reason) error.value = outcome.reason
    else if (!outcome.items.length) error.value = formLocale.text('noMatchingRecords')
  } catch (reason) {
    items.value = []
    totalCount.value = 0
    error.value = reason instanceof Error ? reason.message : formLocale.text('queryFailed')
    emit('runtime-warning', error.value)
  } finally {
    loading.value = false
  }
}

async function loadChildren(
  row: FormPickerRow,
  _node: unknown,
  resolve: (rows: FormPickerRow[]) => void,
): Promise<void> {
  if (!lazyTree.value) {
    resolve([])
    return
  }
  try {
    const outcome = await runFormPickerQuery(props.provider, {
      ...buildQuery(1),
      parentId: row.id,
    })
    resolve(outcome.items)
  } catch (reason) {
    emit(
      'runtime-warning',
      reason instanceof Error ? reason.message : formLocale.text('loadChildrenFailed'),
    )
    resolve([])
  }
}

async function loadLeftTree(): Promise<void> {
  if (!spec.value.leftTree) {
    leftTreeNodes.value = []
    return
  }
  try {
    leftTreeNodes.value = await runFormPickerLeftTreeQuery(props.provider, {
      keyword: '',
      context: props.adapterContext,
    })
  } catch (reason) {
    leftTreeNodes.value = []
    emit(
      'runtime-warning',
      reason instanceof Error ? reason.message : formLocale.text('loadLeftTreeFailed'),
    )
  }
}

function buildQuery(nextPage: number) {
  return {
    keyword: keyword.value.trim(),
    pageNo: nextPage,
    pageSize: pageSize.value,
    conditions: props.conditions,
    ...(leftTreeNodeId.value ? { treeNodeId: leftTreeNodeId.value } : {}),
    fieldId: props.fieldId,
    fieldCode: props.fieldCode,
    componentType: props.componentType,
    parameters: props.parameters,
    context: props.adapterContext,
  }
}

function confirm(): void {
  const rows = selected.value.filter(isSelectable)
  if (rows.length === 0) {
    emit('runtime-warning', formLocale.text('noSelectableRecord'))
    return
  }
  // 先收起弹窗再提交：回填链路上的异常不应该把弹窗留在打开状态。
  visible.value = false
  emit('confirm', rows)
}

function handleCancel(): void {
  emit('cancel')
}
</script>

<style scoped>
.dx-form-picker {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--dx-form-space-3);
  width: 100%;
  min-width: 0;
  min-height: 320px;
}

.dx-form-picker--with-aside {
  grid-template-columns: auto minmax(0, 1fr);
}

.dx-form-picker__aside {
  display: grid;
  align-content: start;
  gap: var(--dx-form-space-1);
  overflow: auto;
  border-right: 1px solid var(--el-border-color-lighter);
  padding-right: var(--dx-form-space-2);
}

.dx-form-picker__aside-title {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.dx-form-picker__aside-all {
  padding: var(--dx-form-space-1) var(--dx-form-space-2);
  border: 0;
  border-radius: var(--el-border-radius-base);
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.dx-form-picker__aside-all.is-active {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}

.dx-form-picker__main {
  display: grid;
  align-content: start;
  gap: var(--dx-form-space-2);
  width: 100%;
  min-width: 0;
}

.dx-form-picker__toolbar {
  display: grid;
  align-items: center;
  grid-template-columns: minmax(200px, 320px) auto minmax(0, 1fr);
  gap: var(--dx-form-space-2);
}

.dx-form-picker__actions {
  display: flex;
  flex-shrink: 0;
}

.dx-form-picker__hint {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.dx-form-picker__error {
  margin: 0;
  color: var(--el-color-danger);
  font-size: 12px;
}

.dx-form-picker__search {
  width: 100%;
  max-width: 320px;
}

.dx-form-picker__table {
  width: 100%;
}

.dx-form-picker__table :deep(.el-table__inner-wrapper),
.dx-form-picker__table :deep(.el-table__header-wrapper),
.dx-form-picker__table :deep(.el-table__body-wrapper),
.dx-form-picker__table :deep(table) {
  width: 100%;
}

.dx-form-picker__pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-start;
  flex-shrink: 0;
  margin: 0;
  row-gap: var(--dx-form-space-1);
}

.dx-form-picker__pagination :deep(.el-pagination__total),
.dx-form-picker__pagination :deep(.el-pagination__sizes),
.dx-form-picker__pagination :deep(.el-pager),
.dx-form-picker__pagination :deep(.btn-prev),
.dx-form-picker__pagination :deep(.btn-next) {
  flex-shrink: 0;
}

.dx-form-picker__pagination :deep(.el-pagination__total) {
  white-space: nowrap;
}

.dx-form-picker__pagination :deep(.el-pagination__sizes .el-select) {
  width: 118px;
  min-width: 118px;
}
</style>
