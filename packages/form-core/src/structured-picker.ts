import { diagnoseDesignerCatalogReference } from './catalog-reference'
import type {
  DesignerDiagnostic,
  DesignerDocument,
  DesignerExternalSourceRef,
  DesignerPickerCondition,
  DesignerPickerFieldValue,
  DesignerPickerReturnMapping,
  DesignerPickerValueSource,
  DesignerReferenceLookupBinding,
  DesignerStructuredPickerBinding,
  FormDesignerCatalogs,
  FormResolvedPickerCondition,
} from './types'

const IDENTIFIER = /^[A-Za-z][A-Za-z0-9_]{0,63}$/
const COMPARATORS = [
  'EQ',
  'NE',
  'GT',
  'GTE',
  'LT',
  'LTE',
  'LIKE',
  'IN',
  'NOT_IN',
  'IS_NULL',
  'IS_NOT_NULL',
] as const
const DATA_TYPES = ['STRING', 'NUMBER', 'BOOLEAN', 'DATE', 'DATETIME'] as const
const VALUE_SOURCES = ['FIXED', 'FIELD', 'DICTIONARY', 'DATE', 'DYNAMIC_PARAM'] as const
const ROLES = ['PRIMARY_KEY', 'DISPLAY_NAME', 'VALUE'] as const

/**
 * 空的数据选择绑定，供新建字段使用。
 *
 * @param sourceCode 预置的 Provider 编码，例如目录类控件的 `user`
 * @returns 空绑定
 */
export function createEmptyDesignerStructuredPickerBinding(
  sourceCode = '',
): DesignerStructuredPickerBinding {
  return {
    source: { code: sourceCode },
    conditions: [],
    returnMappings: [],
  }
}

/** 空的表单 / 流程引用绑定。 */
export function createEmptyDesignerReferenceLookupBinding(): DesignerReferenceLookupBinding {
  return {
    source: { code: '' },
    conditions: [],
    returnMappings: [],
  }
}

/** 新增一条查询条件。 */
export function createDesignerPickerCondition(): DesignerPickerCondition {
  return {
    id: createDesignerId('cond'),
    column: '',
    dataType: 'STRING',
    comparator: 'EQ',
    valueSource: { type: 'FIXED', value: '' },
  }
}

/** 新增一条回填映射。 */
export function createDesignerPickerReturnMapping(): DesignerPickerReturnMapping {
  return { sourceColumn: '', targetFieldId: '' }
}

/**
 * 把字段配置中的选择契约规范化。
 *
 * 非法项丢弃；缺省形态为列表。
 *
 * @param value 字段 `configuration.picker`
 * @returns 规范化绑定
 */
export function parseDesignerStructuredPickerBinding(
  value: unknown,
): DesignerStructuredPickerBinding {
  if (!isRecord(value)) return createEmptyDesignerStructuredPickerBinding()
  return {
    source: parseSource(value.source),
    conditions: parseConditions(value.conditions),
    returnMappings: parseReturnMappings(value.returnMappings),
  }
}

/**
 * 把字段配置中的引用绑定规范化。
 *
 * @param value 字段 `configuration.lookup`
 * @returns 规范化绑定
 */
export function parseDesignerReferenceLookupBinding(
  value: unknown,
): DesignerReferenceLookupBinding {
  if (!isRecord(value)) return createEmptyDesignerReferenceLookupBinding()
  return {
    source: parseSource(value.source),
    conditions: parseConditions(value.conditions),
    returnMappings: parseReturnMappings(value.returnMappings),
  }
}

/**
 * 诊断数据选择契约。
 *
 * 允许尚未选择来源以便设计阶段保存；非法比较符、脚本式格式和未知字段失败关闭。
 *
 * @param binding 已规范化绑定
 * @param document 当前文档
 * @param path 诊断路径
 * @param catalogs 可选目录，用于校验来源与左树资源
 * @returns 可定位诊断
 */
export function diagnoseDesignerStructuredPickerBinding(
  binding: DesignerStructuredPickerBinding,
  document: DesignerDocument,
  path: string,
  catalogs?: FormDesignerCatalogs,
): DesignerDiagnostic[] {
  const result: DesignerDiagnostic[] = []
  result.push(...diagnoseSource(binding.source, `${path}.source`, catalogs, 'OPTION_SOURCE'))
  result.push(...diagnoseConditions(binding.conditions, document, `${path}.conditions`))
  result.push(...diagnoseReturnMappings(binding.returnMappings, document, `${path}.returnMappings`))
  return result
}

/**
 * 诊断表单 / 流程引用绑定。
 *
 * @param binding 已规范化绑定
 * @param document 当前文档
 * @param path 诊断路径
 * @param catalogs 可选目录
 * @param resourceType `FORM` 或 `PROCESS`
 * @returns 可定位诊断
 */
export function diagnoseDesignerReferenceLookupBinding(
  binding: DesignerReferenceLookupBinding,
  document: DesignerDocument,
  path: string,
  catalogs: FormDesignerCatalogs | undefined,
  resourceType: 'FORM' | 'PROCESS',
): DesignerDiagnostic[] {
  const result: DesignerDiagnostic[] = []
  result.push(...diagnoseSource(binding.source, `${path}.source`, catalogs, resourceType))
  result.push(...diagnoseConditions(binding.conditions, document, `${path}.conditions`))
  result.push(...diagnoseReturnMappings(binding.returnMappings, document, `${path}.returnMappings`))
  return result
}

/**
 * 按当前表单值把声明式条件收成 Adapter 入参。
 *
 * @param conditions 设计文档中的条件
 * @param fieldValues 当前作用域字段值
 * @returns 宿主可执行的条件列表
 */
export function resolveDesignerPickerConditions(
  conditions: DesignerPickerCondition[],
  fieldValues: Record<string, unknown>,
): FormResolvedPickerCondition[] {
  return conditions.map((condition) => ({
    column: condition.column,
    dataType: condition.dataType,
    comparator: condition.comparator,
    value: resolveValueSource(condition.valueSource, fieldValues),
  }))
}

/**
 * 从选中行构造控件自身值。
 *
 * 主键列与展示名列来自回填映射角色；缺省回退行 `id` 与 `label`。
 *
 * @param row 选中行
 * @param mappings 回填映射
 * @returns `{ id, label }`
 */
export function projectDesignerPickerFieldValue(
  row: { id: string; label?: string; values: Record<string, unknown> },
  mappings: DesignerPickerReturnMapping[],
): DesignerPickerFieldValue {
  const primary = mappings.find((item) => item.role === 'PRIMARY_KEY')
  const display = mappings.find((item) => item.role === 'DISPLAY_NAME')
  const id = primary ? stringifyCell(row.values[primary.sourceColumn], row.id) : row.id
  const label = display
    ? stringifyCell(row.values[display.sourceColumn], row.label ?? row.id)
    : (row.label ?? stringifyCell(row.values.label, row.id))
  return { id, label }
}

/**
 * 把选中行投影为回填源对象，键为源列编码。
 *
 * @param row 选中行
 * @returns 可供 `APPLY_FIELD_ASSIGNMENTS` 消费的源对象
 */
export function projectDesignerPickerAssignmentSource(row: {
  values: Record<string, unknown>
}): Record<string, unknown> {
  return { ...row.values }
}

/**
 * 把回填映射转成采集组件使用的 `fieldMappings` 形状。
 *
 * @param mappings 选择回填
 * @returns `sourceKey` / `targetFieldId` 列表
 */
export function toDesignerFieldAssignments(
  mappings: DesignerPickerReturnMapping[],
): Array<{ sourceKey: string; targetFieldId: string }> {
  return mappings
    .filter((item) => item.sourceColumn && item.targetFieldId)
    .map((item) => ({ sourceKey: item.sourceColumn, targetFieldId: item.targetFieldId }))
}

function diagnoseSource(
  source: DesignerExternalSourceRef,
  path: string,
  catalogs: FormDesignerCatalogs | undefined,
  resourceType: 'OPTION_SOURCE' | 'FORM' | 'PROCESS',
): DesignerDiagnostic[] {
  const result: DesignerDiagnostic[] = []
  if (source.code && !IDENTIFIER.test(source.code)) {
    result.push(error('PICKER_SOURCE_CODE', '来源编码不合法', `${path}.code`))
  }
  if (source.provider && !IDENTIFIER.test(source.provider)) {
    result.push(error('PICKER_SOURCE_PROVIDER', '来源提供者编码不合法', `${path}.provider`))
  }
  if (source.sourceId && typeof source.sourceId !== 'string') {
    result.push(error('PICKER_SOURCE_ID', '来源身份必须是文本', `${path}.sourceId`))
  }
  if (
    source.sourceRevision !== undefined &&
    (!Number.isInteger(source.sourceRevision) || source.sourceRevision < 1)
  ) {
    result.push(error('PICKER_SOURCE_REVISION', '来源修订必须是正整数', `${path}.sourceRevision`))
  }
  if (source.code) {
    result.push(
      ...diagnoseDesignerCatalogReference(catalogs, resourceType, source.code, `${path}.code`),
    )
  }
  return result
}

function diagnoseConditions(
  conditions: DesignerPickerCondition[],
  document: DesignerDocument,
  path: string,
): DesignerDiagnostic[] {
  const fieldIds = new Set(document.dataSchema.fields.map((field) => field.id))
  const result: DesignerDiagnostic[] = []
  conditions.forEach((condition, index) => {
    const itemPath = `${path}[${index}]`
    if (!condition.column || !IDENTIFIER.test(condition.column)) {
      result.push(error('PICKER_CONDITION_COLUMN', '条件列编码不合法', `${itemPath}.column`))
    }
    if (!DATA_TYPES.includes(condition.dataType)) {
      result.push(error('PICKER_CONDITION_TYPE', '条件数据类型不受支持', `${itemPath}.dataType`))
    }
    if (!COMPARATORS.includes(condition.comparator)) {
      result.push(
        error('PICKER_CONDITION_COMPARATOR', '条件比较符不受支持', `${itemPath}.comparator`),
      )
    }
    result.push(...diagnoseValueSource(condition.valueSource, fieldIds, `${itemPath}.valueSource`))
  })
  return result
}

function diagnoseValueSource(
  source: DesignerPickerValueSource,
  fieldIds: Set<string>,
  path: string,
): DesignerDiagnostic[] {
  if (!VALUE_SOURCES.includes(source.type)) {
    return [error('PICKER_VALUE_SOURCE', '条件取值来源不受支持', path)]
  }
  if (source.type === 'FIELD' && !fieldIds.has(source.fieldId)) {
    return [error('PICKER_VALUE_FIELD', '条件引用了不存在的表单字段', `${path}.fieldId`)]
  }
  if (source.type === 'DICTIONARY' && !IDENTIFIER.test(source.dictionaryKey)) {
    return [error('PICKER_VALUE_DICTIONARY', '条件字典编码不合法', `${path}.dictionaryKey`)]
  }
  if (source.type === 'DATE' && !['TODAY', 'NOW'].includes(source.expression)) {
    return [error('PICKER_VALUE_DATE', '日期取值只允许 TODAY 或 NOW', `${path}.expression`)]
  }
  if (source.type === 'DYNAMIC_PARAM' && !IDENTIFIER.test(source.paramCode)) {
    return [error('PICKER_VALUE_PARAM', '动态参数编码不合法', `${path}.paramCode`)]
  }
  if (
    source.type === 'FIXED' &&
    source.value !== null &&
    !['string', 'number', 'boolean'].includes(typeof source.value)
  ) {
    return [error('PICKER_VALUE_FIXED', '固定值只能是文本、数字、布尔或空', `${path}.value`)]
  }
  return []
}

function diagnoseReturnMappings(
  mappings: DesignerPickerReturnMapping[],
  document: DesignerDocument,
  path: string,
): DesignerDiagnostic[] {
  const fieldIds = new Set(document.dataSchema.fields.map((field) => field.id))
  const result: DesignerDiagnostic[] = []
  let primary = 0
  let display = 0
  mappings.forEach((mapping, index) => {
    const itemPath = `${path}[${index}]`
    if (!mapping.sourceColumn || !IDENTIFIER.test(mapping.sourceColumn)) {
      result.push(error('PICKER_MAPPING_SOURCE', '回填源列编码不合法', `${itemPath}.sourceColumn`))
    }
    const roleOnly =
      !mapping.targetFieldId && (mapping.role === 'PRIMARY_KEY' || mapping.role === 'DISPLAY_NAME')
    if (!roleOnly && !fieldIds.has(mapping.targetFieldId)) {
      result.push(error('PICKER_MAPPING_TARGET', '回填目标字段不存在', `${itemPath}.targetFieldId`))
    }
    if (mapping.role && !ROLES.includes(mapping.role)) {
      result.push(error('PICKER_MAPPING_ROLE', '回填角色不受支持', `${itemPath}.role`))
    }
    if (mapping.role === 'PRIMARY_KEY') primary += 1
    if (mapping.role === 'DISPLAY_NAME') display += 1
  })
  if (primary > 1) result.push(error('PICKER_MAPPING_PRIMARY', '主键回填最多只能有一条', path))
  if (display > 1) result.push(error('PICKER_MAPPING_DISPLAY', '展示名回填最多只能有一条', path))
  return result
}

function parseSource(value: unknown): DesignerExternalSourceRef {
  if (!isRecord(value)) return { code: '' }
  return {
    code: typeof value.code === 'string' ? value.code : '',
    ...(typeof value.provider === 'string' ? { provider: value.provider } : {}),
    ...(typeof value.sourceId === 'string' ? { sourceId: value.sourceId } : {}),
    ...(typeof value.sourceRevision === 'number' && Number.isInteger(value.sourceRevision)
      ? { sourceRevision: value.sourceRevision }
      : {}),
  }
}

function parseConditions(value: unknown): DesignerPickerCondition[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.column !== 'string') return []
    const dataType = DATA_TYPES.includes(item.dataType as (typeof DATA_TYPES)[number])
      ? (item.dataType as (typeof DATA_TYPES)[number])
      : 'STRING'
    const comparator = COMPARATORS.includes(item.comparator as (typeof COMPARATORS)[number])
      ? (item.comparator as (typeof COMPARATORS)[number])
      : 'EQ'
    return [
      {
        id: typeof item.id === 'string' && item.id ? item.id : createDesignerId('cond'),
        column: item.column,
        dataType,
        comparator,
        valueSource: parseValueSource(item.valueSource),
      },
    ]
  })
}

function parseValueSource(value: unknown): DesignerPickerValueSource {
  if (!isRecord(value) || typeof value.type !== 'string') return { type: 'FIXED', value: '' }
  if (value.type === 'FIELD' && typeof value.fieldId === 'string') {
    return { type: 'FIELD', fieldId: value.fieldId }
  }
  if (value.type === 'DICTIONARY' && typeof value.dictionaryKey === 'string') {
    return {
      type: 'DICTIONARY',
      dictionaryKey: value.dictionaryKey,
      ...(typeof value.itemCode === 'string' ? { itemCode: value.itemCode } : {}),
    }
  }
  if (value.type === 'DATE' && (value.expression === 'TODAY' || value.expression === 'NOW')) {
    return { type: 'DATE', expression: value.expression }
  }
  if (value.type === 'DYNAMIC_PARAM' && typeof value.paramCode === 'string') {
    return { type: 'DYNAMIC_PARAM', paramCode: value.paramCode }
  }
  if (value.type === 'FIXED') {
    const raw = value.value
    if (raw === null || ['string', 'number', 'boolean'].includes(typeof raw)) {
      return { type: 'FIXED', value: raw as string | number | boolean | null }
    }
  }
  return { type: 'FIXED', value: '' }
}

function parseReturnMappings(value: unknown): DesignerPickerReturnMapping[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (
      !isRecord(item) ||
      typeof item.sourceColumn !== 'string' ||
      typeof item.targetFieldId !== 'string'
    ) {
      return []
    }
    return [
      {
        sourceColumn: item.sourceColumn,
        targetFieldId: item.targetFieldId,
        ...(ROLES.includes(item.role as (typeof ROLES)[number])
          ? { role: item.role as (typeof ROLES)[number] }
          : {}),
      },
    ]
  })
}

function resolveValueSource(
  source: DesignerPickerValueSource,
  fieldValues: Record<string, unknown>,
): unknown {
  if (source.type === 'FIELD') return fieldValues[source.fieldId]
  if (source.type === 'DATE')
    return source.expression === 'NOW' ? new Date().toISOString() : today()
  if (source.type === 'DICTIONARY') return source.itemCode ?? source.dictionaryKey
  if (source.type === 'DYNAMIC_PARAM') return source.paramCode
  return source.value
}

function today(): string {
  const now = new Date()
  const month = `${now.getMonth() + 1}`.padStart(2, '0')
  const day = `${now.getDate()}`.padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function stringifyCell(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value) return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'boolean') return value ? '是' : '否'
  return fallback
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function error(code: string, message: string, path: string): DesignerDiagnostic {
  return { severity: 'ERROR', code, message, path }
}

function createDesignerId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replaceAll('-', '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
  return `${prefix}-${random}`
}
