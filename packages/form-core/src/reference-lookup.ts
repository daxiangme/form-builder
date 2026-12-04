import type { DesignerDiagnostic, DesignerDocument, FormDesignerCatalogs } from './types'
import { parseDesignerReferenceLookupBinding } from './structured-picker'

/**
 * 诊断表单引用是否形成自引用或跨表环。
 *
 * 当前表身份取 `resourceCode`。跨表环依赖 `catalogs.resources[].referencedCodes`；
 * 宿主未提供出站引用时，至少能定位「引用自身」。
 *
 * @param document 当前设计文档
 * @param catalogs 宿主资源目录
 * @param resourceCode 当前表单稳定编码
 * @returns 可定位到字段路径的错误诊断
 */
export function diagnoseDesignerFormReferenceCycles(
  document: DesignerDocument,
  catalogs: FormDesignerCatalogs | undefined,
  resourceCode?: string,
): DesignerDiagnostic[] {
  const outgoing = collectFormReferenceCodes(document)
  if (outgoing.length === 0) return []
  const current = resourceCode?.trim() ?? ''
  const graph = new Map<string, Set<string>>()
  if (current) graph.set(current, new Set(outgoing.map((item) => item.code)))
  for (const item of catalogs?.resources ?? []) {
    if (item.kind && item.kind !== 'FORM') continue
    graph.set(item.code, new Set(item.referencedCodes ?? []))
  }
  const result: DesignerDiagnostic[] = []
  for (const edge of outgoing) {
    if (current && edge.code === current) {
      result.push({
        severity: 'ERROR',
        code: 'FORM_REFERENCE_SELF',
        message: '表单引用不能指向当前表单',
        path: edge.path,
      })
      continue
    }
    if (current && hasCycle(graph, current, edge.code)) {
      result.push({
        severity: 'ERROR',
        code: 'FORM_REFERENCE_CYCLE',
        message: `表单引用与「${edge.code}」形成循环引用，已失败关闭`,
        path: edge.path,
      })
    }
  }
  return result
}

function collectFormReferenceCodes(
  document: DesignerDocument,
): Array<{ code: string; path: string }> {
  const result: Array<{ code: string; path: string }> = []
  document.dataSchema.fields.forEach((field, index) => {
    if (field.componentType !== 'form-reference') return
    const binding = parseDesignerReferenceLookupBinding(field.configuration.lookup)
    if (!binding.source.code) return
    result.push({
      code: binding.source.code,
      path: `$.dataSchema.fields[${index}].configuration.lookup.source.code`,
    })
  })
  return result
}

function hasCycle(graph: Map<string, Set<string>>, start: string, firstHop: string): boolean {
  const seen = new Set<string>()
  const stack = [firstHop]
  while (stack.length > 0) {
    const current = stack.pop()!
    if (current === start) return true
    if (seen.has(current)) continue
    seen.add(current)
    for (const next of graph.get(current) ?? []) stack.push(next)
  }
  return false
}
