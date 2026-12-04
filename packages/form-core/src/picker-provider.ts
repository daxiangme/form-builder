import type {
  DesignerDiagnostic,
  DesignerPickerColumnFormat,
  FormDirectoryAdapter,
  FormResolvedPickerCondition,
  FormRuntimeAdapterContext,
} from './types'

/** 选择器列的水平对齐方式。 */
export type FormPickerColumnAlign = 'left' | 'center' | 'right'

/**
 * 选择弹窗中的一列。
 *
 * `code` 同时用作读取行数据的键；宽度与对齐只影响展示，不进入表单文档。
 */
export interface FormPickerColumn {
  /** 列编码，用于从原始行对象上读取单元格值。 */
  code: string
  /** 列标题。 */
  label: string
  /** 固定列宽，单位像素；不传时由表格自适应。 */
  width?: number
  /** 最小列宽，单位像素；未声明 `width` 时建议给出，避免列被过度压缩。 */
  minWidth?: number
  /** 水平对齐，默认 `left`。 */
  align?: FormPickerColumnAlign
  /** 声明式单元格格式；禁止函数体。 */
  format?: DesignerPickerColumnFormat
  /** 树形模式下把展开箭头放在本列；未声明时用第一列。 */
  treeColumn?: boolean
}

/**
 * 归一化之后的一行候选数据。
 *
 * 宿主可以直接返回接口原始对象，由 `normalizeFormPickerRows` 按 `rowKey` / `labelKey` / `transform` 归一化。
 */
export interface FormPickerRow {
  /** 稳定标识，写入表单值的 `id`。 */
  id: string
  /** 展示名，写入表单值的 `label`。 */
  label: string
  /** 单元格取值来源，键为列编码。 */
  values: Record<string, unknown>
  /** 子节点；树形模式使用。 */
  children?: FormPickerRow[]
  /** 声明还有未加载的子节点；懒加载树使用。 */
  hasChildren?: boolean
  /** 该行不可选。 */
  disabled?: boolean
}

/** 数据选择器主区形态。左侧分类树是正交修饰，不占独立形态。 */
export type FormPickerShape = 'LIST' | 'PAGED_LIST' | 'TREE' | 'REFERENCE'

/** 形态中文名，供属性面板与文档对照。 */
export const FORM_PICKER_SHAPE_LABELS: Record<FormPickerShape, string> = {
  LIST: '不分页列表',
  PAGED_LIST: '分页列表',
  TREE: '树形',
  REFERENCE: '两段引用',
}

/** 各形态 `search` 共用的查询入参。 */
export interface FormPickerQueryBase {
  /** 搜索框关键字，已去除首尾空白。 */
  keyword: string
  /** 由表单 Schema 条件解析出的过滤条件，取值已按当前表单值求解。 */
  conditions: FormResolvedPickerCondition[]
  /** 左树当前选中节点；未配置左树时为空。 */
  treeNodeId?: string
  /** 触发查询的字段身份。 */
  fieldId: string
  /** 触发查询的字段编码。 */
  fieldCode: string
  /** 触发查询的组件类型，例如 `data-dialog`、`user`。 */
  componentType: string
  /** 组件配置透传，含 `selectionMode`、`maxSelections`、`scope`、`cascade` 等。 */
  parameters: Record<string, unknown>
  /** 不写入表单文档的宿主上下文。 */
  context: FormRuntimeAdapterContext
}

/** 不分页列表的查询入参；不含页码。 */
export type FormPickerListQuery = FormPickerQueryBase

/** 分页列表的查询入参。 */
export interface FormPickerPagedQuery extends FormPickerQueryBase {
  /** 页码，从 1 开始。 */
  pageNo: number
  /** 每页条数。 */
  pageSize: number
}

/** 树形查询入参。 */
export interface FormPickerTreeQuery extends FormPickerQueryBase {
  /** 懒加载树当前展开的父节点。 */
  parentId?: string
}

/**
 * 组件内部构造的全量查询。
 *
 * 调用宿主 `search` 前会按 `shape` 裁剪成对应形态的入参。
 */
export interface FormPickerQuery extends FormPickerQueryBase {
  /** 页码，从 1 开始；仅 `PAGED_LIST` 会传给宿主。 */
  pageNo: number
  /** 每页条数；仅 `PAGED_LIST` 会传给宿主。 */
  pageSize: number
  /** 懒加载树当前展开的父节点；仅 `TREE` 会传给宿主。 */
  parentId?: string
}

/** 不分页列表的查询结果。 */
export interface FormPickerListResult {
  /** 候选行；可以是接口原始对象数组。 */
  items: readonly unknown[]
  /** 空结果或失败原因。 */
  reason?: string
}

/** 树形查询结果。 */
export type FormPickerTreeResult = FormPickerListResult

/** 分页列表的查询结果；`totalCount` 必填，否则组件按当前页兜底并展示原因。 */
export interface FormPickerPagedResult {
  /** 当前页候选行。 */
  items: readonly unknown[]
  /** 总条数，用于渲染分页条。 */
  totalCount: number
  /** 空结果或失败原因。 */
  reason?: string
}

/** 三种记录段查询结果的联合。 */
export type FormPickerResult = FormPickerListResult | FormPickerPagedResult | FormPickerTreeResult

/** 树形选择的行为约定。 */
export interface FormPickerTreeSpec {
  /** 只允许选择叶子节点。 */
  leafOnly?: boolean
  /** 默认展开全部节点。 */
  defaultExpandAll?: boolean
  /** 懒加载：按 `parentId` 逐层向 Provider 取子节点。 */
  lazy?: boolean
  /** 原始对象上子节点数组的键，默认 `children`。 */
  childrenKey?: string
  /** 原始对象上父节点标识的键；声明后可由扁平数组自动组树。 */
  parentKey?: string
  /** 组树时视为根的父值，默认空字符串、`null` 与 `undefined`。 */
  rootValue?: string
}

/** 左树取数入参。 */
export interface FormPickerLeftTreeQuery {
  /** 关键字，与主列表搜索框共用。 */
  keyword: string
  /** 懒加载展开的父节点。 */
  parentId?: string
  /** 宿主上下文。 */
  context: FormRuntimeAdapterContext
}

/** 左树过滤区规格；用于「左树选分类、右表选记录」的形态。 */
export interface FormPickerLeftTreeSpec {
  /** 左树标题。 */
  title?: string
  /** 左树宽度，单位像素，默认 180。 */
  width?: number
  /** 静态节点数据；与 `load` 二选一。 */
  data?: readonly unknown[]
  /** 动态取节点。 */
  load?: (query: FormPickerLeftTreeQuery) => Promise<readonly unknown[]>
  /** 节点标识键，默认 `id`。 */
  rowKey?: string
  /** 节点展示名键，默认 `label` 或 `name`。 */
  labelKey?: string
  /** 子节点数组键，默认 `children`。 */
  childrenKey?: string
  /** 父节点标识键；声明后可由扁平数组自动组树。 */
  parentKey?: string
  /** 静态数据时，用行上的这个键与选中节点标识比较来过滤主列表。 */
  filterKey?: string
}

/** 已发布定义候选项；表单引用与流程引用的第一段使用。 */
export interface FormPickerDefinitionItem {
  /** 定义编码。 */
  code: string
  /** 定义展示名。 */
  name: string
  /** 补充说明。 */
  description?: string
  /** 定义修订号。 */
  revision?: number
}

/** 定义段取数入参。 */
export interface FormPickerDefinitionQuery {
  /** 关键字。 */
  keyword: string
  /** 表单 Schema 已绑定的定义编码；宿主可用于裁权或置顶。 */
  boundCode?: string
  /** 宿主上下文。 */
  context: FormRuntimeAdapterContext
}

/**
 * 引用类控件的第一段：先选已发布定义，再选记录。
 *
 * 表单 Schema 已绑定定义编码时跳过本段，直接打开记录弹窗。
 */
export interface FormPickerDefinitionStage {
  /** 弹窗标题。 */
  title?: string
  /** 搜索框占位提示。 */
  searchPlaceholder?: string
  /** 定义列表的列；不传时展示名称与说明两列。 */
  columns?: readonly FormPickerColumn[]
  /** 静态定义列表；与 `search` 二选一。 */
  data?: readonly FormPickerDefinitionItem[]
  /** 动态查询定义。 */
  search?: (
    query: FormPickerDefinitionQuery,
  ) => Promise<{ items: readonly FormPickerDefinitionItem[]; reason?: string }>
}

/**
 * 各形态 Provider 的公共字段。
 *
 * 不进入表单文档，可以持有函数、URL 与凭据。
 */
export interface FormPickerProviderBase {
  /** 弹窗标题；不传时用字段的按钮文字。 */
  title?: string
  /** 原始对象到标准行的转换；不传时按 `rowKey` / `labelKey` / 列编码直读。 */
  transform?: (raw: unknown, index: number) => FormPickerRow
  /** 原始对象上标识字段的键，默认依次尝试 `id`、`code`、`value`、`key`。 */
  rowKey?: string
  /** 原始对象上展示名字段的键，默认依次尝试 `label`、`name`、`title`，再退到首列。 */
  labelKey?: string
  /** 搜索框占位提示。 */
  searchPlaceholder?: string
  /** 弹窗宽度 CSS 值；不传时用统一默认宽度。 */
  dialogWidth?: string
}

/** 记录段 Provider 的公共字段：必须声明列，可选左树。 */
export interface FormPickerRecordProviderBase extends FormPickerProviderBase {
  /** 列定义；至少一列。 */
  columns: readonly FormPickerColumn[]
  /** 左侧分类树，与主区形态正交叠加。 */
  leftTree?: FormPickerLeftTreeSpec
}

/** 不分页列表：一次给全量，组件只做关键字与条件过滤，不渲染分页条。 */
export interface FormPickerListProvider extends FormPickerRecordProviderBase {
  shape: 'LIST'
  /** 静态候选数据；与 `search` 二选一。 */
  data?: readonly unknown[]
  /** 远程查询，入参不含页码。 */
  search?: (query: FormPickerListQuery) => Promise<FormPickerListResult>
}

/** 分页列表：渲染分页条。远程 `search` 必须返回 `totalCount`。 */
export interface FormPickerPagedListProvider extends FormPickerRecordProviderBase {
  shape: 'PAGED_LIST'
  /** 默认每页条数，运行时可在弹窗底栏改；默认 20。 */
  pageSize?: number
  /** 静态候选数据，由组件切页；与 `search` 二选一。 */
  data?: readonly unknown[]
  /** 远程分页查询，入参含 `pageNo` / `pageSize`。 */
  search?: (query: FormPickerPagedQuery) => Promise<FormPickerPagedResult>
}

/** 树形表格：不分页。嵌套 `children`、扁平 `parentKey` 组树或 `lazy` 懒加载。 */
export interface FormPickerTreeProvider extends FormPickerRecordProviderBase {
  shape: 'TREE'
  /** 树形行为。 */
  tree?: FormPickerTreeSpec
  /** 静态树或扁平数组；与 `search` 二选一。 */
  data?: readonly unknown[]
  /** 远程取树；懒加载时按 `parentId` 逐层取子节点。 */
  search?: (query: FormPickerTreeQuery) => Promise<FormPickerTreeResult>
}

/**
 * 两段引用：先选已发布定义，再 `resolveRecords` 得到记录段 Provider。
 *
 * 没有 `columns`；左树属于记录段，不写在这里。
 */
export interface FormPickerReferenceProvider extends FormPickerProviderBase {
  shape: 'REFERENCE'
  /** 第一段：已发布定义。 */
  definitions: FormPickerDefinitionStage
  /** 定义选定后解析出记录段 Provider。 */
  resolveRecords: (
    definition: FormPickerDefinitionItem,
  ) => FormPickerRecordProvider | Promise<FormPickerRecordProvider>
}

/** 可直接打开记录弹窗的三种 Provider。 */
export type FormPickerRecordProvider =
  FormPickerListProvider | FormPickerPagedListProvider | FormPickerTreeProvider

/**
 * 数据选择器的宿主接入规范。
 *
 * 用 `shape` 标明形态；不属于该形态的字段在类型上写不出来。
 * 表单 Schema 只保存 Provider 编码、过滤条件与回填映射。
 */
export type FormPickerProvider = FormPickerRecordProvider | FormPickerReferenceProvider

/** 弹窗与属性面板消费的运行规格，一次从联合类型收口。 */
export interface FormPickerRuntimeSpec {
  /** 主区形态。 */
  shape: FormPickerShape
  /** 渲染顺序下的列；`REFERENCE` 为空。 */
  columns: readonly FormPickerColumn[]
  /** 树形规格；仅 `TREE`。 */
  tree?: FormPickerTreeSpec
  /** 左树规格；`REFERENCE` 没有。 */
  leftTree?: FormPickerLeftTreeSpec
  /** 默认每页条数；仅 `PAGED_LIST` 有意义。 */
  pageSize: number
  /** 是否渲染分页条。 */
  paginated: boolean
  /** 是否树形表格。 */
  treeMode: boolean
  /** 是否懒加载树。 */
  lazyTree: boolean
  /** 是否默认展开全部。 */
  expandAll: boolean
  /** 弹窗宽度 CSS 值。 */
  dialogWidth: string
  /** 搜索框占位。 */
  searchPlaceholder: string
  /** 左树标题。 */
  leftTreeTitle: string
  /** 左树宽度，单位像素。 */
  leftTreeWidth: number
}

/** 按编码索引的 Provider 注册表。 */
export type FormPickerProviderMap = Record<string, FormPickerProvider>

/** 一次查询归一化后的结果。 */
export interface FormPickerQueryOutcome {
  /** 归一化后的候选行。 */
  items: FormPickerRow[]
  /** 总条数。 */
  totalCount: number
  /** 空结果或失败原因。 */
  reason?: string
  /** 结果是否按页返回，只由 `shape === 'PAGED_LIST'` 决定。 */
  paginated: boolean
}

const DEFAULT_PAGE_SIZE = 20
const DEFAULT_LEFT_TREE_WIDTH = 180
const DEFAULT_CHILDREN_KEY = 'children'
const ROW_KEY_CANDIDATES = ['id', 'code', 'value', 'key'] as const
const LABEL_KEY_CANDIDATES = ['label', 'name', 'title', 'displayName'] as const

/**
 * 统一的选择弹窗默认宽度。
 *
 * 优先消费 `--dx-form-picker-dialog-width`；未注入样式时回退到 960px 并按视口收缩。
 * Provider 可通过 `dialogWidth` 覆盖。
 */
export const FORM_PICKER_DIALOG_WIDTH =
  'var(--dx-form-picker-dialog-width, min(960px, calc(100vw - 48px)))'

/** 定义选择等窄内容弹窗的统一宽度。 */
export const FORM_PICKER_COMPACT_DIALOG_WIDTH =
  'var(--dx-form-picker-dialog-width-compact, min(560px, calc(100vw - 48px)))'

/** 定义选择列表的缺省两列。 */
export const FORM_PICKER_DEFINITION_COLUMNS: readonly FormPickerColumn[] = [
  { code: 'name', label: '名称', minWidth: 160 },
  { code: 'description', label: '说明', minWidth: 200 },
]

/**
 * 从注册表中取出 Provider。
 *
 * @param providers 宿主注册表
 * @param code Provider 编码
 * @returns 命中的 Provider，未注册时返回 undefined
 */
export function resolveFormPickerProvider(
  providers: FormPickerProviderMap | undefined,
  code: string | undefined,
): FormPickerProvider | undefined {
  if (!providers || !code) return undefined
  return Object.prototype.hasOwnProperty.call(providers, code) ? providers[code] : undefined
}

const FORM_PICKER_SHAPES: readonly FormPickerShape[] = ['LIST', 'PAGED_LIST', 'TREE', 'REFERENCE']

/**
 * 判断是否受支持的形态。
 *
 * @param value 任意值
 * @returns 是合法 `shape` 时返回 true
 */
export function isFormPickerShape(value: unknown): value is FormPickerShape {
  return typeof value === 'string' && FORM_PICKER_SHAPES.includes(value as FormPickerShape)
}

/**
 * 判断是否记录段 Provider。
 *
 * @param provider 宿主 Provider
 * @returns 不是两段引用时返回 true
 */
export function isFormPickerRecordProvider(
  provider: FormPickerProvider | undefined,
): provider is FormPickerRecordProvider {
  return !!provider && provider.shape !== 'REFERENCE'
}

/**
 * 安全读取列定义。
 *
 * `REFERENCE` 没有列，返回空数组，避免属性面板直读联合类型。
 *
 * @param provider 宿主 Provider
 * @returns 列定义
 */
export function readFormPickerColumns(
  provider: FormPickerProvider | undefined,
): readonly FormPickerColumn[] {
  if (!isFormPickerRecordProvider(provider)) return []
  return provider.columns ?? []
}

/**
 * 取记录段上的左树规格。
 *
 * @param provider 宿主 Provider
 * @returns 左树规格；引用类或未配置时为空
 */
export function readFormPickerLeftTree(
  provider: FormPickerProvider | undefined,
): FormPickerLeftTreeSpec | undefined {
  return isFormPickerRecordProvider(provider) ? provider.leftTree : undefined
}

/**
 * 校验绑定的 Provider 是否已注册，并且形态与取数完整。
 *
 * 设计器与运行态都可以调用：宿主漏注册或形态不合法时给出可定位诊断，而不是打开一个空弹窗。
 *
 * @param code Schema 绑定的 Provider 编码
 * @param providers 宿主注册表
 * @param path 诊断路径
 * @returns 可定位诊断
 */
export function diagnoseFormPickerProviderBinding(
  code: string,
  providers: FormPickerProviderMap | undefined,
  path: string,
): DesignerDiagnostic[] {
  if (!code) return []
  const provider = resolveFormPickerProvider(providers, code)
  if (!provider) {
    return [
      {
        severity: 'ERROR',
        code: 'PICKER_PROVIDER_MISSING',
        message: `宿主未注册数据选择器 ${code}，请在 pickerProviders 中补齐`,
        path,
      },
    ]
  }
  const shape = (provider as { shape?: unknown }).shape
  if (!isFormPickerShape(shape)) {
    return [
      {
        severity: 'ERROR',
        code: 'PICKER_PROVIDER_SHAPE',
        message: `数据选择器 ${code} 未声明合法形态，请设置 shape 为 LIST、PAGED_LIST、TREE 或 REFERENCE`,
        path,
      },
    ]
  }
  if (provider.shape === 'REFERENCE') {
    const stage = provider.definitions
    if (!stage || (!stage.data?.length && !stage.search)) {
      return [
        {
          severity: 'ERROR',
          code: 'PICKER_PROVIDER_SOURCE',
          message: `引用选择器 ${code} 的 definitions 既未提供 data 也未提供 search`,
          path,
        },
      ]
    }
    return []
  }
  const result: DesignerDiagnostic[] = []
  if (!provider.columns || provider.columns.length === 0) {
    result.push({
      severity: 'ERROR',
      code: 'PICKER_PROVIDER_COLUMNS',
      message: `数据选择器 ${code} 未声明任何列`,
      path,
    })
  }
  if (!provider.search && !provider.data) {
    result.push({
      severity: 'ERROR',
      code: 'PICKER_PROVIDER_SOURCE',
      message: `数据选择器 ${code} 既未提供 data 也未提供 search`,
      path,
    })
  }
  if (provider.shape === 'TREE' && provider.tree?.lazy && !provider.search) {
    result.push({
      severity: 'ERROR',
      code: 'PICKER_PROVIDER_SOURCE',
      message: `树形选择器 ${code} 开启了懒加载，必须提供 search`,
      path,
    })
  }
  return result
}

/**
 * 取 Provider 的有效每页条数。
 *
 * 仅 `PAGED_LIST` 使用；其他形态返回默认值但不渲染分页条。
 *
 * @param provider 宿主 Provider
 * @returns 正整数页大小
 */
export function resolveFormPickerPageSize(provider: FormPickerProvider): number {
  const size = provider.shape === 'PAGED_LIST' ? provider.pageSize : undefined
  return Number.isInteger(size) && (size as number) > 0 ? (size as number) : DEFAULT_PAGE_SIZE
}

/**
 * 取弹窗宽度 CSS 值。
 *
 * @param provider 宿主 Provider
 * @returns 可直接写入 `width` 的 CSS 值
 */
export function resolveFormPickerDialogWidth(provider: FormPickerProvider | undefined): string {
  const width = provider?.dialogWidth
  return typeof width === 'string' && width.trim() ? width : FORM_PICKER_DIALOG_WIDTH
}

/**
 * 取左树宽度。
 *
 * @param provider 宿主 Provider
 * @returns 像素宽度
 */
export function resolveFormPickerLeftTreeWidth(provider: FormPickerProvider | undefined): number {
  const width = readFormPickerLeftTree(provider)?.width
  return Number.isFinite(width) && (width as number) > 0
    ? (width as number)
    : DEFAULT_LEFT_TREE_WIDTH
}

/**
 * 判断是否树形形态。
 *
 * @param provider 宿主 Provider
 * @returns 树形时返回 true
 */
export function isFormPickerTreeMode(provider: FormPickerProvider | undefined): boolean {
  return provider?.shape === 'TREE'
}

/**
 * 取渲染顺序下的列。
 *
 * 树形模式下把标记了 `treeColumn` 的列移到首位，因为表格的展开箭头固定在第一列。
 *
 * @param provider 宿主 Provider
 * @returns 排序后的列
 */
export function orderFormPickerColumns(provider: FormPickerProvider): FormPickerColumn[] {
  const columns = [...readFormPickerColumns(provider)]
  if (!isFormPickerTreeMode(provider)) return columns
  const index = columns.findIndex((column) => column.treeColumn)
  if (index <= 0) return columns
  const [treeColumn] = columns.splice(index, 1)
  return treeColumn ? [treeColumn, ...columns] : columns
}

/**
 * 把联合类型收成弹窗一次性可读的运行规格。
 *
 * @param provider 宿主 Provider
 * @returns 运行规格
 */
export function resolveFormPickerRuntimeSpec(provider: FormPickerProvider): FormPickerRuntimeSpec {
  const tree = provider.shape === 'TREE' ? provider.tree : undefined
  const leftTree = readFormPickerLeftTree(provider)
  const lazyTree = tree?.lazy === true
  return {
    shape: provider.shape,
    columns: orderFormPickerColumns(provider),
    ...(tree ? { tree } : {}),
    ...(leftTree ? { leftTree } : {}),
    pageSize: resolveFormPickerPageSize(provider),
    paginated: provider.shape === 'PAGED_LIST',
    treeMode: provider.shape === 'TREE',
    lazyTree,
    expandAll: provider.shape === 'TREE' && !lazyTree && tree?.defaultExpandAll !== false,
    dialogWidth: resolveFormPickerDialogWidth(provider),
    searchPlaceholder: provider.searchPlaceholder || '搜索',
    leftTreeTitle: leftTree?.title || '分类',
    leftTreeWidth: resolveFormPickerLeftTreeWidth(provider),
  }
}

/**
 * 判断某行是否可选。
 *
 * 树形开启 `leafOnly` 时，仅叶子节点可选。
 *
 * @param row 候选行
 * @param provider 宿主 Provider
 * @returns 可选时返回 true
 */
export function isFormPickerRowSelectable(
  row: FormPickerRow,
  provider: FormPickerProvider,
): boolean {
  if (row.disabled) return false
  if (provider.shape !== 'TREE' || !provider.tree?.leafOnly) return true
  return !row.hasChildren && !(row.children && row.children.length > 0)
}

/**
 * 把原始对象归一化成标准行。
 *
 * 优先使用 `transform`；否则按 `rowKey` / `labelKey` 与列编码直读，并递归归一化子节点。
 *
 * @param raw 宿主返回的原始对象
 * @param index 所在下标，用于兜底标识
 * @param provider 宿主 Provider
 * @returns 标准行
 */
export function normalizeFormPickerRow(
  raw: unknown,
  index: number,
  provider: FormPickerProvider,
): FormPickerRow {
  return normalizePickerNode(raw, index, optionsFromProvider(provider), (child, childIndex) =>
    normalizeFormPickerRow(child, childIndex, provider),
  )
}

/**
 * 批量归一化原始行，并在声明 `tree.parentKey` 时把扁平数组组成树。
 *
 * @param raws 原始行数组
 * @param provider 宿主 Provider
 * @returns 标准行数组
 */
export function normalizeFormPickerRows(
  raws: readonly unknown[],
  provider: FormPickerProvider,
): FormPickerRow[] {
  const rows = raws.map((raw, index) => normalizeFormPickerRow(raw, index, provider))
  if (provider.shape !== 'TREE' || !provider.tree?.parentKey) return rows
  return buildTree(rows, raws, provider.tree.parentKey, provider.tree.rootValue)
}

/**
 * 执行一次查询并归一化结果。
 *
 * `search` 存在时走远程，入参按 `shape` 裁剪；否则按静态 `data` 过滤。
 * 是否分页只看 `shape === 'PAGED_LIST'`，不再用 `totalCount` 推断。
 *
 * @param provider 宿主 Provider
 * @param query 组件构造的全量入参
 * @returns 归一化结果
 */
export async function runFormPickerQuery(
  provider: FormPickerProvider,
  query: FormPickerQuery,
): Promise<FormPickerQueryOutcome> {
  if (provider.shape === 'REFERENCE') {
    return { items: [], totalCount: 0, paginated: false, reason: '引用选择器不能直接查询记录' }
  }
  if (provider.search) return runRemoteQuery(provider, query)
  const source = normalizeFormPickerRows(provider.data ?? [], provider)
  const filtered = filterRows(source, provider, query)
  if (provider.shape !== 'PAGED_LIST') {
    return { items: filtered, totalCount: countRows(filtered), paginated: false }
  }
  const pageSize = query.pageSize > 0 ? query.pageSize : resolveFormPickerPageSize(provider)
  const start = Math.max(0, (query.pageNo - 1) * pageSize)
  return {
    items: filtered.slice(start, start + pageSize),
    totalCount: filtered.length,
    paginated: true,
  }
}

async function runRemoteQuery(
  provider: FormPickerRecordProvider,
  query: FormPickerQuery,
): Promise<FormPickerQueryOutcome> {
  if (provider.shape === 'PAGED_LIST') {
    const result = await provider.search?.(toPagedQuery(query))
    const items = normalizeFormPickerRows(result?.items ?? [], provider)
    const hasTotal = typeof result?.totalCount === 'number' && Number.isFinite(result.totalCount)
    const reason =
      result?.reason || (hasTotal ? undefined : '分页选择器未返回总条数，已按当前页兜底')
    return {
      items,
      totalCount: hasTotal ? (result?.totalCount as number) : items.length,
      paginated: true,
      ...(reason ? { reason } : {}),
    }
  }
  const result =
    provider.shape === 'TREE'
      ? await provider.search?.(toTreeQuery(query))
      : await provider.search?.(toListQuery(query))
  const items = normalizeFormPickerRows(result?.items ?? [], provider)
  return {
    items,
    totalCount: countRows(items),
    paginated: false,
    ...(result?.reason ? { reason: result.reason } : {}),
  }
}

function toQueryBase(query: FormPickerQuery): FormPickerQueryBase {
  return {
    keyword: query.keyword,
    conditions: query.conditions,
    ...(query.treeNodeId ? { treeNodeId: query.treeNodeId } : {}),
    fieldId: query.fieldId,
    fieldCode: query.fieldCode,
    componentType: query.componentType,
    parameters: query.parameters,
    context: query.context,
  }
}

function toListQuery(query: FormPickerQuery): FormPickerListQuery {
  return toQueryBase(query)
}

function toPagedQuery(query: FormPickerQuery): FormPickerPagedQuery {
  return { ...toQueryBase(query), pageNo: query.pageNo, pageSize: query.pageSize }
}

function toTreeQuery(query: FormPickerQuery): FormPickerTreeQuery {
  return { ...toQueryBase(query), ...(query.parentId ? { parentId: query.parentId } : {}) }
}

/**
 * 取左树节点。
 *
 * @param provider 宿主 Provider
 * @param query 左树入参
 * @returns 归一化后的节点；未配置左树时返回空数组
 */
export async function runFormPickerLeftTreeQuery(
  provider: FormPickerProvider,
  query: FormPickerLeftTreeQuery,
): Promise<FormPickerRow[]> {
  const spec = readFormPickerLeftTree(provider)
  if (!spec) return []
  const raws = spec.load ? await spec.load(query) : (spec.data ?? [])
  return normalizeFormPickerNodes(raws, spec)
}

/**
 * 取引用类第一段的定义列表。
 *
 * @param stage 定义段规格
 * @param query 定义段入参
 * @returns 定义列表与可选原因
 */
export async function runFormPickerDefinitionQuery(
  stage: FormPickerDefinitionStage,
  query: FormPickerDefinitionQuery,
): Promise<{ items: FormPickerDefinitionItem[]; reason?: string }> {
  if (stage.search) {
    const result = await stage.search(query)
    return {
      items: [...(result.items ?? [])],
      ...(result.reason ? { reason: result.reason } : {}),
    }
  }
  const keyword = query.keyword.trim().toLowerCase()
  const items = (stage.data ?? []).filter((item) => {
    if (!keyword) return true
    return `${item.code} ${item.name} ${item.description ?? ''}`.toLowerCase().includes(keyword)
  })
  return { items: [...items] }
}

/**
 * 定义选定后解析记录段 Provider。
 *
 * @param provider 当前 Provider
 * @param definition 已选定义
 * @returns 记录段 Provider
 */
export async function resolveFormPickerRecordProvider(
  provider: FormPickerProvider,
  definition: FormPickerDefinitionItem,
): Promise<FormPickerRecordProvider> {
  if (provider.shape !== 'REFERENCE') return provider
  return provider.resolveRecords(definition)
}

/**
 * 按声明式格式渲染单元格文本。
 *
 * `DICTIONARY` 需要宿主在取数时先翻译好，这里按原值输出。
 *
 * @param row 候选行
 * @param column 列定义
 * @returns 展示文本
 */
export function formatFormPickerCell(row: FormPickerRow, column: FormPickerColumn): string {
  const value = row.values[column.code]
  const format = column.format
  if (value === undefined || value === null) return ''
  if (!format || format.type === 'NONE') return stringifyCell(value)
  if (format.type === 'ENUM') return format.mapping[String(value)] ?? stringifyCell(value)
  if (format.type === 'DATE') return formatDate(value, format.pattern)
  return stringifyCell(value)
}

/**
 * 用已发布目录端口合成一个 Provider。
 *
 * 供 0.5.0 起就注入 `adapters.directory` 的宿主平滑过渡：未注册人员、角色、组织或岗位
 * Provider 时，仍能按名称与说明两列打开统一选择弹窗。
 *
 * @param adapter 目录端口
 * @param subjectType 目录主体类型，取组件类型
 * @param title 弹窗标题
 * @returns 兼容 Provider
 */
export function createDirectoryPickerProvider(
  adapter: FormDirectoryAdapter,
  subjectType: string,
  title?: string,
): FormPickerPagedListProvider {
  return {
    shape: 'PAGED_LIST',
    ...(title ? { title } : {}),
    columns: [
      { code: 'label', label: '名称', minWidth: 160 },
      { code: 'description', label: '说明', minWidth: 200 },
    ],
    rowKey: 'id',
    labelKey: 'label',
    async search(query) {
      const result = await adapter.query({
        subjectType,
        keyword: query.keyword,
        pageNo: query.pageNo,
        pageSize: query.pageSize,
        context: query.context,
      })
      return { items: result.items, totalCount: result.totalCount }
    },
  }
}

interface FormPickerNormalizeOptions {
  columns: readonly FormPickerColumn[]
  rowKey?: string
  labelKey?: string
  transform?: (raw: unknown, index: number) => FormPickerRow
  childrenKey: string
  parentKey?: string
  rootValue?: string
  treeMode: boolean
}

function optionsFromProvider(provider: FormPickerProvider): FormPickerNormalizeOptions {
  const tree = provider.shape === 'TREE' ? provider.tree : undefined
  return {
    columns: readFormPickerColumns(provider),
    ...(provider.rowKey ? { rowKey: provider.rowKey } : {}),
    ...(provider.labelKey ? { labelKey: provider.labelKey } : {}),
    ...(provider.transform ? { transform: provider.transform } : {}),
    childrenKey: tree?.childrenKey ?? DEFAULT_CHILDREN_KEY,
    ...(tree?.parentKey ? { parentKey: tree.parentKey } : {}),
    ...(tree?.rootValue !== undefined ? { rootValue: tree.rootValue } : {}),
    treeMode: provider.shape === 'TREE',
  }
}

function normalizeFormPickerNodes(
  raws: readonly unknown[],
  spec: FormPickerLeftTreeSpec,
): FormPickerRow[] {
  const options: FormPickerNormalizeOptions = {
    columns: [],
    ...(spec.rowKey ? { rowKey: spec.rowKey } : {}),
    ...(spec.labelKey ? { labelKey: spec.labelKey } : {}),
    childrenKey: spec.childrenKey ?? DEFAULT_CHILDREN_KEY,
    ...(spec.parentKey ? { parentKey: spec.parentKey } : {}),
    treeMode: true,
  }
  const normalize = (raw: unknown, index: number): FormPickerRow =>
    normalizePickerNode(raw, index, options, normalize)
  const rows = raws.map((raw, index) => normalize(raw, index))
  if (!spec.parentKey) return rows
  return buildTree(rows, raws, spec.parentKey, undefined)
}

function normalizePickerNode(
  raw: unknown,
  index: number,
  options: FormPickerNormalizeOptions,
  normalizeChild?: (raw: unknown, index: number) => FormPickerRow,
): FormPickerRow {
  if (options.transform) return options.transform(raw, index)
  if (!isRecord(raw)) {
    const text = raw === undefined || raw === null ? '' : String(raw)
    return { id: text || `row-${index}`, label: text, values: {} }
  }
  const values = readValues(raw, options.columns)
  const id = readRowId(raw, options, index)
  const label = readRowLabel(raw, options, values, id)
  const rawChildren = raw[options.childrenKey]
  const children =
    Array.isArray(rawChildren) && normalizeChild
      ? rawChildren.map((child, childIndex) => normalizeChild(child, childIndex))
      : undefined
  const hasChildren = typeof raw.hasChildren === 'boolean' ? raw.hasChildren : undefined
  const disabled = typeof raw.disabled === 'boolean' ? raw.disabled : undefined
  return {
    id,
    label,
    values,
    ...(children && children.length > 0 ? { children } : {}),
    ...(hasChildren === undefined ? {} : { hasChildren }),
    ...(disabled === undefined ? {} : { disabled }),
  }
}

function readValues(
  raw: Record<string, unknown>,
  columns: readonly FormPickerColumn[],
): Record<string, unknown> {
  if (columns.length === 0) return { ...raw }
  const values: Record<string, unknown> = { ...raw }
  for (const column of columns) {
    values[column.code] = readPath(raw, column.code)
  }
  return values
}

function readPath(raw: Record<string, unknown>, code: string): unknown {
  if (Object.prototype.hasOwnProperty.call(raw, code)) return raw[code]
  if (!code.includes('.')) return undefined
  let cursor: unknown = raw
  for (const segment of code.split('.')) {
    if (!isRecord(cursor)) return undefined
    cursor = cursor[segment]
  }
  return cursor
}

function readRowId(
  raw: Record<string, unknown>,
  options: Pick<FormPickerNormalizeOptions, 'rowKey'>,
  index: number,
): string {
  const explicit = options.rowKey ? readPath(raw, options.rowKey) : undefined
  if (explicit !== undefined && explicit !== null && `${explicit}`) return String(explicit)
  for (const key of ROW_KEY_CANDIDATES) {
    const value = raw[key]
    if (value !== undefined && value !== null && `${value}`) return String(value)
  }
  return `row-${index}`
}

function readRowLabel(
  raw: Record<string, unknown>,
  options: Pick<FormPickerNormalizeOptions, 'labelKey' | 'columns'>,
  values: Record<string, unknown>,
  fallback: string,
): string {
  const explicit = options.labelKey ? readPath(raw, options.labelKey) : undefined
  if (explicit !== undefined && explicit !== null && `${explicit}`) return stringifyCell(explicit)
  for (const key of LABEL_KEY_CANDIDATES) {
    const value = raw[key]
    if (value !== undefined && value !== null && `${value}`) return stringifyCell(value)
  }
  const firstColumn = options.columns[0]
  if (firstColumn) {
    const value = values[firstColumn.code]
    if (value !== undefined && value !== null && `${value}`) return stringifyCell(value)
  }
  return fallback
}

function buildTree(
  rows: FormPickerRow[],
  raws: readonly unknown[],
  parentKey: string,
  rootValue: string | undefined,
): FormPickerRow[] {
  const parents = raws.map((raw) => {
    if (!isRecord(raw)) return ''
    const value = readPath(raw, parentKey)
    return value === undefined || value === null ? '' : String(value)
  })
  const byId = new Map<string, FormPickerRow>()
  rows.forEach((row) => byId.set(row.id, { ...row, children: [] }))
  const roots: FormPickerRow[] = []
  rows.forEach((row, index) => {
    const node = byId.get(row.id)
    if (!node) return
    const parentId = parents[index] ?? ''
    const isRoot = rootValue === undefined ? !parentId : parentId === rootValue || !parentId
    const parent = isRoot ? undefined : byId.get(parentId)
    if (parent) parent.children?.push(node)
    else roots.push(node)
  })
  return roots.map(pruneEmptyChildren)
}

function pruneEmptyChildren(row: FormPickerRow): FormPickerRow {
  if (!row.children || row.children.length === 0) return withoutChildren(row)
  return { ...row, children: row.children.map(pruneEmptyChildren) }
}

function withoutChildren(row: FormPickerRow): FormPickerRow {
  const rest = { ...row }
  delete rest.children
  return rest
}

function filterRows(
  rows: FormPickerRow[],
  provider: FormPickerProvider,
  query: FormPickerQuery,
): FormPickerRow[] {
  const keyword = query.keyword.trim().toLowerCase()
  const filterKey = readFormPickerLeftTree(provider)?.filterKey
  const matches = (row: FormPickerRow): boolean => {
    if (query.treeNodeId && filterKey) {
      const value = row.values[filterKey]
      if (value === undefined || String(value) !== query.treeNodeId) return false
    }
    if (!matchesConditions(row, query.conditions)) return false
    if (!keyword) return true
    return Object.values(row.values).some((value) =>
      value === undefined || value === null ? false : String(value).toLowerCase().includes(keyword),
    )
  }
  if (!isFormPickerTreeMode(provider)) return rows.filter(matches)
  const keep = (row: FormPickerRow): FormPickerRow | undefined => {
    const children = (row.children ?? []).flatMap((child) => {
      const kept = keep(child)
      return kept ? [kept] : []
    })
    if (children.length > 0) return { ...row, children }
    if (!matches(row)) return undefined
    return withoutChildren(row)
  }
  return rows.flatMap((row) => {
    const kept = keep(row)
    return kept ? [kept] : []
  })
}

function matchesConditions(
  row: FormPickerRow,
  conditions: readonly FormResolvedPickerCondition[],
): boolean {
  return conditions.every((condition) => matchesCondition(row.values[condition.column], condition))
}

function matchesCondition(cell: unknown, condition: FormResolvedPickerCondition): boolean {
  const expected = condition.value
  if (condition.comparator === 'IS_NULL') return cell === undefined || cell === null || cell === ''
  if (condition.comparator === 'IS_NOT_NULL')
    return cell !== undefined && cell !== null && cell !== ''
  if (expected === undefined || expected === null || expected === '') return true
  if (condition.comparator === 'IN' || condition.comparator === 'NOT_IN') {
    const list = Array.isArray(expected) ? expected.map(String) : String(expected).split(',')
    const hit = list.map((item) => item.trim()).includes(String(cell))
    return condition.comparator === 'IN' ? hit : !hit
  }
  if (condition.comparator === 'LIKE') {
    return String(cell ?? '')
      .toLowerCase()
      .includes(String(expected).toLowerCase())
  }
  if (condition.dataType === 'NUMBER') {
    const left = Number(cell)
    const right = Number(expected)
    if (!Number.isFinite(left) || !Number.isFinite(right)) return false
    return compareNumbers(left, right, condition.comparator)
  }
  const left = String(cell ?? '')
  const right = String(expected)
  return compareNumbers(left < right ? -1 : left > right ? 1 : 0, 0, condition.comparator)
}

function compareNumbers(left: number, right: number, comparator: string): boolean {
  if (comparator === 'EQ') return left === right
  if (comparator === 'NE') return left !== right
  if (comparator === 'GT') return left > right
  if (comparator === 'GTE') return left >= right
  if (comparator === 'LT') return left < right
  if (comparator === 'LTE') return left <= right
  return true
}

function countRows(rows: readonly FormPickerRow[]): number {
  return rows.reduce((total, row) => total + 1 + countRows(row.children ?? []), 0)
}

function stringifyCell(value: unknown): string {
  if (typeof value === 'boolean') return value ? '是' : '否'
  return String(value)
}

function formatDate(value: unknown, pattern: string): string {
  const date = value instanceof Date ? value : new Date(String(value))
  if (Number.isNaN(date.getTime())) return stringifyCell(value)
  const pad = (input: number): string => `${input}`.padStart(2, '0')
  return pattern
    .replace(/yyyy/g, `${date.getFullYear()}`)
    .replace(/MM/g, pad(date.getMonth() + 1))
    .replace(/dd/g, pad(date.getDate()))
    .replace(/HH/g, pad(date.getHours()))
    .replace(/mm/g, pad(date.getMinutes()))
    .replace(/ss/g, pad(date.getSeconds()))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
