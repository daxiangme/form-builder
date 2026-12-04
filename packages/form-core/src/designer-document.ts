import { findDesignerComponent } from './component-registry'
import { advanceDesignerGridCursor, DESIGNER_GRID_COLUMNS } from './canvas-projection'
import { parseDesignerFieldAssignments, parseDesignerResultKeys } from './field-assignment'
import { FORM_LOCATION_OUTPUT_FIELDS } from './location-value'
import { findDesignerCatalogComponent, resolveDesignerCatalogComponents } from './designer-catalogs'
import {
  createLocalDesignerDataSchema,
  diagnoseDesignerDataModel,
  duplicateDesignerSubtableRelation,
  ensureDesignerSubtableRelation,
  normalizeDesignerDataModel,
  placeDesignerDataField,
  resolveDesignerTargetEntityCode,
  resolveDesignerTargetEntityCodes,
} from './data-model'
import {
  createDefaultDesignerContainerBehavior,
  createDefaultDesignerFieldBehavior,
  DEFAULT_DESIGNER_ACTION_BAR,
  DEFAULT_DESIGNER_SUBMIT_POLICY,
  diagnoseDesignerAdvancedDocument,
  normalizeDesignerAdvancedDocument,
} from './document-advanced'
import { diagnoseDesignerCatalogReference } from './catalog-reference'
import { diagnoseDesignerFormReferenceCycles } from './reference-lookup'
import {
  diagnoseDesignerReferenceLookupBinding,
  diagnoseDesignerStructuredPickerBinding,
  parseDesignerReferenceLookupBinding,
  parseDesignerStructuredPickerBinding,
} from './structured-picker'
import { isDesignerRadiusValue, normalizeDesignerRadiusValue } from './radius'
import {
  DESIGNER_DOCUMENT_VERSION,
  type DesignerComponentRegistration,
  type DesignerContainerNode,
  type DesignerDiagnostic,
  type DesignerDeviceGrid,
  type DesignerDocument,
  type DesignerDocumentDecodeResult,
  type DesignerDocumentLimits,
  type DesignerDropTarget,
  type DesignerField,
  type DesignerFieldNode,
  type DesignerGenerateLayoutRequest,
  type DesignerLayoutNode,
  type DesignerLayoutSlot,
  type DesignerOutlineItem,
  type DesignerPropertyDefinition,
  type DesignerResponsiveGrid,
  type FormDesignerCatalogs,
} from './types'

const DEFAULT_APPEARANCE: DesignerDocument['appearance'] = {
  labelPosition: 'TOP',
  labelWidth: 100,
  labelSuffix: '',
  labelAlign: 'LEFT',
  defaultPlaceholder: '',
  gridGutter: 16,
  rowGap: 8,
  defaultPcSpan: 12,
  defaultMobileSpan: 24,
  readonlyDisplayMode: 'CONTROL',
  size: 'DEFAULT',
  controlRadius: 'THEME',
  containerStyle: 'NONE',
  containerRadius: 8,
}

const SURFACE_CONTAINER_COMPONENT_TYPES = new Set([
  'group',
  'tabs',
  'row-subtable',
  'block-subtable',
])

/** 创建一份不含业务绑定的空设计文档。 */
export function createEmptyDesignerDocument(
  documentId: string,
  name = '自定义表单设计',
): DesignerDocument {
  return {
    documentVersion: DESIGNER_DOCUMENT_VERSION,
    id: documentId,
    name,
    description: '',
    dataSchema: createLocalDesignerDataSchema(name),
    uiSchema: { root: [], overlays: [] },
    appearance: deepClone(DEFAULT_APPEARANCE),
    submitPolicy: deepClone(DEFAULT_DESIGNER_SUBMIT_POLICY),
    actionBar: deepClone(DEFAULT_DESIGNER_ACTION_BAR),
    variables: [],
    dataSources: [],
    eventFlows: [],
    i18n: { enabled: false, defaultLocale: 'zh-CN', locales: ['zh-CN'], entries: [] },
    actions: [],
    extensions: {},
  }
}

/** 创建带常用字段的扁平栅格示例文档，便于首次打开设计器。 */
export function createDemoDesignerDocument(documentId: string): DesignerDocument {
  const document = createEmptyDesignerDocument(documentId)
  const samples: Array<[string, string, Partial<Record<string, unknown>>]> = [
    ['text', '申请主题', { placeholder: '请输入申请主题' }],
    ['select', '申请类型', {}],
    ['textarea', '申请说明', { rows: 4 }],
    ['number', '申请金额', { precision: 2, currencyPrefix: '¥', thousandsSeparator: true }],
    ['date', '期望完成日期', {}],
    ['file', '相关附件', {}],
  ]
  for (const [componentType, label, configuration] of samples) {
    const created = createNodeFromComponent(document, componentType, { label, configuration })
    if (created) document.uiSchema.root.push(created)
  }
  return document
}

/** 根据注册项原子创建本地字段或容器节点。 */
export function createNodeFromComponent(
  document: DesignerDocument,
  componentType: string,
  overrides: { label?: string; configuration?: Record<string, unknown>; entityCode?: string } = {},
): DesignerLayoutNode | undefined {
  const registration = findDesignerComponent(componentType)
  if (!registration || registration.availability === 'UNAVAILABLE') return undefined
  if (registration.nodeKind === 'CONTAINER') {
    const node = createContainerNode(registration, overrides.configuration)
    ensureDesignerSubtableRelation(document, node, overrides.entityCode)
    return node
  }
  const field = createDesignerField(document, registration, overrides)
  document.dataSchema.fields.push(field)
  return createFieldNode(field, registration.defaultSpan, registration.defaultShowLabel)
}

/** 在指定根或命名插槽中插入节点。 */
export function insertDesignerNode(
  document: DesignerDocument,
  node: DesignerLayoutNode,
  target: DesignerDropTarget,
): boolean {
  if (locateNode(document.uiSchema.root, node.id)) return false
  if (detachedDesignerNodeDropRejection(document, node, target)) return false
  const collection = resolveDropCollection(document, target)
  if (!collection) return false
  collection.splice(target.index, 0, node)
  positionDesignerNodeAtColumn(collection, node.id, target.columnStart)
  return true
}

/** 原子移动现有节点，并阻止容器移动到自身后代。 */
export function moveDesignerNode(
  document: DesignerDocument,
  nodeId: string,
  target: DesignerDropTarget,
): boolean {
  const located = locateNode(document.uiSchema.root, nodeId)
  if (!located) return false
  if (designerNodeDropRejection(document, nodeId, target)) return false
  const targetCollection = resolveDropCollection(document, target)
  if (!targetCollection) return false
  const [node] = located.collection.splice(located.index, 1)
  if (!node) return false
  let rawTargetIndex = target.index
  if (targetCollection === located.collection && located.index < target.index) rawTargetIndex -= 1
  const targetIndex = Math.max(0, Math.min(rawTargetIndex, targetCollection.length))
  targetCollection.splice(targetIndex, 0, node)
  positionDesignerNodeAtColumn(targetCollection, node.id, target.columnStart)
  return true
}

/**
 * 判断现有节点是否可以进入指定容器。
 *
 * @param nodes 当前完整布局树。
 * @param nodeId 被移动节点标识。
 * @param targetContainerId 目标容器标识；根布局传空值。
 * @returns 不会形成自身后代循环时返回 `true`。
 */
export function canMoveDesignerNode(
  nodes: DesignerLayoutNode[],
  nodeId: string,
  targetContainerId: string | null,
): boolean {
  if (!targetContainerId) return true
  const located = locateNode(nodes, nodeId)
  return Boolean(located && !nodeContainsContainer(located.node, targetContainerId))
}

/**
 * 校验组件目录中的新组件能否放入目标容器。
 *
 * @param document 当前设计文档。
 * @param componentType 待创建的稳定组件编码。
 * @param target 包含目标容器、命名插槽、索引和可选栅格列的完整落点。
 * @param catalogs 可选的设计器目录。新建组件时按目录三态拒绝 `UNAVAILABLE`。
 * @returns 空字符串表示允许，否则返回可直接展示的拒绝原因。
 */
export function designerComponentDropRejection(
  document: DesignerDocument,
  componentType: string,
  target: DesignerDropTarget,
  catalogs?: FormDesignerCatalogs,
): string {
  const registration =
    findDesignerCatalogComponent(componentType, catalogs) ?? findDesignerComponent(componentType)
  if (!registration) return `组件 ${componentType} 未注册`
  if (registration.availability === 'UNAVAILABLE') return registration.unavailableReason
  const targetRejection = dropTargetRejection(document, target)
  if (targetRejection) return targetRejection
  return targetContainerDropRejection(
    document,
    target.containerId,
    registration.nodeKind,
    componentType,
    false,
    0,
    undefined,
  )
}

/**
 * 校验现有设计节点能否移动到目标容器。
 *
 * @param document 当前设计文档。
 * @param nodeId 待移动节点标识。
 * @param target 包含目标容器、命名插槽、索引和可选栅格列的完整落点。
 * @returns 空字符串表示允许，否则返回可直接展示的拒绝原因。
 */
export function designerNodeDropRejection(
  document: DesignerDocument,
  nodeId: string,
  target: DesignerDropTarget,
): string {
  const located = locateNode(document.uiSchema.root, nodeId)
  if (!located) return '拖动节点不存在'
  const targetRejection = dropTargetRejection(document, target)
  if (targetRejection) return targetRejection
  const sourceNode = located.node
  if (target.containerId && nodeContainsContainer(sourceNode, target.containerId)) {
    return '不能把布局移动到自身或其后代'
  }
  if (sourceNode.nodeType === 'CONTAINER') {
    const registration = findDesignerComponent(sourceNode.componentType)
    if (!registration || registration.nodeKind !== 'CONTAINER') return '拖动布局组件未注册'
    if (registration.availability === 'UNAVAILABLE') return registration.unavailableReason
    const scopeRejection = nodeScopeDropRejection(document, sourceNode, target.containerId)
    if (scopeRejection) return scopeRejection
    return targetContainerDropRejection(
      document,
      target.containerId,
      'CONTAINER',
      sourceNode.componentType,
      false,
      nodeSubtreeDepth(sourceNode),
      undefined,
    )
  }
  const fieldId = sourceNode.fieldId
  const field = document.dataSchema.fields.find((item) => item.id === fieldId)
  if (!field) return '字段定义不存在'
  const registration = findDesignerComponent(field.componentType)
  if (!registration || registration.nodeKind !== 'FIELD') return '拖动字段组件未注册'
  if (registration.availability === 'UNAVAILABLE') return registration.unavailableReason
  return targetContainerDropRejection(
    document,
    target.containerId,
    'FIELD',
    field.componentType,
    field.display.hidden,
    0,
    field.entityCode,
  )
}

/** 从布局移除节点；字段仍保留在字段页以支持重新放置。 */
export function removeDesignerNode(
  document: DesignerDocument,
  nodeId: string,
): DesignerLayoutNode | undefined {
  return removeNodeFromCollection(document.uiSchema.root, nodeId)
}

/** 将未放置字段重新加入根布局。 */
export function restoreDesignerFieldNode(
  document: DesignerDocument,
  fieldId: string,
  relationCode?: string,
): DesignerFieldNode | undefined {
  return placeDesignerDataField(document, fieldId, relationCode)
}

/** 为尚未放置的关系创建行子表或块子表容器；嵌套关系会先补齐唯一父容器。 */
export function createDesignerRelationContainer(
  document: DesignerDocument,
  relationCode: string,
  componentType: 'row-subtable' | 'block-subtable',
): DesignerContainerNode | undefined {
  return createRelationLayout(document, relationCode, componentType, new Set())
}

/** 按父实体递归建立缺少的布局上下文；歧义父关系需要用户先手动放置。 */
function createRelationLayout(
  document: DesignerDocument,
  relationCode: string,
  componentType: 'row-subtable' | 'block-subtable',
  visiting: Set<string>,
): DesignerContainerNode | undefined {
  const relation = document.dataSchema.relations.find((item) => item.code === relationCode)
  if (!relation || visiting.has(relationCode) || visiting.size >= 16) return undefined
  const existing = findRelationContainer(document.uiSchema.root, relationCode)
  if (existing) return existing
  visiting.add(relationCode)
  let collection = document.uiSchema.root
  if (relation.parentEntityId !== document.dataSchema.rootEntity.id) {
    const parents = document.dataSchema.relations.filter(
      (item) => item.childEntity.id === relation.parentEntityId,
    )
    const placed = parents.flatMap((parent) => {
      const node = findRelationContainer(document.uiSchema.root, parent.code)
      return node ? [node] : []
    })
    const parent =
      placed.length === 1
        ? placed[0]
        : parents.length === 1
          ? createRelationLayout(document, parents[0]!.code, 'block-subtable', visiting)
          : undefined
    const slot = parent?.slots.find((item) => item.slotCode === 'content')
    if (!slot) return undefined
    collection = slot.children
  }
  const node = createNodeFromComponent(document, componentType, {
    configuration: { relationCode, title: relation.childEntity.name },
  })
  if (node?.nodeType !== 'CONTAINER') return undefined
  collection.push(node)
  return node
}

/**
 * 将字段页选择的字段和关系作为一个布局事务写入文档，嵌套关系按父实体补齐容器。
 *
 * 已放置字段和关系会被跳过；主键、系统字段不会被自动生成成普通可写控件。
 */
export function generateDesignerDataModelLayout(
  document: DesignerDocument,
  request: DesignerGenerateLayoutRequest,
): { createdNodeIds: string[]; skippedFieldIds: string[] } {
  const createdNodeIds: string[] = []
  const skippedFieldIds: string[] = []
  for (const selection of request.relations) {
    const alreadyPlaced = findRelationContainer(document.uiSchema.root, selection.relationCode)
    const node = createDesignerRelationContainer(
      document,
      selection.relationCode,
      selection.componentType,
    )
    if (node && !alreadyPlaced) createdNodeIds.push(node.id)
  }
  const explicitFields = new Set(
    request.fieldPlacements?.map((placement) => placement.fieldId) ?? [],
  )
  for (const placement of request.fieldPlacements ?? []) {
    const field = document.dataSchema.fields.find((item) => item.id === placement.fieldId)
    if (!field || field.primaryKey || field.systemField) {
      skippedFieldIds.push(placement.fieldId)
      continue
    }
    const node = placeDesignerDataField(document, placement.fieldId, placement.relationCode)
    if (node) createdNodeIds.push(node.id)
    else skippedFieldIds.push(placement.fieldId)
  }
  for (const fieldId of request.fieldIds.filter((id) => !explicitFields.has(id))) {
    const field = document.dataSchema.fields.find((item) => item.id === fieldId)
    if (!field || field.primaryKey || field.systemField) {
      skippedFieldIds.push(fieldId)
      continue
    }
    const node = placeDesignerDataField(document, fieldId)
    if (node) createdNodeIds.push(node.id)
    else skippedFieldIds.push(fieldId)
  }
  return { createdNodeIds: [...new Set(createdNodeIds)], skippedFieldIds }
}

/** 永久删除未放置字段，防止布局中出现悬空引用。 */
export function deleteUnplacedDesignerField(document: DesignerDocument, fieldId: string): boolean {
  if (collectPlacedFieldIds(document.uiSchema.root).has(fieldId)) return false
  const index = document.dataSchema.fields.findIndex((item) => item.id === fieldId)
  if (index < 0 || document.dataSchema.fields[index]?.bindingStatus !== 'UNBOUND') return false
  document.dataSchema.fields.splice(index, 1)
  return true
}

/** 复制节点及其字段引用，确保复制后的数据字段保持独立。 */
export function duplicateDesignerNode(
  document: DesignerDocument,
  nodeId: string,
): DesignerLayoutNode | undefined {
  const located = locateNode(document.uiSchema.root, nodeId)
  if (!located) return undefined
  const fieldCopies = new Map<string, string>()
  const copy = cloneNodeWithFields(document, located.node, fieldCopies)
  for (const copiedId of fieldCopies.values()) {
    const field = document.dataSchema.fields.find((item) => item.id === copiedId)
    if (field) remapCopiedFieldReferences(field.behavior, fieldCopies)
  }
  located.collection.splice(located.index + 1, 0, copy)
  return copy
}

/** 查找当前布局中的节点。 */
export function findDesignerNode(
  nodes: DesignerLayoutNode[],
  nodeId: string,
): DesignerLayoutNode | undefined {
  return locateNode(nodes, nodeId)?.node
}

/** 返回当前文档已经放置到布局中的字段主键。 */
export function collectPlacedFieldIds(nodes: DesignerLayoutNode[]): Set<string> {
  const result = new Set<string>()
  walkNodes(nodes, (node) => {
    if (node.nodeType === 'FIELD') result.add(node.fieldId)
  })
  return result
}

/** 将布局树投影成大纲数据。 */
export function createDesignerOutline(document: DesignerDocument): DesignerOutlineItem[] {
  const fields = new Map(document.dataSchema.fields.map((field) => [field.id, field]))
  const project = (node: DesignerLayoutNode): DesignerOutlineItem => {
    if (node.nodeType === 'FIELD') {
      const field = fields.get(node.fieldId)
      const registration = field ? findDesignerComponent(field.componentType) : undefined
      return {
        id: node.id,
        label: field?.label ?? '失效字段',
        typeLabel: registration?.name ?? '未知组件',
        children: [],
      }
    }
    const registration = findDesignerComponent(node.componentType)
    return {
      id: node.id,
      label: containerLabel(node, registration),
      typeLabel: registration?.name ?? node.componentType,
      children: node.slots.flatMap((slot) => slot.children.map(project)),
    }
  }
  return document.uiSchema.root.map(project)
}

/** 同步标签页配置与 typed slots，保留仍然存在的标签内容。 */
export function synchronizeContainerSlots(node: DesignerContainerNode): void {
  if (node.componentType !== 'tabs') return
  const configured = normalizeOptions(node.configuration.tabs)
  const labels = configured.length > 0 ? configured.map((item) => item.label) : ['标签页 1']
  const current = [...node.slots]
  node.slots = labels.map((label, index) => ({
    id: current[index]?.id ?? createDesignerId('slot'),
    slotCode: current[index]?.slotCode ?? `tab-${index + 1}`,
    label,
    children: current[index]?.children ?? [],
    behavior: current[index]?.behavior ?? createDefaultDesignerContainerBehavior(),
  }))
}

/** 对未知输入进行解码和完整结构诊断。 */
export function decodeDesignerDocument(
  source: unknown,
  limits: DesignerDocumentLimits = {},
): DesignerDocumentDecodeResult {
  if (!isRecord(source)) {
    return { diagnostics: [diagnostic('ERROR', 'DOCUMENT_TYPE', '导入内容必须是 JSON 对象', '$')] }
  }
  try {
    const normalized = normalizeDesignerDocument(source)
    const diagnostics = diagnoseDesignerDocumentInternal(normalized, limits)
    if (diagnostics.some((item) => item.severity === 'ERROR')) return { diagnostics }
    return { document: normalized, diagnostics }
  } catch {
    return {
      diagnostics: [
        diagnostic('ERROR', 'DOCUMENT_CLONE', '导入内容必须是可序列化的 JSON 数据', '$'),
      ],
    }
  }
}

/**
 * 将 1.0 文档无损迁移为 2.0 并执行完整诊断；当前版本也可调用，未知版本明确拒绝。
 *
 * 不修改输入，不重建既有文档、实体、关系、节点或字段身份；结果必须确认无错误后使用。
 */
export function migrateDesignerDocument(
  source: unknown,
  limits: DesignerDocumentLimits = {},
): DesignerDocumentDecodeResult {
  return decodeDesignerDocument(source, limits)
}

/**
 * 校验未知文档输入的版本、字段、组件、布局、typed slots 和引用完整性。
 *
 * 该入口承担导入边界，任何非法结构都必须返回诊断而不能把类型异常抛给工作台。
 *
 * @param catalogs 可选的设计器目录。传入后按解析结果判断组件可用性，并合并目录诊断。
 */
export function diagnoseDesignerDocument(
  source: unknown,
  limits: DesignerDocumentLimits = {},
  catalogs?: FormDesignerCatalogs,
  resourceCode?: string,
): DesignerDiagnostic[] {
  try {
    return diagnoseDesignerDocumentInternal(
      isRecord(source) ? normalizeDesignerDocument(source) : source,
      limits,
      catalogs,
      resourceCode,
    )
  } catch {
    return [diagnostic('ERROR', 'DOCUMENT_DIAGNOSTIC', '导入内容结构异常，无法完成安全诊断', '$')]
  }
}

/** 诊断优先使用目录解析后的注册项，未传入目录时回退到内置注册表。 */
function lookupDiagnoseComponent(
  componentType: string,
  catalogByType?: Map<string, DesignerComponentRegistration>,
): DesignerComponentRegistration | undefined {
  return catalogByType?.get(componentType) ?? findDesignerComponent(componentType)
}

function diagnoseDesignerDocumentInternal(
  source: unknown,
  limits: DesignerDocumentLimits,
  catalogs?: FormDesignerCatalogs,
  resourceCode?: string,
): DesignerDiagnostic[] {
  const result: DesignerDiagnostic[] = []
  if (
    Object.values(limits).some(
      (limit) => limit !== undefined && (!Number.isInteger(limit) || limit < 1),
    )
  )
    return [diagnostic('ERROR', 'DOCUMENT_LIMITS', '文档资源限制必须为正整数', '$')]
  const catalogResolution = catalogs ? resolveDesignerCatalogComponents(catalogs) : undefined
  const catalogByType = catalogResolution
    ? new Map(catalogResolution.components.map((item) => [item.componentType, item]))
    : undefined
  if (catalogResolution) result.push(...catalogResolution.diagnostics)
  if (!isRecord(source)) {
    result.push(diagnostic('ERROR', 'DOCUMENT_TYPE', '设计文档必须是对象', '$'))
    return result
  }
  if (source.documentVersion !== DESIGNER_DOCUMENT_VERSION) {
    result.push(
      diagnostic(
        'ERROR',
        'DOCUMENT_VERSION',
        `仅支持 ${DESIGNER_DOCUMENT_VERSION} 版本文档`,
        '$.documentVersion',
      ),
    )
  }
  if (
    typeof source.id !== 'string' ||
    !source.id ||
    typeof source.name !== 'string' ||
    !source.name
  ) {
    result.push(diagnostic('ERROR', 'DOCUMENT_IDENTITY', '文档标识和名称不能为空', '$'))
  }
  if (typeof source.description !== 'string') {
    result.push(diagnostic('ERROR', 'DOCUMENT_DESCRIPTION', '文档说明必须是文本', '$.description'))
  }
  const dataSchema = isRecord(source.dataSchema) ? source.dataSchema : undefined
  const uiSchema = isRecord(source.uiSchema) ? source.uiSchema : undefined
  const fields = dataSchema && Array.isArray(dataSchema.fields) ? dataSchema.fields : undefined
  const root = uiSchema && Array.isArray(uiSchema.root) ? uiSchema.root : undefined
  if (!fields || !root)
    result.push(diagnostic('ERROR', 'DOCUMENT_SCHEMA', '文档缺少 dataSchema 或 uiSchema', '$'))
  if (uiSchema) {
    diagnoseUnknownProperties(
      uiSchema,
      ['root', 'overlays'],
      '$.uiSchema',
      'UI_SCHEMA_UNKNOWN_PROPERTY',
      result,
    )
    if (!Array.isArray(uiSchema.overlays)) {
      result.push(
        diagnostic('ERROR', 'UI_SCHEMA_OVERLAYS', '弹层模块必须是数组', '$.uiSchema.overlays'),
      )
    }
  }
  if (dataSchema) {
    diagnoseUnknownProperties(
      dataSchema,
      ['source', 'rootEntity', 'entities', 'relations', 'fields'],
      '$.dataSchema',
      'DATA_SCHEMA_UNKNOWN_PROPERTY',
      result,
    )
    if (!isRecord(dataSchema.rootEntity)) {
      result.push(
        diagnostic('ERROR', 'ROOT_ENTITY', '数据模型缺少主实体', '$.dataSchema.rootEntity'),
      )
    }
    if (!Array.isArray(dataSchema.relations)) {
      result.push(
        diagnostic('ERROR', 'RELATION_CATALOG', '关系目录必须是数组', '$.dataSchema.relations'),
      )
    }
  }
  if (!isRecord(source.appearance)) {
    result.push(diagnostic('ERROR', 'DOCUMENT_APPEARANCE', '文档缺少表单外观配置', '$.appearance'))
  } else {
    diagnoseAppearance(source.appearance, '$.appearance', result)
  }
  if (!Array.isArray(source.actions))
    result.push(diagnostic('ERROR', 'DOCUMENT_ACTIONS', '声明式动作必须是数组', '$.actions'))
  if (!isRecord(source.extensions))
    result.push(diagnostic('ERROR', 'DOCUMENT_EXTENSIONS', '扩展配置必须是对象', '$.extensions'))
  const fieldIds = new Set<string>()
  const fieldKeys = new Set<string>()
  const fieldMap = new Map<string, DesignerField>()
  for (const [index, rawField] of (fields ?? []).entries()) {
    const path = `$.dataSchema.fields[${index}]`
    if (!isRecord(rawField)) {
      result.push(diagnostic('ERROR', 'FIELD_TYPE', '字段定义必须是对象', path))
      continue
    }
    const field = rawField as unknown as DesignerField
    diagnoseUnknownProperties(
      rawField,
      [
        'id',
        'entityCode',
        'key',
        'label',
        'semanticType',
        'componentType',
        'configurationVersion',
        'configuration',
        'defaultValue',
        'helpText',
        'required',
        'validation',
        'behavior',
        'display',
        'bindingStatus',
        'primaryKey',
        'systemField',
        'displayOrder',
        'binding',
      ],
      path,
      'FIELD_UNKNOWN_PROPERTY',
      result,
    )
    if (typeof field.id !== 'string' || !field.id || fieldIds.has(field.id)) {
      result.push(diagnostic('ERROR', 'FIELD_ID', '字段主键为空或重复', `${path}.id`))
    } else {
      fieldIds.add(field.id)
      fieldMap.set(field.id, field)
    }
    const scopedFieldKey = `${field.entityCode}\u0000${field.key}`
    if (typeof field.key !== 'string' || !field.key || fieldKeys.has(scopedFieldKey)) {
      result.push(diagnostic('ERROR', 'FIELD_KEY', '字段编码为空或重复', `${path}.key`))
    } else {
      fieldKeys.add(scopedFieldKey)
    }
    if (typeof field.entityCode !== 'string' || !field.entityCode) {
      result.push(
        diagnostic('ERROR', 'FIELD_ENTITY', '字段所属实体编码不能为空', `${path}.entityCode`),
      )
    }
    if (typeof field.label !== 'string' || !field.label) {
      result.push(diagnostic('ERROR', 'FIELD_LABEL', '字段名称不能为空', `${path}.label`))
    }
    if (typeof field.helpText !== 'string' || typeof field.required !== 'boolean') {
      result.push(diagnostic('ERROR', 'FIELD_METADATA', '字段帮助文字或必填配置类型不正确', path))
    }
    if (
      !['UNBOUND', 'BOUND', 'STALE', 'INCOMPATIBLE', 'MISSING'].includes(
        String(field.bindingStatus),
      )
    ) {
      result.push(
        diagnostic('ERROR', 'FIELD_BINDING_STATUS', '字段绑定状态不正确', `${path}.bindingStatus`),
      )
    }
    if (field.binding !== undefined) diagnoseFieldBinding(field.binding, `${path}.binding`, result)
    if (typeof field.primaryKey !== 'boolean' || typeof field.systemField !== 'boolean') {
      result.push(
        diagnostic('ERROR', 'FIELD_SOURCE_FLAGS', '字段主键或系统字段标识类型不正确', path),
      )
    }
    if (!Number.isFinite(field.displayOrder)) {
      result.push(
        diagnostic(
          'ERROR',
          'FIELD_DISPLAY_ORDER',
          '字段显示顺序必须是有限数字',
          `${path}.displayOrder`,
        ),
      )
    }
    const hasConfiguration = isRecord(field.configuration)
    if (!hasConfiguration)
      result.push(
        diagnostic('ERROR', 'FIELD_CONFIGURATION', '字段配置必须是对象', `${path}.configuration`),
      )
    const display = isRecord(field.display) ? field.display : undefined
    if (!display) {
      result.push(diagnostic('ERROR', 'FIELD_DISPLAY', '字段展示配置必须是对象', `${path}.display`))
    } else {
      diagnoseFieldDisplay(display, `${path}.display`, result)
    }
    if (!isRecord(field.validation)) {
      result.push(
        diagnostic('ERROR', 'FIELD_VALIDATION', '字段校验配置必须是对象', `${path}.validation`),
      )
    } else {
      diagnoseFieldValidation(field.validation, `${path}.validation`, result)
    }
    const registration =
      typeof field.componentType === 'string'
        ? lookupDiagnoseComponent(field.componentType, catalogByType)
        : undefined
    if (!registration || registration.nodeKind !== 'FIELD') {
      result.push(
        diagnostic(
          'ERROR',
          'FIELD_COMPONENT',
          `字段组件 ${field.componentType} 未注册`,
          `${path}.componentType`,
        ),
      )
      continue
    }
    if (hasConfiguration) {
      diagnoseComponentConfiguration(
        registration,
        field.configuration,
        `${path}.configuration`,
        result,
      )
      diagnoseStructuredFieldConfiguration(
        source as unknown as DesignerDocument,
        field,
        `${path}.configuration`,
        catalogs,
        result,
      )
    }
    if (field.configurationVersion !== registration.configurationVersion) {
      result.push(
        diagnostic(
          'ERROR',
          'FIELD_CONFIGURATION_VERSION',
          `${registration.name}配置版本不兼容`,
          `${path}.configurationVersion`,
        ),
      )
    }
    if (!registration.compatibleSemanticTypes.includes(field.semanticType)) {
      result.push(
        diagnostic(
          'ERROR',
          'FIELD_SEMANTIC_TYPE',
          `${registration.name}不兼容 ${field.semanticType}`,
          `${path}.semanticType`,
        ),
      )
    }
    if (registration.availability !== 'AVAILABLE') {
      result.push(diagnostic('WARNING', 'FIELD_CAPABILITY', registration.unavailableReason, path))
    }
    if (field.componentType === 'hidden' && display?.hidden !== true) {
      result.push(
        diagnostic(
          'ERROR',
          'HIDDEN_COMPONENT_VISIBILITY',
          '隐藏字段组件必须保持隐藏展示状态',
          `${path}.display.hidden`,
        ),
      )
    }
  }
  diagnoseCollectionFieldAssignments(fieldMap, result)
  const nodeIds = new Set<string>()
  if (root)
    diagnoseNodes(
      root,
      '$.uiSchema.root',
      fieldIds,
      fieldMap,
      nodeIds,
      result,
      0,
      new WeakSet(),
      limits.maxLayoutDepth ?? 32,
      catalogByType,
      catalogs,
    )
  if (uiSchema && Array.isArray(uiSchema.overlays)) {
    for (const [index, overlay] of uiSchema.overlays.entries()) {
      if (!isRecord(overlay) || !Array.isArray(overlay.root)) continue
      diagnoseNodes(
        overlay.root,
        `$.uiSchema.overlays[${index}].root`,
        fieldIds,
        fieldMap,
        nodeIds,
        result,
        0,
        new WeakSet(),
        limits.maxLayoutDepth ?? 32,
        catalogByType,
        catalogs,
      )
    }
  }
  if (
    fields &&
    root &&
    dataSchema &&
    isRecord(dataSchema.rootEntity) &&
    Array.isArray(dataSchema.relations)
  ) {
    result.push(...diagnoseDesignerDataModel(source as unknown as DesignerDocument, limits))
  }
  result.push(...diagnoseDesignerAdvancedDocument(source as unknown as DesignerDocument, catalogs))
  if (fields && dataSchema) {
    result.push(
      ...diagnoseDesignerFormReferenceCycles(
        source as unknown as DesignerDocument,
        catalogs,
        resourceCode,
      ),
    )
  }
  return result
}

/** 使用 JSON 往返克隆设计文档，确保 Core 状态不携带 Vue 代理。 */
export function cloneDesignerDocument(document: DesignerDocument): DesignerDocument {
  return deepClone(document)
}

/** 生成稳定排序的设计文档快照。 */
export function serializeDesignerDocument(document: DesignerDocument): string {
  return JSON.stringify(document)
}

/** 生成 Core 内部唯一标识；结果不承担数据库主键语义。 */
export function createDesignerId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replaceAll('-', '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
  return `${prefix}-${random}`
}

function createDesignerField(
  document: DesignerDocument,
  registration: DesignerComponentRegistration,
  overrides: { label?: string; configuration?: Record<string, unknown>; entityCode?: string },
): DesignerField {
  const entityCode = overrides.entityCode ?? document.dataSchema.rootEntity.code
  const serial = nextFieldSerial(document, registration.componentType, entityCode)
  return {
    id: createDesignerId('field'),
    entityCode,
    key: `${registration.componentType.replaceAll('-', '_')}_${serial}`,
    label: overrides.label ?? `${registration.name}${serial}`,
    semanticType: registration.semanticType,
    componentType: registration.componentType,
    configurationVersion: registration.configurationVersion,
    configuration: { ...deepClone(registration.defaultConfiguration), ...overrides.configuration },
    defaultValue: defaultValueFor(registration.semanticType),
    helpText: '',
    required: false,
    validation: {},
    behavior: createDefaultDesignerFieldBehavior(),
    display: { placeholder: '', hidden: registration.componentType === 'hidden', readonly: false },
    bindingStatus: 'UNBOUND',
    primaryKey: false,
    systemField: false,
    displayOrder: document.dataSchema.fields.length,
  }
}

function createFieldNode(
  field: DesignerField,
  defaultSpan: number,
  defaultShowLabel: boolean,
): DesignerFieldNode {
  return {
    nodeType: 'FIELD',
    id: createDesignerId('node'),
    fieldId: field.id,
    layout: createResponsiveGrid(defaultSpan, defaultShowLabel),
  }
}

function createContainerNode(
  registration: DesignerComponentRegistration,
  configuration: Record<string, unknown> | undefined,
): DesignerContainerNode {
  const node: DesignerContainerNode = {
    nodeType: 'CONTAINER',
    id: createDesignerId('node'),
    componentType: registration.componentType,
    configurationVersion: registration.configurationVersion,
    configuration: { ...deepClone(registration.defaultConfiguration), ...configuration },
    layout: createResponsiveGrid(24, registration.defaultShowLabel),
    slots: createDefaultSlots(registration),
    behavior: createDefaultDesignerContainerBehavior(),
  }
  synchronizeContainerSlots(node)
  return node
}

function createDefaultSlots(registration: DesignerComponentRegistration): DesignerLayoutSlot[] {
  if (!registration.acceptsChildren) return []
  if (registration.componentType === 'tabs') {
    return [1, 2].map((index) => ({
      id: createDesignerId('slot'),
      slotCode: `tab-${index}`,
      label: `标签页 ${index}`,
      children: [],
      behavior: createDefaultDesignerContainerBehavior(),
    }))
  }
  return [{ id: createDesignerId('slot'), slotCode: 'content', label: '内容', children: [] }]
}

function createResponsiveGrid(pcSpan: number, showLabel: boolean): DesignerResponsiveGrid {
  return {
    pc: { span: pcSpan, offset: 0, showLabel, labelPosition: 'INHERIT' },
    mobile: { span: 24, offset: 0, showLabel, labelPosition: 'INHERIT' },
  }
}

function positionDesignerNodeAtColumn(
  collection: DesignerLayoutNode[],
  nodeId: string,
  columnStart: number | undefined,
): void {
  if (columnStart === undefined) return
  const nodeIndex = collection.findIndex((item) => item.id === nodeId)
  const node = collection[nodeIndex]
  if (!node || nodeIndex < 0) return
  const desiredStart = Math.max(0, Math.min(23, Math.trunc(columnStart)))
  const span = Math.max(1, Math.min(DESIGNER_GRID_COLUMNS, node.layout.pc.span))
  let cursor = 0
  for (const previous of collection.slice(0, nodeIndex)) {
    cursor = advanceDesignerGridCursor(cursor, previous.layout.pc.offset, previous.layout.pc.span)
  }
  node.layout.pc.offset = Math.max(0, Math.min(DESIGNER_GRID_COLUMNS - span, desiredStart - cursor))
}

function defaultValueFor(type: DesignerField['semanticType']): unknown {
  if (type === 'ARRAY') return []
  if (type === 'BOOLEAN') return false
  if (type === 'NUMBER') return null
  if (type === 'OBJECT') return null
  return ''
}

function nextFieldSerial(
  document: DesignerDocument,
  componentType: string,
  entityCode: string,
): number {
  const prefix = componentType.replaceAll('-', '_')
  let serial = 1
  while (
    document.dataSchema.fields.some(
      (field) => field.entityCode === entityCode && field.key === `${prefix}_${serial}`,
    )
  )
    serial += 1
  return serial
}

function findContainerSlot(
  nodes: DesignerLayoutNode[],
  containerId: string,
  slotCode: string,
): DesignerLayoutSlot | undefined {
  for (const node of nodes) {
    if (node.nodeType !== 'CONTAINER') continue
    if (node.id === containerId) return node.slots.find((slot) => slot.slotCode === slotCode)
    for (const slot of node.slots) {
      const found = findContainerSlot(slot.children, containerId, slotCode)
      if (found) return found
    }
  }
  return undefined
}

function findRelationContainer(
  nodes: DesignerLayoutNode[],
  relationCode: string,
): DesignerContainerNode | undefined {
  for (const node of nodes) {
    if (node.nodeType !== 'CONTAINER') continue
    if (
      ['row-subtable', 'block-subtable'].includes(node.componentType) &&
      node.configuration.relationCode === relationCode
    ) {
      return node
    }
    for (const slot of node.slots) {
      const found = findRelationContainer(slot.children, relationCode)
      if (found) return found
    }
  }
  return undefined
}

function locateNode(
  nodes: DesignerLayoutNode[],
  nodeId: string,
): { node: DesignerLayoutNode; collection: DesignerLayoutNode[]; index: number } | undefined {
  const index = nodes.findIndex((node) => node.id === nodeId)
  if (index >= 0) return { node: nodes[index]!, collection: nodes, index }
  for (const node of nodes) {
    if (node.nodeType !== 'CONTAINER') continue
    for (const slot of node.slots) {
      const found = locateNode(slot.children, nodeId)
      if (found) return found
    }
  }
  return undefined
}

function removeNodeFromCollection(
  nodes: DesignerLayoutNode[],
  nodeId: string,
): DesignerLayoutNode | undefined {
  const found = locateNode(nodes, nodeId)
  if (!found) return undefined
  return found.collection.splice(found.index, 1)[0]
}

function cloneNodeWithFields(
  document: DesignerDocument,
  node: DesignerLayoutNode,
  fieldCopies: Map<string, string>,
  sharedTargetEntityCode?: string,
): DesignerLayoutNode {
  if (node.nodeType === 'FIELD') {
    const source = document.dataSchema.fields.find((field) => field.id === node.fieldId)
    if (!source || source.entityCode === sharedTargetEntityCode)
      return { ...deepClone(node), id: createDesignerId('node') }
    const copy = deepClone(source)
    copy.id = createDesignerId('field')
    copy.key = uniqueFieldKey(document, source.entityCode, `${source.key}_copy`)
    copy.label = `${source.label}副本`
    fieldCopies.set(source.id, copy.id)
    document.dataSchema.fields.push(copy)
    return { ...deepClone(node), id: createDesignerId('node'), fieldId: copy.id }
  }
  const copy = deepClone(node)
  const relation = document.dataSchema.relations.find(
    (item) => item.code === node.configuration.relationCode,
  )
  const targetCode =
    relation?.kind === 'MANY_TO_MANY' ? relation.targetEntity.code : sharedTargetEntityCode
  copy.id = createDesignerId('node')
  copy.slots = copy.slots.map((slot) => ({
    ...slot,
    id: createDesignerId('slot'),
    children: slot.children.map((child) =>
      cloneNodeWithFields(document, child, fieldCopies, targetCode),
    ),
  }))
  if (typeof copy.configuration.title === 'string')
    copy.configuration.title = `${copy.configuration.title}副本`
  duplicateDesignerSubtableRelation(document, node, copy)
  return copy
}

function uniqueFieldKey(document: DesignerDocument, entityCode: string, preferred: string): string {
  let key = preferred
  let serial = 2
  while (
    document.dataSchema.fields.some((field) => field.entityCode === entityCode && field.key === key)
  ) {
    key = `${preferred}_${serial}`
    serial += 1
  }
  return key
}

function walkNodes(nodes: DesignerLayoutNode[], visitor: (node: DesignerLayoutNode) => void): void {
  for (const node of nodes) {
    visitor(node)
    if (node.nodeType === 'CONTAINER') {
      for (const slot of node.slots) walkNodes(slot.children, visitor)
    }
  }
}

function nodeContainsContainer(node: DesignerLayoutNode, containerId: string): boolean {
  if (node.nodeType !== 'CONTAINER') return false
  if (node.id === containerId) return true
  return node.slots.some((slot) =>
    slot.children.some((child) => nodeContainsContainer(child, containerId)),
  )
}

/** 返回节点自身以下的最大相对层级，叶子节点为 0。 */
function nodeSubtreeDepth(node: DesignerLayoutNode): number {
  if (node.nodeType !== 'CONTAINER') return 0
  return node.slots.reduce(
    (maximum, slot) =>
      Math.max(maximum, ...slot.children.map((child) => 1 + nodeSubtreeDepth(child)), 0),
    0,
  )
}

/** 查找节点在根布局中的零基层级。 */
function findNodeDepth(nodes: DesignerLayoutNode[], nodeId: string, depth = 0): number | undefined {
  for (const node of nodes) {
    if (node.id === nodeId) return depth
    if (node.nodeType !== 'CONTAINER') continue
    for (const slot of node.slots) {
      const found = findNodeDepth(slot.children, nodeId, depth + 1)
      if (found !== undefined) return found
    }
  }
  return undefined
}

function diagnoseNodes(
  nodes: unknown,
  path: string,
  fieldIds: Set<string>,
  fieldMap: Map<string, DesignerField>,
  nodeIds: Set<string>,
  result: DesignerDiagnostic[],
  depth: number,
  seenNodes: WeakSet<object>,
  maxDepth: number,
  catalogByType?: Map<string, DesignerComponentRegistration>,
  catalogs?: FormDesignerCatalogs,
): void {
  if (!Array.isArray(nodes)) {
    result.push(diagnostic('ERROR', 'LAYOUT_COLLECTION', '布局 children 必须是数组', path))
    return
  }
  if (depth > maxDepth) {
    result.push(diagnostic('ERROR', 'LAYOUT_DEPTH', `布局嵌套不能超过 ${maxDepth} 层`, path))
    return
  }
  for (const [index, rawNode] of nodes.entries()) {
    const nodePath = `${path}[${index}]`
    if (!isRecord(rawNode)) {
      result.push(diagnostic('ERROR', 'NODE_TYPE', '布局节点必须是对象', nodePath))
      continue
    }
    if (seenNodes.has(rawNode)) {
      result.push(diagnostic('ERROR', 'NODE_CYCLE', '布局节点不能形成循环引用', nodePath))
      continue
    }
    seenNodes.add(rawNode)
    const node = rawNode as unknown as DesignerLayoutNode
    if (typeof node.id !== 'string' || !node.id || nodeIds.has(node.id)) {
      result.push(diagnostic('ERROR', 'NODE_ID', '布局节点主键为空或重复', `${nodePath}.id`))
    } else {
      nodeIds.add(node.id)
    }
    if (node.nodeType === 'FIELD') {
      diagnoseUnknownProperties(
        rawNode,
        ['nodeType', 'id', 'fieldId', 'layout'],
        nodePath,
        'FIELD_NODE_UNKNOWN_PROPERTY',
        result,
      )
      if (typeof node.fieldId !== 'string' || !fieldIds.has(node.fieldId))
        result.push(
          diagnostic('ERROR', 'FIELD_REFERENCE', '布局引用了不存在的字段', `${nodePath}.fieldId`),
        )
      diagnoseGrid(node.layout, `${nodePath}.layout`, result)
      continue
    }
    if (node.nodeType !== 'CONTAINER') {
      result.push(
        diagnostic(
          'ERROR',
          'NODE_TYPE',
          '布局节点类型只能是 FIELD 或 CONTAINER',
          `${nodePath}.nodeType`,
        ),
      )
      continue
    }
    diagnoseUnknownProperties(
      rawNode,
      [
        'nodeType',
        'id',
        'componentType',
        'configurationVersion',
        'configuration',
        'layout',
        'slots',
        'behavior',
        'eventBindings',
      ],
      nodePath,
      'CONTAINER_NODE_UNKNOWN_PROPERTY',
      result,
    )
    const registration =
      typeof node.componentType === 'string'
        ? lookupDiagnoseComponent(node.componentType, catalogByType)
        : undefined
    if (!registration || registration.nodeKind !== 'CONTAINER') {
      result.push(
        diagnostic(
          'ERROR',
          'CONTAINER_COMPONENT',
          `布局组件 ${node.componentType} 未注册`,
          `${nodePath}.componentType`,
        ),
      )
    } else {
      if (node.configurationVersion !== registration.configurationVersion) {
        result.push(
          diagnostic(
            'ERROR',
            'CONTAINER_CONFIGURATION_VERSION',
            `${registration.name}配置版本不兼容`,
            `${nodePath}.configurationVersion`,
          ),
        )
      }
      if (registration.availability !== 'AVAILABLE') {
        result.push(
          diagnostic('WARNING', 'CONTAINER_CAPABILITY', registration.unavailableReason, nodePath),
        )
      }
      if (!isRecord(node.configuration)) {
        result.push(
          diagnostic(
            'ERROR',
            'CONTAINER_CONFIGURATION',
            `${registration.name}配置必须是对象`,
            `${nodePath}.configuration`,
          ),
        )
      } else {
        diagnoseComponentConfiguration(
          registration,
          node.configuration,
          `${nodePath}.configuration`,
          result,
        )
        if (registration.componentType === 'iframe') {
          diagnoseIframeConfiguration(
            node.configuration,
            `${nodePath}.configuration`,
            catalogs,
            result,
          )
        }
      }
      if (!Array.isArray(node.slots)) {
        result.push(
          diagnostic(
            'ERROR',
            'CONTAINER_SLOTS',
            `${registration.name}命名插槽必须是数组`,
            `${nodePath}.slots`,
          ),
        )
      }
    }
    diagnoseGrid(node.layout, `${nodePath}.layout`, result)
    const slots = Array.isArray(node.slots) ? node.slots : []
    const slotCodes = new Set<string>()
    const slotIds = new Set<string>()
    if (registration?.nodeKind === 'CONTAINER') {
      if (!registration.acceptsChildren && slots.length > 0) {
        result.push(
          diagnostic(
            'ERROR',
            'LEAF_CONTAINER_SLOT',
            `${registration.name}不能携带命名插槽或子节点`,
            `${nodePath}.slots`,
          ),
        )
      } else if (registration.acceptsChildren && node.componentType !== 'tabs') {
        if (slots.length !== 1 || slots[0]?.slotCode !== 'content') {
          result.push(
            diagnostic(
              'ERROR',
              'CONTENT_CONTAINER_SLOT',
              `${registration.name}必须且只能包含一个 content 命名插槽`,
              `${nodePath}.slots`,
            ),
          )
        }
      } else if (node.componentType === 'tabs' && slots.length === 0) {
        result.push(
          diagnostic('ERROR', 'TABS_SLOT', '标签页至少需要一个命名插槽', `${nodePath}.slots`),
        )
      }
    }
    for (const [slotIndex, rawSlot] of slots.entries()) {
      const slotPath = `${nodePath}.slots[${slotIndex}]`
      if (!isRecord(rawSlot)) {
        result.push(diagnostic('ERROR', 'SLOT_TYPE', '命名插槽必须是对象', slotPath))
        continue
      }
      const slot = rawSlot as unknown as DesignerLayoutSlot
      if (typeof slot.id !== 'string' || !slot.id || slotIds.has(slot.id))
        result.push(diagnostic('ERROR', 'SLOT_ID', '命名插槽主键为空或重复', `${slotPath}.id`))
      else slotIds.add(slot.id)
      if (typeof slot.label !== 'string')
        result.push(
          diagnostic('ERROR', 'SLOT_LABEL', '命名插槽标签必须是文本', `${slotPath}.label`),
        )
      if (typeof slot.slotCode !== 'string' || !slot.slotCode)
        result.push(diagnostic('ERROR', 'SLOT_CODE', '命名插槽编码不能为空', slotPath))
      else if (slotCodes.has(slot.slotCode))
        result.push(
          diagnostic(
            'ERROR',
            'SLOT_CODE_DUPLICATE',
            '同一容器内命名插槽编码不能重复',
            `${nodePath}.slots[${slotIndex}].slotCode`,
          ),
        )
      else slotCodes.add(slot.slotCode)
      diagnoseUnknownProperties(
        rawSlot,
        ['id', 'slotCode', 'label', 'children', 'behavior'],
        slotPath,
        'SLOT_UNKNOWN_PROPERTY',
        result,
      )
      if (!Array.isArray(slot.children)) {
        result.push(
          diagnostic(
            'ERROR',
            'SLOT_CHILDREN',
            '命名插槽 children 必须是数组',
            `${slotPath}.children`,
          ),
        )
        continue
      }
      if (['row-subtable', 'block-subtable'].includes(node.componentType)) {
        const columnFieldIds = new Set<string>()
        for (const [childIndex, rawChild] of slot.children.entries()) {
          const childPath = `${nodePath}.slots[${slotIndex}].children[${childIndex}]`
          if (!isRecord(rawChild)) {
            result.push(
              diagnostic('ERROR', 'SUBTABLE_CHILD_TYPE', '子表子节点必须是对象', childPath),
            )
            continue
          }
          const child = rawChild as unknown as DesignerLayoutNode
          if (child.nodeType !== 'FIELD') continue
          if (columnFieldIds.has(child.fieldId)) {
            result.push(
              diagnostic(
                'ERROR',
                'SUBTABLE_COLUMN_DUPLICATE',
                '同一子表不能重复引用同一个字段列',
                `${childPath}.fieldId`,
              ),
            )
          }
          columnFieldIds.add(child.fieldId)
          const childField = fieldMap.get(child.fieldId)
          const childDisplay =
            childField && isRecord(childField.display) ? childField.display : undefined
          if (childDisplay?.hidden === true || childField?.componentType === 'hidden') {
            result.push(
              diagnostic(
                'WARNING',
                'SUBTABLE_HIDDEN_FIELD',
                '隐藏字段保留在设计结构中，但不会作为运行子表列展示',
                childPath,
              ),
            )
          }
        }
      }
      diagnoseNodes(
        slot.children,
        `${nodePath}.slots[${slotIndex}].children`,
        fieldIds,
        fieldMap,
        nodeIds,
        result,
        depth + 1,
        seenNodes,
        maxDepth,
        catalogByType,
        catalogs,
      )
    }
  }
}

/** 对尚未进入布局树的节点执行与移动操作一致的落点约束。 */
function detachedDesignerNodeDropRejection(
  document: DesignerDocument,
  node: DesignerLayoutNode,
  target: DesignerDropTarget,
): string {
  const targetRejection = dropTargetRejection(document, target)
  if (targetRejection) return targetRejection
  if (node.nodeType === 'CONTAINER') {
    const registration = findDesignerComponent(node.componentType)
    if (!registration || registration.nodeKind !== 'CONTAINER') return '待插入布局组件未注册'
    if (registration.availability === 'UNAVAILABLE') return registration.unavailableReason
    const scopeRejection = nodeScopeDropRejection(document, node, target.containerId)
    if (scopeRejection) return scopeRejection
    return targetContainerDropRejection(
      document,
      target.containerId,
      'CONTAINER',
      node.componentType,
      false,
      nodeSubtreeDepth(node),
      undefined,
    )
  }
  const field = document.dataSchema.fields.find((item) => item.id === node.fieldId)
  if (!field) return '待插入节点引用的字段不存在'
  const registration = findDesignerComponent(field.componentType)
  if (!registration || registration.nodeKind !== 'FIELD') return '待插入字段组件未注册'
  if (registration.availability === 'UNAVAILABLE') return registration.unavailableReason
  return targetContainerDropRejection(
    document,
    target.containerId,
    'FIELD',
    field.componentType,
    field.display.hidden,
    0,
    field.entityCode,
  )
}

/** 校验目标插槽、索引和空白栅格坐标，写入口不会再依赖 UI 预检查。 */
function dropTargetRejection(document: DesignerDocument, target: DesignerDropTarget): string {
  if (!Number.isInteger(target.index)) return '目标位置索引无效'
  if (
    target.columnStart !== undefined &&
    (!Number.isInteger(target.columnStart) || target.columnStart < 0 || target.columnStart > 23)
  ) {
    return '目标栅格起始列必须为 0～23 的整数'
  }
  const collection = resolveDropCollection(document, target)
  if (!collection) return target.containerId ? '目标命名插槽不存在' : '根布局目标无效'
  if (target.index < 0 || target.index > collection.length) return '目标位置超出可插入范围'
  return ''
}

/** 解析经过 DropPolicy 校验的真实写入集合。 */
function resolveDropCollection(
  document: DesignerDocument,
  target: DesignerDropTarget,
): DesignerLayoutNode[] | undefined {
  if (!target.containerId) return target.slotCode === 'root' ? document.uiSchema.root : undefined
  return findContainerSlot(document.uiSchema.root, target.containerId, target.slotCode)?.children
}

/** 对根布局或显式容器执行统一落点约束。 */
function targetContainerDropRejection(
  document: DesignerDocument,
  targetContainerId: string | null,
  sourceKind: DesignerComponentRegistration['nodeKind'],
  sourceComponentType: string,
  sourceHidden: boolean,
  sourceSubtreeDepth: number,
  sourceEntityCode: string | undefined,
): string {
  const targetDepth = targetContainerId
    ? findNodeDepth(document.uiSchema.root, targetContainerId)
    : -1
  if (targetContainerId && targetDepth === undefined) return '目标容器不存在'
  if ((targetDepth ?? -1) + 1 + sourceSubtreeDepth > 32) return '布局嵌套不能超过 32 层'
  if (
    ['row-subtable', 'block-subtable'].includes(sourceComponentType) &&
    relationDepthAtTarget(document.uiSchema.root, targetContainerId) >= 16
  )
    return '关系嵌套不能超过 16 层'
  if (sourceKind === 'FIELD' && sourceEntityCode) {
    const targetEntityCode = resolveDesignerTargetEntityCode(document, targetContainerId)
    if (!targetEntityCode) return '目标子表尚未绑定有效关系'
    if (!resolveDesignerTargetEntityCodes(document, targetContainerId).includes(sourceEntityCode)) {
      return `字段属于实体 ${sourceEntityCode}，不能放入实体 ${targetEntityCode} 的布局`
    }
  }
  if (!targetContainerId) return ''
  const target = findDesignerNode(document.uiSchema.root, targetContainerId)
  if (!target || target.nodeType !== 'CONTAINER') return '目标容器不存在'
  const targetRegistration = findDesignerComponent(target.componentType)
  if (!targetRegistration?.acceptsChildren)
    return `${targetRegistration?.name ?? '目标组件'}不接受子节点`
  if (!['row-subtable', 'block-subtable'].includes(target.componentType)) return ''
  if (sourceKind !== 'FIELD') return ''
  if (sourceHidden || sourceComponentType === 'hidden') return '隐藏字段不能作为子表可见列'
  return ''
}

function diagnoseStructuredFieldConfiguration(
  document: DesignerDocument,
  field: DesignerField,
  path: string,
  catalogs: FormDesignerCatalogs | undefined,
  result: DesignerDiagnostic[],
): void {
  if (field.componentType === 'data-dialog' || field.componentType === 'custom-data') {
    result.push(
      ...diagnoseDesignerStructuredPickerBinding(
        parseDesignerStructuredPickerBinding(field.configuration.picker),
        document,
        `${path}.picker`,
        catalogs,
      ),
    )
  }
  if (field.componentType === 'form-reference' || field.componentType === 'process-reference') {
    result.push(
      ...diagnoseDesignerReferenceLookupBinding(
        parseDesignerReferenceLookupBinding(field.configuration.lookup),
        document,
        `${path}.lookup`,
        catalogs,
        field.componentType === 'process-reference' ? 'PROCESS' : 'FORM',
      ),
    )
  }
}

function diagnoseIframeConfiguration(
  configuration: Record<string, unknown>,
  path: string,
  catalogs: FormDesignerCatalogs | undefined,
  result: DesignerDiagnostic[],
): void {
  const resourceCode = configuration.resourceCode
  if (typeof resourceCode === 'string' && resourceCode) {
    result.push(
      ...diagnoseDesignerCatalogReference(catalogs, 'IFRAME', resourceCode, `${path}.resourceCode`),
    )
  }
  if (typeof configuration.url === 'string' && configuration.url) {
    result.push(
      diagnostic(
        'WARNING',
        'IFRAME_LEGACY_URL',
        '自由 URL 已不再是推荐协议，运行不会加载该地址，请改选受控资源',
        `${path}.url`,
      ),
    )
  }
}

/** 按当前注册版本的白名单、控件类型和约束诊断组件配置。 */
function diagnoseComponentConfiguration(
  registration: DesignerComponentRegistration,
  configuration: Record<string, unknown>,
  path: string,
  result: DesignerDiagnostic[],
): void {
  const definitions = new Map(registration.properties.map((item) => [item.key, item]))
  const allowedKeys = new Set([
    ...Object.keys(registration.defaultConfiguration),
    ...definitions.keys(),
    ...(registration.nodeKind === 'FIELD' ? ['columnWidth'] : []),
  ])
  diagnoseUnknownProperties(
    configuration,
    allowedKeys,
    path,
    'COMPONENT_CONFIGURATION_UNKNOWN_PROPERTY',
    result,
  )
  for (const [key, value] of Object.entries(configuration)) {
    if (!allowedKeys.has(key)) continue
    if (key === 'columnWidth' && registration.nodeKind === 'FIELD') {
      if (
        value !== undefined &&
        value !== null &&
        (typeof value !== 'number' || !Number.isFinite(value) || value < 80 || value > 800)
      ) {
        result.push(
          diagnostic(
            'ERROR',
            'COMPONENT_CONFIGURATION_INVALID_VALUE',
            '表格列宽必须为 80 到 800 之间的数字',
            `${path}.${key}`,
          ),
        )
      }
      continue
    }
    const definition = definitions.get(key)
    if (definition) {
      diagnosePropertyValue(
        registration,
        definition,
        value,
        registration.defaultConfiguration[key] === null,
        `${path}.${key}`,
        result,
      )
      continue
    }
    diagnoseInferredConfigurationValue(
      registration,
      key,
      registration.defaultConfiguration[key],
      value,
      `${path}.${key}`,
      result,
    )
  }
  diagnoseRelatedConfigurationValues(registration, configuration, path, result)
}

function diagnosePropertyValue(
  registration: DesignerComponentRegistration,
  definition: DesignerPropertyDefinition,
  value: unknown,
  nullable: boolean,
  path: string,
  result: DesignerDiagnostic[],
): void {
  if (value === null && nullable) return
  const editor = definition.editor
  if (editor.type === 'IDENTIFIER') {
    if (typeof value !== 'string' || !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(value)) {
      result.push(
        diagnostic(
          'ERROR',
          'COMPONENT_CONFIGURATION_IDENTIFIER',
          `${registration.name}的“${definition.label}”必须以字母开头且只能包含字母、数字和下划线`,
          path,
        ),
      )
    }
    return
  }
  if (
    ['TEXT', 'TEXTAREA', 'COLOR', 'DATE_FORMAT', 'FILE_TYPES', 'RESOURCE_REFERENCE'].includes(
      editor.type,
    )
  ) {
    if (typeof value !== 'string')
      pushConfigurationTypeDiagnostic(registration, definition.label, path, result)
    return
  }
  if (editor.type === 'FIELD_ID') {
    if (typeof value !== 'string')
      pushConfigurationTypeDiagnostic(registration, definition.label, path, result)
    return
  }
  if (editor.type === 'URL') {
    if (typeof value !== 'string') {
      pushConfigurationTypeDiagnostic(registration, definition.label, path, result)
      return
    }
    if (value && !isHttpsUrl(value)) {
      result.push(
        diagnostic(
          'ERROR',
          'COMPONENT_CONFIGURATION_HTTPS_URL',
          `${registration.name}的“${definition.label}”只允许完整 HTTPS 地址`,
          path,
        ),
      )
    }
    return
  }
  if (editor.type === 'BOOLEAN') {
    if (typeof value !== 'boolean')
      pushConfigurationTypeDiagnostic(registration, definition.label, path, result)
    return
  }
  if (
    editor.type === 'NUMBER' ||
    editor.type === 'PRESET_NUMBER' ||
    editor.type === 'GRID_SPAN' ||
    editor.type === 'GRID_OFFSET'
  ) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      pushConfigurationTypeDiagnostic(registration, definition.label, path, result)
      return
    }
    const minimum = 'minimum' in editor ? editor.minimum : undefined
    const maximum = 'maximum' in editor ? editor.maximum : undefined
    if ((minimum !== undefined && value < minimum) || (maximum !== undefined && value > maximum)) {
      result.push(
        diagnostic(
          'ERROR',
          'COMPONENT_CONFIGURATION_RANGE',
          `${registration.name}的“${definition.label}”超出允许范围`,
          path,
        ),
      )
    }
    return
  }
  if (editor.type === 'SELECT' || editor.type === 'SEGMENTED') {
    const optionValues = editor.options.map((item) => item.value)
    if (
      !optionValues.some((optionValue) => optionValue === value) &&
      editor.legacyValuePolicy !== 'PRESERVE'
    ) {
      result.push(
        diagnostic(
          'ERROR',
          'COMPONENT_CONFIGURATION_ENUM',
          `${registration.name}的“${definition.label}”不是受支持的选项`,
          path,
        ),
      )
    }
    return
  }
  if (editor.type === 'RADIUS') {
    if (editor.includeInherit && value === 'INHERIT') return
    if (!isDesignerRadiusValue(value)) {
      result.push(
        diagnostic(
          'ERROR',
          'COMPONENT_CONFIGURATION_RADIUS',
          `${registration.name}的“${definition.label}”必须是跟随系统或 0～32 的 4 的倍数像素`,
          path,
        ),
      )
    }
    return
  }
  if (editor.type === 'OPTIONS') {
    diagnoseConfigurationOptions(registration, definition.label, value, path, result, new WeakSet())
    return
  }
  if (editor.type === 'MULTI_SELECT') {
    if (!Array.isArray(value)) {
      pushConfigurationTypeDiagnostic(registration, definition.label, path, result)
      return
    }
    const optionValues = editor.options.map((item) => item.value)
    for (const [index, item] of value.entries()) {
      if (
        !optionValues.some((optionValue) => optionValue === item) &&
        editor.legacyValuePolicy !== 'PRESERVE'
      ) {
        result.push(
          diagnostic(
            'ERROR',
            'COMPONENT_CONFIGURATION_ENUM',
            `${registration.name}的“${definition.label}”包含不受支持的选项`,
            `${path}[${index}]`,
          ),
        )
      }
    }
    return
  }
  if (editor.type === 'RESULT_KEYS') {
    if (!Array.isArray(value)) {
      pushConfigurationTypeDiagnostic(registration, definition.label, path, result)
      return
    }
    for (const [index, item] of value.entries()) {
      if (typeof item !== 'object' || item === null || Array.isArray(item)) {
        pushConfigurationTypeDiagnostic(registration, definition.label, `${path}[${index}]`, result)
        continue
      }
      const key = (item as Record<string, unknown>).key
      const name = (item as Record<string, unknown>).name
      if (typeof key !== 'string' || !key || (name !== undefined && typeof name !== 'string')) {
        pushConfigurationTypeDiagnostic(registration, definition.label, `${path}[${index}]`, result)
      }
    }
    return
  }
  if (editor.type === 'FIELD_ASSIGNMENTS') {
    if (!Array.isArray(value)) {
      pushConfigurationTypeDiagnostic(registration, definition.label, path, result)
      return
    }
    for (const [index, item] of value.entries()) {
      if (typeof item !== 'object' || item === null || Array.isArray(item)) {
        pushConfigurationTypeDiagnostic(registration, definition.label, `${path}[${index}]`, result)
        continue
      }
      const sourceKey = (item as Record<string, unknown>).sourceKey
      const targetFieldId = (item as Record<string, unknown>).targetFieldId
      if (typeof sourceKey !== 'string' || typeof targetFieldId !== 'string') {
        pushConfigurationTypeDiagnostic(registration, definition.label, `${path}[${index}]`, result)
      }
    }
    return
  }
  if (editor.type === 'STRUCTURED_PICKER' || editor.type === 'REFERENCE_LOOKUP') {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      pushConfigurationTypeDiagnostic(registration, definition.label, path, result)
    }
  }
}

/** 复验同一组件内部的成对配置，避免各属性单独合法但组合后失去业务语义。 */
function diagnoseRelatedConfigurationValues(
  registration: DesignerComponentRegistration,
  configuration: Record<string, unknown>,
  path: string,
  result: DesignerDiagnostic[],
): void {
  diagnoseOrderedConfigurationPair(
    registration,
    configuration,
    'minimum',
    'maximum',
    '最小值',
    '最大值',
    path,
    result,
  )
  diagnoseOrderedConfigurationPair(
    registration,
    configuration,
    'minHeight',
    'maxHeight',
    '最小高度',
    '最大高度',
    path,
    result,
  )
  diagnoseOrderedConfigurationPair(
    registration,
    configuration,
    'minLength',
    'maxLength',
    '最小长度',
    '最大长度',
    path,
    result,
  )
  const minimumSelections = configuration.minimumSelections
  const maximumSelections = configuration.maximumSelections
  if (
    isFiniteNumber(minimumSelections) &&
    isFiniteNumber(maximumSelections) &&
    maximumSelections > 0 &&
    minimumSelections > maximumSelections
  ) {
    result.push(
      diagnostic(
        'ERROR',
        'COMPONENT_CONFIGURATION_RELATION',
        `${registration.name}的最少选择不能大于最多选择`,
        `${path}.minimumSelections`,
      ),
    )
  }
  if (registration.componentType === 'position') {
    diagnosePositionConfiguration(registration, configuration, path, result)
  }
  if (registration.componentType === 'ocr') {
    const mappings = parseDesignerFieldAssignments(configuration.fieldMappings)
    const keys = parseDesignerResultKeys(configuration.resultKeys)
    if (keys.length === 0 && mappings.length > 0) {
      result.push(
        diagnostic(
          'ERROR',
          'OCR_MAPPING_MISSING_TYPE',
          'OCR 配置了回填映射但尚未声明接口返回值',
          `${path}.resultKeys`,
        ),
      )
    }
  }
}

function diagnoseOrderedConfigurationPair(
  registration: DesignerComponentRegistration,
  configuration: Record<string, unknown>,
  minimumKey: string,
  maximumKey: string,
  minimumLabel: string,
  maximumLabel: string,
  path: string,
  result: DesignerDiagnostic[],
): void {
  const minimum = configuration[minimumKey]
  const maximum = configuration[maximumKey]
  if (!isFiniteNumber(minimum) || !isFiniteNumber(maximum) || minimum <= maximum) return
  result.push(
    diagnostic(
      'ERROR',
      'COMPONENT_CONFIGURATION_RELATION',
      `${registration.name}的${minimumLabel}不能大于${maximumLabel}`,
      `${path}.${minimumKey}`,
    ),
  )
}

function diagnosePositionConfiguration(
  registration: DesignerComponentRegistration,
  configuration: Record<string, unknown>,
  path: string,
  result: DesignerDiagnostic[],
): void {
  const outputFields = Array.isArray(configuration.outputFields)
    ? configuration.outputFields.filter((item) => typeof item === 'string')
    : []
  const mappings = parseDesignerFieldAssignments(configuration.fieldMappings)
  if (outputFields.length === 0 && mappings.length === 0) {
    result.push(
      diagnostic(
        'ERROR',
        'LOCATION_OUTPUT_EMPTY',
        `${registration.name}至少勾选一项输出或配置一条回填映射`,
        `${path}.outputFields`,
      ),
    )
  }
  const hasLongitude = outputFields.includes('longitude')
  const hasLatitude = outputFields.includes('latitude')
  if (hasLongitude !== hasLatitude) {
    result.push(
      diagnostic(
        'ERROR',
        'LOCATION_COORDINATE_PAIR',
        '经度与纬度必须同时勾选',
        `${path}.outputFields`,
      ),
    )
  }
}

function diagnoseCollectionFieldAssignments(
  fieldMap: Map<string, DesignerField>,
  result: DesignerDiagnostic[],
): void {
  for (const field of fieldMap.values()) {
    const path = `$.dataSchema.fields[id=${field.id}].configuration`
    const keys = assignmentSourceKeys(field)
    const mappings = parseDesignerFieldAssignments(field.configuration.fieldMappings)
    const seenTargets = new Set<string>()
    for (const [index, mapping] of mappings.entries()) {
      const mappingPath = `${path}.fieldMappings[${index}]`
      if (keys.length > 0 && !keys.includes(mapping.sourceKey)) {
        result.push(
          diagnostic(
            'ERROR',
            'FIELD_ASSIGNMENT_UNKNOWN_SOURCE',
            `回填来源键 ${mapping.sourceKey} 未在当前组件声明`,
            `${mappingPath}.sourceKey`,
          ),
        )
      }
      const target = fieldMap.get(mapping.targetFieldId)
      if (!target) {
        result.push(
          diagnostic(
            'ERROR',
            'FIELD_ASSIGNMENT_UNKNOWN_TARGET',
            '回填目标字段不存在',
            `${mappingPath}.targetFieldId`,
          ),
        )
        continue
      }
      if (target.entityCode !== field.entityCode) {
        result.push(
          diagnostic(
            'ERROR',
            'FIELD_ASSIGNMENT_CROSS_ENTITY',
            '回填目标必须属于同一实体',
            `${mappingPath}.targetFieldId`,
          ),
        )
      }
      if (seenTargets.has(mapping.targetFieldId)) {
        result.push(
          diagnostic(
            'WARNING',
            'FIELD_ASSIGNMENT_DUPLICATE_TARGET',
            '同一目标字段被多条回填映射指向',
            `${mappingPath}.targetFieldId`,
          ),
        )
      }
      seenTargets.add(mapping.targetFieldId)
      if (assignmentTypeMismatch(mapping.sourceKey, target)) {
        result.push(
          diagnostic(
            'WARNING',
            'FIELD_ASSIGNMENT_TYPE_MISMATCH',
            `来源键 ${mapping.sourceKey} 与目标组件 ${target.componentType} 类型不匹配`,
            `${mappingPath}.targetFieldId`,
          ),
        )
      }
    }
    const scanParameterFieldId = field.configuration.scanParameterFieldId
    if (typeof scanParameterFieldId === 'string' && scanParameterFieldId) {
      const target = fieldMap.get(scanParameterFieldId)
      if (!target) {
        result.push(
          diagnostic(
            'ERROR',
            'FIELD_ASSIGNMENT_UNKNOWN_TARGET',
            '扫码入参字段不存在',
            `${path}.scanParameterFieldId`,
          ),
        )
      } else if (target.entityCode !== field.entityCode) {
        result.push(
          diagnostic(
            'ERROR',
            'FIELD_ASSIGNMENT_CROSS_ENTITY',
            '扫码入参字段必须属于同一实体',
            `${path}.scanParameterFieldId`,
          ),
        )
      }
    }
  }
}

function assignmentSourceKeys(field: DesignerField): string[] {
  if (field.componentType === 'ocr') {
    return parseDesignerResultKeys(field.configuration.resultKeys).map((item) => item.key)
  }
  if (field.componentType === 'position') {
    return [...FORM_LOCATION_OUTPUT_FIELDS]
  }
  return []
}

function assignmentTypeMismatch(sourceKey: string, target: DesignerField): boolean {
  if (sourceKey === 'adcodePath') return target.componentType !== 'region'
  if (sourceKey === 'longitude' || sourceKey === 'latitude' || sourceKey === 'accuracyMeters') {
    return target.semanticType !== 'NUMBER' && target.semanticType !== 'STRING'
  }
  return target.componentType === 'region'
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

function diagnoseConfigurationOptions(
  registration: DesignerComponentRegistration,
  label: string,
  source: unknown,
  path: string,
  result: DesignerDiagnostic[],
  seen: WeakSet<object>,
): void {
  if (!Array.isArray(source)) {
    pushConfigurationTypeDiagnostic(registration, label, path, result)
    return
  }
  if (seen.has(source)) {
    result.push(
      diagnostic('ERROR', 'COMPONENT_CONFIGURATION_CYCLE', `${label}不能形成循环引用`, path),
    )
    return
  }
  seen.add(source)
  for (const [index, item] of source.entries()) {
    const itemPath = `${path}[${index}]`
    if (['string', 'number', 'boolean'].includes(typeof item)) continue
    if (!isRecord(item)) {
      result.push(
        diagnostic(
          'ERROR',
          'COMPONENT_CONFIGURATION_OPTION',
          `${registration.name}的“${label}”包含无效选项`,
          itemPath,
        ),
      )
      continue
    }
    diagnoseUnknownProperties(
      item,
      ['label', 'value', 'description', 'disabled', 'children'],
      itemPath,
      'COMPONENT_CONFIGURATION_OPTION_UNKNOWN_PROPERTY',
      result,
    )
    if (
      typeof item.label !== 'string' ||
      !['string', 'number', 'boolean'].includes(typeof item.value)
    ) {
      result.push(
        diagnostic(
          'ERROR',
          'COMPONENT_CONFIGURATION_OPTION',
          `${registration.name}的“${label}”选项必须包含文本标签和标量值`,
          itemPath,
        ),
      )
    }
    if (
      item.description !== undefined &&
      item.description !== null &&
      typeof item.description !== 'string'
    ) {
      result.push(
        diagnostic(
          'ERROR',
          'COMPONENT_CONFIGURATION_OPTION',
          '选项说明必须是文本',
          `${itemPath}.description`,
        ),
      )
    }
    if (item.disabled !== undefined && typeof item.disabled !== 'boolean') {
      result.push(
        diagnostic(
          'ERROR',
          'COMPONENT_CONFIGURATION_OPTION',
          '选项禁用状态必须是布尔值',
          `${itemPath}.disabled`,
        ),
      )
    }
    if (item.children !== undefined) {
      diagnoseConfigurationOptions(
        registration,
        label,
        item.children,
        `${itemPath}.children`,
        result,
        seen,
      )
    }
  }
}

function diagnoseInferredConfigurationValue(
  registration: DesignerComponentRegistration,
  key: string,
  expected: unknown,
  value: unknown,
  path: string,
  result: DesignerDiagnostic[],
): void {
  const matches = Array.isArray(expected)
    ? Array.isArray(value)
    : expected === null
      ? value === null
      : typeof value === typeof expected
  if (!matches || (typeof value === 'number' && !Number.isFinite(value))) {
    result.push(
      diagnostic(
        'ERROR',
        'COMPONENT_CONFIGURATION_TYPE',
        `${registration.name}的“${key}”类型不正确`,
        path,
      ),
    )
  }
}

function pushConfigurationTypeDiagnostic(
  registration: DesignerComponentRegistration,
  label: string,
  path: string,
  result: DesignerDiagnostic[],
): void {
  result.push(
    diagnostic(
      'ERROR',
      'COMPONENT_CONFIGURATION_TYPE',
      `${registration.name}的“${label}”类型不正确`,
      path,
    ),
  )
}

function diagnoseFieldDisplay(
  display: Record<string, unknown>,
  path: string,
  result: DesignerDiagnostic[],
): void {
  diagnoseUnknownProperties(
    display,
    ['placeholder', 'hidden', 'readonly'],
    path,
    'FIELD_DISPLAY_UNKNOWN_PROPERTY',
    result,
  )
  if (
    typeof display.hidden !== 'boolean' ||
    typeof display.readonly !== 'boolean' ||
    typeof display.placeholder !== 'string'
  ) {
    result.push(diagnostic('ERROR', 'FIELD_DISPLAY_VALUE', '字段展示配置类型不正确', path))
  }
}

function diagnoseFieldValidation(
  validation: Record<string, unknown>,
  path: string,
  result: DesignerDiagnostic[],
): void {
  diagnoseUnknownProperties(
    validation,
    ['minimumLength', 'maximumLength', 'minimum', 'maximum', 'pattern', 'message'],
    path,
    'FIELD_VALIDATION_UNKNOWN_PROPERTY',
    result,
  )
  for (const key of ['minimumLength', 'maximumLength'] as const) {
    const value = validation[key]
    if (value !== undefined && (!Number.isInteger(value) || (value as number) < 0)) {
      result.push(
        diagnostic('ERROR', 'FIELD_VALIDATION_NUMBER', `${key} 必须是非负整数`, `${path}.${key}`),
      )
    }
  }
  for (const key of ['minimum', 'maximum'] as const) {
    const value = validation[key]
    if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value))) {
      result.push(
        diagnostic('ERROR', 'FIELD_VALIDATION_NUMBER', `${key} 必须是有限数值`, `${path}.${key}`),
      )
    }
  }
  for (const key of ['pattern', 'message'] as const) {
    const value = validation[key]
    if (value !== undefined && typeof value !== 'string') {
      result.push(
        diagnostic('ERROR', 'FIELD_VALIDATION_TEXT', `${key} 必须是文本`, `${path}.${key}`),
      )
    }
  }
}

function diagnoseFieldBinding(source: unknown, path: string, result: DesignerDiagnostic[]): void {
  if (!isRecord(source)) {
    result.push(diagnostic('ERROR', 'FIELD_BINDING', '字段绑定必须是对象', path))
    return
  }
  diagnoseUnknownProperties(
    source,
    ['provider', 'sourceId', 'fieldId', 'fieldPath', 'sourceDataType', 'sourceRevision'],
    path,
    'FIELD_BINDING_UNKNOWN_PROPERTY',
    result,
  )
  for (const key of ['provider', 'sourceId', 'fieldId', 'fieldPath', 'sourceDataType'] as const) {
    if (typeof source[key] !== 'string' || !source[key]) {
      result.push(
        diagnostic('ERROR', 'FIELD_BINDING_VALUE', '字段绑定标识不能为空', `${path}.${key}`),
      )
    }
  }
  if (source.sourceRevision !== undefined && !Number.isInteger(source.sourceRevision)) {
    result.push(
      diagnostic(
        'ERROR',
        'FIELD_BINDING_VALUE',
        '字段来源版本必须是整数',
        `${path}.sourceRevision`,
      ),
    )
  }
}

function diagnoseUnknownProperties(
  source: Record<string, unknown>,
  allowedKeys: Iterable<string>,
  path: string,
  code: string,
  result: DesignerDiagnostic[],
): void {
  const allowed = new Set(allowedKeys)
  for (const key of Object.keys(source)) {
    if (allowed.has(key)) continue
    result.push(diagnostic('ERROR', code, `不支持属性 ${key}`, `${path}.${key}`))
  }
}

/** 校验表单级外观配置，避免合法 JSON 在渲染阶段才因异常类型失败。 */
function diagnoseAppearance(
  appearance: Record<string, unknown>,
  path: string,
  result: DesignerDiagnostic[],
): void {
  diagnoseUnknownProperties(
    appearance,
    [
      'labelPosition',
      'labelWidth',
      'labelSuffix',
      'labelAlign',
      'defaultPlaceholder',
      'gridGutter',
      'rowGap',
      'defaultPcSpan',
      'defaultMobileSpan',
      'readonlyDisplayMode',
      'size',
      'controlRadius',
      'containerStyle',
      'containerRadius',
    ],
    path,
    'APPEARANCE_UNKNOWN_PROPERTY',
    result,
  )
  if (!['TOP', 'LEFT', 'RIGHT'].includes(String(appearance.labelPosition)))
    result.push(
      diagnostic('ERROR', 'APPEARANCE_LABEL_POSITION', '标签位置不正确', `${path}.labelPosition`),
    )
  if (!['LEFT', 'RIGHT'].includes(String(appearance.labelAlign)))
    result.push(
      diagnostic('ERROR', 'APPEARANCE_LABEL_ALIGN', '标签对齐方式不正确', `${path}.labelAlign`),
    )
  if (!['CONTROL', 'TEXT'].includes(String(appearance.readonlyDisplayMode)))
    result.push(
      diagnostic(
        'ERROR',
        'APPEARANCE_READONLY_MODE',
        '只读展示方式不正确',
        `${path}.readonlyDisplayMode`,
      ),
    )
  if (!['SMALL', 'DEFAULT', 'LARGE'].includes(String(appearance.size)))
    result.push(diagnostic('ERROR', 'APPEARANCE_SIZE', '控件尺寸不正确', `${path}.size`))
  if (!isDesignerRadiusValue(appearance.controlRadius))
    result.push(
      diagnostic('ERROR', 'APPEARANCE_CONTROL_RADIUS', '控件圆角不正确', `${path}.controlRadius`),
    )
  if (!['NONE', 'BORDERED', 'SHADOW'].includes(String(appearance.containerStyle)))
    result.push(
      diagnostic(
        'ERROR',
        'APPEARANCE_CONTAINER_STYLE',
        '默认容器样式不正确',
        `${path}.containerStyle`,
      ),
    )
  if (!isDesignerRadiusValue(appearance.containerRadius))
    result.push(
      diagnostic(
        'ERROR',
        'APPEARANCE_CONTAINER_RADIUS',
        '默认容器圆角不正确',
        `${path}.containerRadius`,
      ),
    )
  for (const [key, minimum, maximum] of [
    ['labelWidth', 0, 320],
    ['gridGutter', 0, 64],
    ['rowGap', 0, 64],
    ['defaultPcSpan', 1, 24],
    ['defaultMobileSpan', 1, 24],
  ] as const) {
    const value = appearance[key]
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < minimum ||
      value > maximum
    ) {
      result.push(
        diagnostic('ERROR', 'APPEARANCE_NUMBER', `${key} 数值范围不正确`, `${path}.${key}`),
      )
    }
  }
  if (
    typeof appearance.labelSuffix !== 'string' ||
    typeof appearance.defaultPlaceholder !== 'string'
  )
    result.push(diagnostic('ERROR', 'APPEARANCE_TEXT', '表单外观文本配置类型不正确', path))
}

function diagnoseGrid(layout: unknown, path: string, result: DesignerDiagnostic[]): void {
  if (!isRecord(layout)) {
    result.push(diagnostic('ERROR', 'GRID_TYPE', '响应式栅格配置必须是对象', path))
    return
  }
  diagnoseUnknownProperties(layout, ['pc', 'mobile'], path, 'GRID_UNKNOWN_PROPERTY', result)
  for (const device of ['pc', 'mobile'] as const) {
    const rawGrid = layout[device]
    if (!isRecord(rawGrid)) {
      result.push(
        diagnostic(
          'ERROR',
          'GRID_DEVICE_TYPE',
          `${device} 栅格配置必须是对象`,
          `${path}.${device}`,
        ),
      )
      continue
    }
    diagnoseUnknownProperties(
      rawGrid,
      ['span', 'offset', 'showLabel', 'labelPosition'],
      `${path}.${device}`,
      'GRID_DEVICE_UNKNOWN_PROPERTY',
      result,
    )
    const grid = rawGrid as unknown as DesignerDeviceGrid
    const validSpan = Number.isInteger(grid.span) && grid.span >= 1 && grid.span <= 24
    const validOffset = Number.isInteger(grid.offset) && grid.offset >= 0 && grid.offset <= 23
    if (!validSpan) {
      result.push(
        diagnostic(
          'ERROR',
          'GRID_SPAN',
          `${device} 跨度必须为 1～24 的整数`,
          `${path}.${device}.span`,
        ),
      )
    }
    if (!validOffset) {
      result.push(
        diagnostic(
          'ERROR',
          'GRID_OFFSET',
          `${device} 偏移必须为 0～23 的整数`,
          `${path}.${device}.offset`,
        ),
      )
    }
    if (validSpan && validOffset && grid.span + grid.offset > 24) {
      result.push(
        diagnostic(
          'ERROR',
          'GRID_RANGE',
          `${device} 偏移与跨度之和不能超过 24`,
          `${path}.${device}`,
        ),
      )
    }
    if (typeof grid.showLabel !== 'boolean') {
      result.push(
        diagnostic(
          'ERROR',
          'GRID_SHOW_LABEL',
          `${device} 标签显示状态必须是布尔值`,
          `${path}.${device}.showLabel`,
        ),
      )
    }
    if (!['INHERIT', 'TOP', 'LEFT', 'RIGHT'].includes(String(grid.labelPosition))) {
      result.push(
        diagnostic(
          'ERROR',
          'GRID_LABEL_POSITION',
          `${device} 标签位置不正确`,
          `${path}.${device}.labelPosition`,
        ),
      )
    }
  }
}

function containerLabel(
  node: DesignerContainerNode,
  registration: DesignerComponentRegistration | undefined,
): string {
  const title = node.configuration.title ?? node.configuration.text
  return typeof title === 'string' && title.trim()
    ? title
    : (registration?.name ?? node.componentType)
}

function normalizeOptions(source: unknown): Array<{ label: string; value: unknown }> {
  if (!Array.isArray(source)) return []
  return source.map((item, index) => {
    if (isRecord(item))
      return { label: String(item.label ?? `标签页 ${index + 1}`), value: item.value }
    return { label: String(item), value: item }
  })
}

function diagnostic(
  severity: DesignerDiagnostic['severity'],
  code: string,
  message: string,
  path: string,
): DesignerDiagnostic {
  return { severity, code, message, path }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 规范化设计文档的兼容默认值，并保证不修改调用方持有的原始对象。
 *
 * 旧文档缺少的新外观字段按原视觉补齐，并将四类表面容器的 v1 配置迁移为 v2。
 * 已存在但非法的值保持原样，由诊断层失败关闭；原始 localStorage 只会在用户保存时被替换。
 */
function normalizeDesignerDocument(source: unknown): DesignerDocument {
  const normalized = deepClone(source) as unknown
  if (!isRecord(normalized)) return normalized as DesignerDocument
  const legacy = normalized.documentVersion === '1.0'
  normalizeDesignerAdvancedDocument(normalized)
  normalizeDesignerAppearance(normalized.appearance)
  if (isRecord(normalized.uiSchema) && Array.isArray(normalized.uiSchema.root)) {
    normalizeSurfaceContainerConfigurations(normalized.uiSchema.root)
    if (Array.isArray(normalized.uiSchema.overlays)) {
      for (const overlay of normalized.uiSchema.overlays) {
        if (isRecord(overlay) && Array.isArray(overlay.root))
          normalizeSurfaceContainerConfigurations(overlay.root)
      }
    }
    if (isRecord(normalized.dataSchema) && Array.isArray(normalized.dataSchema.fields)) {
      normalizeDesignerDataModel(normalized as unknown as DesignerDocument)
      if (legacy) normalized.documentVersion = DESIGNER_DOCUMENT_VERSION
    }
  }
  return normalized as unknown as DesignerDocument
}

function normalizeDesignerAppearance(source: unknown): void {
  if (!isRecord(source)) return
  if (!('rowGap' in source)) source.rowGap = DEFAULT_APPEARANCE.rowGap
  if (!('controlRadius' in source)) source.controlRadius = 'THEME'
  else assignNormalizedRadius(source, 'controlRadius')
  if (!('containerStyle' in source)) source.containerStyle = 'NONE'
  // 旧文档没有容器圆角概念，继续跟随系统才能保持首次加载的原视觉。
  if (!('containerRadius' in source)) source.containerRadius = 'THEME'
  else assignNormalizedRadius(source, 'containerRadius')
}

function assignNormalizedRadius(source: Record<string, unknown>, key: string): void {
  const next = normalizeDesignerRadiusValue(source[key])
  if (next !== undefined) source[key] = next
}

function normalizeSurfaceContainerConfigurations(nodes: unknown[]): void {
  for (const source of nodes) {
    if (!isRecord(source) || source.nodeType !== 'CONTAINER') continue
    if (
      source.configurationVersion === 1 &&
      SURFACE_CONTAINER_COMPONENT_TYPES.has(String(source.componentType)) &&
      isRecord(source.configuration)
    ) {
      // v1 分组原有样式继续保留；Tabs 与子表过去没有外层样式，统一补为 NONE。
      if (!('surfaceStyle' in source.configuration)) source.configuration.surfaceStyle = 'NONE'
      if (!('surfaceRadius' in source.configuration)) source.configuration.surfaceRadius = 'THEME'
      source.configurationVersion = 2
    }
    if (isRecord(source.configuration) && 'surfaceRadius' in source.configuration) {
      const current = source.configuration.surfaceRadius
      if (current !== 'INHERIT') {
        const next = normalizeDesignerRadiusValue(current)
        if (next !== undefined) source.configuration.surfaceRadius = next
      }
    }
    if (!Array.isArray(source.slots)) continue
    for (const slot of source.slots) {
      if (isRecord(slot) && Array.isArray(slot.children))
        normalizeSurfaceContainerConfigurations(slot.children)
    }
  }
}

function deepClone<T>(source: T): T {
  return JSON.parse(JSON.stringify(source)) as T
}

/** 验证整个移动子树的父实体及字段所属作用域，普通分组不能绕过关系约束。 */
function nodeScopeDropRejection(
  document: DesignerDocument,
  source: DesignerLayoutNode,
  targetContainerId: string | null,
): string {
  const nestedRelations = (node: DesignerLayoutNode): number =>
    node.nodeType === 'FIELD'
      ? 0
      : (['row-subtable', 'block-subtable'].includes(node.componentType) ? 1 : 0) +
        Math.max(0, ...node.slots.flatMap((slot) => slot.children.map(nestedRelations)))
  if (
    relationDepthAtTarget(document.uiSchema.root, targetContainerId) + nestedRelations(source) >
    16
  )
    return '关系嵌套不能超过 16 层'
  const entityCode = resolveDesignerTargetEntityCode(document, targetContainerId)
  const entity = document.dataSchema.entities.find((item) => item.code === entityCode)
  if (!entity) return '目标布局缺少有效实体上下文'
  const visit = (node: DesignerLayoutNode, currentId: string, targetCode?: string): string => {
    if (node.nodeType === 'FIELD') {
      const field = document.dataSchema.fields.find((item) => item.id === node.fieldId)
      return field &&
        document.dataSchema.entities.find((item) => item.id === currentId)?.code !==
          field.entityCode &&
        field.entityCode !== targetCode
        ? '移动后字段所属实体与布局作用域不一致'
        : ''
    }
    let childId = currentId
    let childTarget = targetCode
    if (['row-subtable', 'block-subtable'].includes(node.componentType)) {
      const relation = document.dataSchema.relations.find(
        (item) => item.code === node.configuration.relationCode,
      )
      if (!relation || relation.parentEntityId !== currentId)
        return '关系父实体与目标布局作用域不一致'
      childId = relation.childEntity.id
      childTarget = relation.kind === 'MANY_TO_MANY' ? relation.targetEntity.code : undefined
    }
    for (const slot of node.slots)
      for (const child of slot.children) {
        const reason = visit(child, childId, childTarget)
        if (reason) return reason
      }
    return ''
  }
  return visit(source, entity.id, resolveDesignerTargetEntityCodes(document, targetContainerId)[1])
}

/** 重写复制子树内的字段引用；子树外的主表或祖先引用继续指向原字段。 */
function remapCopiedFieldReferences(
  value: unknown,
  fieldCopies: ReadonlyMap<string, string>,
): void {
  if (Array.isArray(value)) {
    value.forEach((item) => remapCopiedFieldReferences(item, fieldCopies))
    return
  }
  if (!isRecord(value)) return
  if (typeof value.fieldId === 'string' && fieldCopies.has(value.fieldId))
    value.fieldId = fieldCopies.get(value.fieldId)!
  Object.values(value).forEach((item) => remapCopiedFieldReferences(item, fieldCopies))
}

/** 计算落点包含自身在内的关系层数，普通布局容器不占用关系深度。 */
function relationDepthAtTarget(
  nodes: DesignerLayoutNode[],
  targetId: string | null,
  depth = 0,
): number {
  if (!targetId) return 0
  for (const node of nodes) {
    if (node.nodeType !== 'CONTAINER') continue
    const next = depth + (['row-subtable', 'block-subtable'].includes(node.componentType) ? 1 : 0)
    if (node.id === targetId) return next
    for (const slot of node.slots) {
      const found = relationDepthAtTarget(slot.children, targetId, next)
      if (found >= 0) return found
    }
  }
  return -1
}
