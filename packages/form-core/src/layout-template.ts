import {
  cloneDesignerDocument,
  createDesignerId,
  diagnoseDesignerDocument,
} from './designer-document'
import type {
  DesignerDiagnostic,
  DesignerDocument,
  DesignerField,
  DesignerLayoutNode,
  FormDesignerCatalogs,
  FormDesignerLayoutTemplateItem,
} from './types'

/** 套用布局模板的目标视图。 */
export type ApplyLayoutTemplateTarget = 'ROOT' | { moduleCode: string }

/** 套用布局模板的公开请求。 */
export interface ApplyLayoutTemplateRequest {
  /** 从 `catalogs.layoutTemplates` 查找片段。 */
  templateCode?: string
  /** 直接传入的可序列化布局片段。 */
  fragment?: DesignerLayoutNode[]
  /** 主体或指定弹层模块。 */
  target: ApplyLayoutTemplateTarget
}

/** 套用结果；存在错误诊断时 `document` 为入参的克隆且布局未改。 */
export interface ApplyLayoutTemplateResult {
  document: DesignerDocument
  diagnostics: DesignerDiagnostic[]
}

/**
 * 把宿主布局模板套用到当前设计文档的指定视图。
 *
 * 只替换目标 `root`，保留数据模型、其他模块和全局配置。字段按编码去重，未放置字段留在模型中。
 * 非法片段失败关闭，不会半套用。
 *
 * @param document 当前设计文档
 * @param request 模板编码或片段
 * @param catalogs 含布局模板片段的目录
 * @returns 新文档与诊断
 */
export function applyLayoutTemplate(
  document: DesignerDocument,
  request: ApplyLayoutTemplateRequest,
  catalogs?: FormDesignerCatalogs,
): ApplyLayoutTemplateResult {
  const source = cloneDesignerDocument(document)
  const resolved = resolveFragment(request, catalogs)
  if (resolved.diagnostics.length) {
    return { document: source, diagnostics: resolved.diagnostics }
  }
  const fragmentDiagnostics = diagnoseLayoutFragment(resolved.fragment)
  if (fragmentDiagnostics.length) {
    return { document: source, diagnostics: fragmentDiagnostics }
  }
  const remapped = remapFragmentFields(
    resolved.fragment,
    source.dataSchema.fields,
    resolved.fieldKeys,
    resolvePreferredEntityCode(source, request.target),
  )
  const next = cloneDesignerDocument(source)
  const targetRoot = resolveTargetRoot(next, request.target)
  if (!targetRoot.ok) {
    return { document: source, diagnostics: [targetRoot.diagnostic] }
  }
  targetRoot.assign(remapped)
  const before = new Set(
    diagnoseDesignerDocument(source, {}, catalogs)
      .filter((item) => item.severity === 'ERROR')
      .map((item) => `${item.code}:${item.path}:${item.message}`),
  )
  const diagnostics = diagnoseDesignerDocument(next, {}, catalogs).filter(
    (item) =>
      item.severity === 'ERROR' &&
      !before.has(`${item.code}:${item.path}:${item.message}`) &&
      !isPreservedEventFlowDiagnostic(item),
  )
  if (diagnostics.length) return { document: source, diagnostics }
  return { document: next, diagnostics: [] }
}

function resolveFragment(
  request: ApplyLayoutTemplateRequest,
  catalogs?: FormDesignerCatalogs,
): {
  fragment: DesignerLayoutNode[]
  fieldKeys?: Record<string, string>
  diagnostics: DesignerDiagnostic[]
} {
  if (request.fragment) {
    return { fragment: cloneJson(request.fragment), fieldKeys: undefined, diagnostics: [] }
  }
  const code = request.templateCode?.trim() ?? ''
  if (!code) {
    return {
      fragment: [],
      diagnostics: [
        diagnostic('APPLY_TEMPLATE_SOURCE', '请提供模板编码或可序列化布局片段', '$.request'),
      ],
    }
  }
  const item = (catalogs?.layoutTemplates ?? []).find((template) => template.code === code)
  if (!item) {
    return {
      fragment: [],
      diagnostics: [
        diagnostic(
          'APPLY_TEMPLATE_MISSING',
          `目录中不存在布局模板 ${code}`,
          '$.request.templateCode',
        ),
      ],
    }
  }
  if (item.enabled === false) {
    return {
      fragment: [],
      diagnostics: [
        diagnostic(
          'APPLY_TEMPLATE_DISABLED',
          `布局模板「${item.name}」已停用`,
          '$.request.templateCode',
        ),
      ],
    }
  }
  return {
    fragment: cloneJson(item.fragment),
    fieldKeys: item.fieldKeys,
    diagnostics: [],
  }
}

function diagnoseLayoutFragment(fragment: DesignerLayoutNode[]): DesignerDiagnostic[] {
  try {
    const serialized = JSON.stringify(fragment)
    if (serialized === undefined) {
      return [diagnostic('APPLY_TEMPLATE_JSON', '布局片段必须是可序列化 JSON', '$.fragment')]
    }
    const roundtrip = JSON.stringify(JSON.parse(serialized))
    if (roundtrip !== serialized) {
      return [diagnostic('APPLY_TEMPLATE_JSON', '布局片段往返后发生变化，已失败关闭', '$.fragment')]
    }
  } catch {
    return [diagnostic('APPLY_TEMPLATE_JSON', '布局片段必须是可序列化 JSON', '$.fragment')]
  }
  const result: DesignerDiagnostic[] = []
  const visit = (nodes: DesignerLayoutNode[], path: string): void => {
    nodes.forEach((node, index) => {
      const nodePath = `${path}[${index}]`
      inspectForbiddenPayload(node, nodePath, result)
      if (node.nodeType === 'CONTAINER') {
        node.slots.forEach((slot, slotIndex) =>
          visit(slot.children, `${nodePath}.slots[${slotIndex}].children`),
        )
      }
    })
  }
  visit(fragment, '$.fragment')
  return result
}

function inspectForbiddenPayload(value: unknown, path: string, result: DesignerDiagnostic[]): void {
  if (typeof value === 'function') {
    result.push(diagnostic('APPLY_TEMPLATE_SCRIPT', '布局模板不能包含函数', path))
    return
  }
  if (typeof value === 'string') {
    if (/^(https?:|javascript:|data:)/i.test(value.trim())) {
      result.push(diagnostic('APPLY_TEMPLATE_URL', '布局模板不能包含任意 URL', path))
    }
    if (/\b(select|insert|update|delete|drop)\b.+\bfrom\b/i.test(value)) {
      result.push(diagnostic('APPLY_TEMPLATE_SQL', '布局模板不能包含 SQL', path))
    }
    if (/<style|stylesheet|expression\s*\(/i.test(value)) {
      result.push(diagnostic('APPLY_TEMPLATE_CSS', '布局模板不能包含任意 CSS', path))
    }
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => inspectForbiddenPayload(item, `${path}[${index}]`, result))
    return
  }
  if (typeof value !== 'object' || value === null) return
  for (const [key, item] of Object.entries(value)) {
    if (['style', 'css', 'stylesheet', 'innerHTML', 'script'].includes(key)) {
      result.push(
        diagnostic('APPLY_TEMPLATE_CSS', '布局模板不能包含样式或脚本字段', `${path}.${key}`),
      )
      continue
    }
    inspectForbiddenPayload(item, `${path}.${key}`, result)
  }
}

function remapFragmentFields(
  fragment: DesignerLayoutNode[],
  fields: DesignerField[],
  fieldKeys?: Record<string, string>,
  preferredEntityCode?: string,
): DesignerLayoutNode[] {
  const visit = (nodes: DesignerLayoutNode[]): DesignerLayoutNode[] => {
    const next: DesignerLayoutNode[] = []
    for (const node of nodes) {
      if (node.nodeType === 'FIELD') {
        const target = resolveTemplateField(
          fields,
          node.fieldId,
          fieldKeys?.[node.fieldId],
          preferredEntityCode,
        )
        if (!target) continue
        next.push({
          ...node,
          id: createDesignerId('node'),
          fieldId: target.id,
        })
        continue
      }
      next.push({
        ...node,
        id: createDesignerId('node'),
        slots: node.slots.map((slot) => ({
          ...slot,
          id: createDesignerId('slot'),
          children: visit(slot.children),
        })),
      })
    }
    return next
  }
  return visit(fragment)
}

function resolveTemplateField(
  fields: DesignerField[],
  fieldId: string,
  mappedKey: string | undefined,
  preferredEntityCode?: string,
): DesignerField | undefined {
  const byId = fields.find((field) => field.id === fieldId)
  if (byId) return byId
  return (
    pickFieldByKey(fields, mappedKey, preferredEntityCode) ??
    pickFieldByKey(fields, fieldId, preferredEntityCode)
  )
}

function pickFieldByKey(
  fields: DesignerField[],
  key: string | undefined,
  preferredEntityCode?: string,
): DesignerField | undefined {
  if (!key) return undefined
  const matches = fields.filter((field) => field.key === key)
  if (matches.length === 0) return undefined
  if (preferredEntityCode) {
    const scoped = matches.find((field) => field.entityCode === preferredEntityCode)
    if (scoped) return scoped
  }
  return matches[0]
}

function resolvePreferredEntityCode(
  document: DesignerDocument,
  target: ApplyLayoutTemplateTarget,
): string {
  if (target === 'ROOT') return document.dataSchema.rootEntity.code
  const module = document.uiSchema.overlays.find((item) => item.code === target.moduleCode)
  if (!module?.contextEntityId) return document.dataSchema.rootEntity.code
  return (
    document.dataSchema.entities.find((item) => item.id === module.contextEntityId)?.code ??
    document.dataSchema.rootEntity.code
  )
}

function isPreservedEventFlowDiagnostic(item: DesignerDiagnostic): boolean {
  return item.path.startsWith('$.eventFlows')
}

function resolveTargetRoot(
  document: DesignerDocument,
  target: ApplyLayoutTemplateTarget,
):
  | { ok: true; assign: (nodes: DesignerLayoutNode[]) => void }
  | { ok: false; diagnostic: DesignerDiagnostic } {
  if (target === 'ROOT') {
    return {
      ok: true,
      assign(nodes) {
        document.uiSchema.root = nodes
      },
    }
  }
  const module = document.uiSchema.overlays.find((item) => item.code === target.moduleCode)
  if (!module) {
    return {
      ok: false,
      diagnostic: diagnostic(
        'APPLY_TEMPLATE_MODULE',
        `找不到模块 ${target.moduleCode}，未套用布局`,
        '$.request.target.moduleCode',
      ),
    }
  }
  return {
    ok: true,
    assign(nodes) {
      module.root = nodes
    },
  }
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function diagnostic(code: string, message: string, path: string): DesignerDiagnostic {
  return { severity: 'ERROR', code, message, path }
}

export function listDesignerLayoutTemplates(
  catalogs?: FormDesignerCatalogs,
): FormDesignerLayoutTemplateItem[] {
  return [...(catalogs?.layoutTemplates ?? [])]
}
