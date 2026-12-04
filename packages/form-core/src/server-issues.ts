import type { DesignerContainerNode, DesignerDocument, DesignerLayoutNode } from './types'
import type {
  DesignerCollectionScope,
  DesignerRelationValueStore,
  DesignerRuntimeIssue,
} from './runtime-session-types'

/** 宿主或服务端返回的结构化校验错误；按数据路径定位到具体字段或子表行。 */
export interface FormServerValidationIssue {
  /** 数据路径，支持 `title`、`items[0].amount`、`items.0.amount`、`/items/0/amount` 或字段编码/ID。 */
  path?: string
  /** 面向用户展示的错误文本。 */
  message: string
  /** 可选稳定错误码。 */
  code?: string
  /** 已知行客户端身份，存在时优先直接定位。 */
  rowKey?: string
  /** 已知字段 ID 或字段编码，存在时优先直接定位。 */
  fieldId?: string
}

/** 服务端错误定位结果。 */
export interface DesignerServerIssueTarget {
  /** 是否成功定位到具体运行字段。 */
  matched: boolean
  /** 定位到的行客户端身份。 */
  rowKey?: string
  /** 定位到的字段 ID。 */
  fieldId?: string
  /** 若目标属于子表行，给出其所属集合作用域。 */
  scope?: DesignerCollectionScope
}

/** 写入服务端结构化校验错误后的统计结果。 */
export interface DesignerServerIssuesApplyResult {
  /** 已成功绑定到表单字段的错误清单。 */
  matched: DesignerRuntimeIssue[]
  /** 无法对应到任何表单字段的未定位错误，供宿主兜底提示。 */
  unmatched: FormServerValidationIssue[]
}

/** 解析路径后的单个段：属性名或非负数组下标。 */
export type FormServerIssuePathSegment =
  { kind: 'key'; value: string } | { kind: 'index'; value: number }

/**
 * 将服务端错误路径字符串拆解为结构化路径段。
 *
 * 支持：
 * - 点号与方括号：`items[0].amount`、`orders[1].lines[2].price`
 * - 纯点号下标：`items.0.amount`
 * - JSON Pointer：`/items/0/amount`
 * - 前导 `$.` 或 `/` 自动忽略
 *
 * @param path 原始数据路径。
 * @returns 路径段数组；空路径返回空数组。
 */
export function parseFormServerIssuePath(path: string | undefined): FormServerIssuePathSegment[] {
  if (!path) return []
  let trimmed = path.trim()
  if (!trimmed) return []
  if (trimmed.startsWith('$.')) trimmed = trimmed.slice(2)
  else if (trimmed.startsWith('$')) trimmed = trimmed.slice(1)
  if (trimmed.startsWith('/')) {
    return trimmed
      .slice(1)
      .split('/')
      .filter(Boolean)
      .map((raw) => decodePointerSegment(raw))
  }
  const segments: FormServerIssuePathSegment[] = []
  const tokenPattern = /([^.[\]]+)|\[(\d+)\]/g
  let match: RegExpExecArray | null
  while ((match = tokenPattern.exec(trimmed)) !== null) {
    if (match[2] !== undefined) {
      segments.push({ kind: 'index', value: Number(match[2]) })
    } else if (match[1] !== undefined) {
      const token = match[1].trim()
      if (!token) continue
      if (/^\d+$/.test(token)) segments.push({ kind: 'index', value: Number(token) })
      else segments.push({ kind: 'key', value: token })
    }
  }
  return segments
}

/**
 * 根据设计文档与当前运行值图，将服务端校验错误定位到具体行与字段。
 *
 * @param document 规范化设计文档。
 * @param store 当前关系运行值快照。
 * @param issue 服务端校验错误。
 * @returns 定位结果；未能精确匹配行与字段时 `matched` 为 `false`。
 */
export function resolveDesignerServerIssueTarget(
  document: DesignerDocument,
  store: DesignerRelationValueStore,
  issue: FormServerValidationIssue,
): DesignerServerIssueTarget {
  const fieldsById = new Map(document.dataSchema.fields.map((field) => [field.id, field]))
  const entitiesById = new Map(
    [document.dataSchema.rootEntity, ...document.dataSchema.entities].map((entity) => [
      entity.id,
      entity,
    ]),
  )
  const relationsById = new Map(
    document.dataSchema.relations.map((relation) => [relation.id, relation]),
  )
  const subtableContainers = collectSubtableContainers([
    document.uiSchema.root,
    ...document.uiSchema.overlays.map((overlay) => overlay.root),
  ])
  const containerById = new Map(subtableContainers.map((container) => [container.id, container]))

  if (issue.rowKey && issue.fieldId) {
    const resolvedField = findFieldForRow(
      document,
      store,
      fieldsById,
      entitiesById,
      relationsById,
      issue.rowKey,
      issue.fieldId,
    )
    if (resolvedField) {
      return {
        matched: true,
        rowKey: issue.rowKey,
        fieldId: resolvedField.fieldId,
        scope: resolvedField.scope,
      }
    }
  }

  const segments = parseFormServerIssuePath(issue.path)
  if (!segments.length) {
    if (issue.fieldId) {
      const rootField = findEntityField(
        document,
        document.dataSchema.rootEntity.code,
        issue.fieldId,
      )
      if (rootField) {
        return { matched: true, rowKey: store.root.clientRowKey, fieldId: rootField.id }
      }
    }
    return { matched: false }
  }

  // 允许前缀带有根实体编码或 fields 包装，例如 `fields.title` 或 `rootEntity.title`
  let cursor = 0
  if (
    segments.length >= 2 &&
    segments[0]?.kind === 'key' &&
    (segments[0].value === 'fields' || segments[0].value === document.dataSchema.rootEntity.code)
  ) {
    cursor = 1
  }

  let currentRowKey = store.root.clientRowKey
  let currentEntityId = document.dataSchema.rootEntity.id
  let currentScope: DesignerCollectionScope | undefined

  while (cursor < segments.length) {
    const segment = segments[cursor]!
    const isLast = cursor === segments.length - 1
    if (segment.kind !== 'key') return { matched: false }

    if (isLast) {
      const entityCode = entitiesById.get(currentEntityId)?.code
      if (!entityCode) return { matched: false }
      const matchedField = findEntityField(document, entityCode, segment.value)
      if (!matchedField) return { matched: false }
      return {
        matched: true,
        rowKey: currentRowKey,
        fieldId: matchedField.id,
        scope: currentScope,
      }
    }

    const next = segments[cursor + 1]
    if (!next || next.kind !== 'index') {
      // 可能是单值集合前缀（如 collections.subtableId.0.field）
      if (segment.value === 'collections') {
        cursor += 1
        continue
      }
      return { matched: false }
    }

    const matchedCollection = Object.values(store.collections).find((collection) => {
      if (collection.scope.ancestorRowKeys.at(-1) !== currentRowKey) return false
      const relationId = collection.relationPath.at(-1)
      const relation = relationId ? relationsById.get(relationId) : undefined
      const childEntity = relation ? relation.childEntity : undefined
      const container = containerById.get(collection.scope.containerId)
      return (
        collection.scope.containerId === segment.value ||
        relation?.code === segment.value ||
        relation?.id === segment.value ||
        childEntity?.code === segment.value ||
        container?.configuration.relationCode === segment.value
      )
    })
    if (!matchedCollection) return { matched: false }
    const targetRow = matchedCollection.rows[next.value]
    if (!targetRow) return { matched: false }
    const relationId = matchedCollection.relationPath.at(-1)
    const relation = relationId ? relationsById.get(relationId) : undefined
    if (!relation) return { matched: false }
    currentRowKey = targetRow.clientRowKey
    currentEntityId = relation.childEntity.id
    currentScope = matchedCollection.scope
    cursor += 2
  }

  return { matched: false }
}

function decodePointerSegment(raw: string): FormServerIssuePathSegment {
  const unescaped = raw.replace(/~1/g, '/').replace(/~0/g, '~')
  return /^\d+$/.test(unescaped)
    ? { kind: 'index', value: Number(unescaped) }
    : { kind: 'key', value: unescaped }
}

function findEntityField(document: DesignerDocument, entityCode: string, keyOrId: string) {
  return document.dataSchema.fields.find(
    (field) => field.entityCode === entityCode && (field.id === keyOrId || field.key === keyOrId),
  )
}

function findFieldForRow(
  document: DesignerDocument,
  store: DesignerRelationValueStore,
  fieldsById: Map<string, DesignerDocument['dataSchema']['fields'][number]>,
  entitiesById: Map<string, DesignerDocument['dataSchema']['rootEntity']>,
  relationsById: Map<string, DesignerDocument['dataSchema']['relations'][number]>,
  rowKey: string,
  fieldKeyOrId: string,
): { fieldId: string; scope?: DesignerCollectionScope } | undefined {
  if (rowKey === store.root.clientRowKey) {
    const field =
      fieldsById.get(fieldKeyOrId) ??
      findEntityField(document, document.dataSchema.rootEntity.code, fieldKeyOrId)
    return field && field.entityCode === document.dataSchema.rootEntity.code
      ? { fieldId: field.id }
      : undefined
  }
  for (const collection of Object.values(store.collections)) {
    const row = collection.rows.find((item) => item.clientRowKey === rowKey)
    if (!row) continue
    const relationId = collection.relationPath.at(-1)
    const relation = relationId ? relationsById.get(relationId) : undefined
    if (!relation) return undefined
    const childEntity = relation.childEntity
    const targetEntity = row.target
      ? (entitiesById.get(row.target.entityId) ??
        (relation.kind === 'MANY_TO_MANY' ? relation.targetEntity : undefined))
      : undefined
    const candidateCodes = [childEntity?.code, targetEntity?.code].filter(
      (code): code is string => typeof code === 'string' && code.length > 0,
    )
    const direct = fieldsById.get(fieldKeyOrId)
    if (direct && candidateCodes.includes(direct.entityCode)) {
      return { fieldId: direct.id, scope: collection.scope }
    }
    for (const code of candidateCodes) {
      const byCode = findEntityField(document, code, fieldKeyOrId)
      if (byCode) return { fieldId: byCode.id, scope: collection.scope }
    }
    return undefined
  }
  return undefined
}

function collectSubtableContainers(roots: DesignerLayoutNode[][]): DesignerContainerNode[] {
  const result: DesignerContainerNode[] = []
  const visit = (nodes: DesignerLayoutNode[]): void => {
    for (const node of nodes) {
      if (node.nodeType !== 'CONTAINER') continue
      if (node.componentType === 'row-subtable' || node.componentType === 'block-subtable') {
        result.push(node)
      }
      for (const slot of node.slots) visit(slot.children)
    }
  }
  roots.forEach(visit)
  return result
}
