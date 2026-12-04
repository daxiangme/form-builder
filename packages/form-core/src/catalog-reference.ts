import type {
  DesignerDiagnostic,
  DesignerResourceReferenceType,
  FormDesignerCatalogs,
  FormDesignerReferenceItem,
} from './types'

const IDENTIFIER = /^[A-Za-z][A-Za-z0-9_]{0,63}$/

/**
 * 按资源类型读取宿主目录中的可选项。
 *
 * `FORM` / `PROCESS` / `IFRAME` 从 `resources` 过滤 `kind`；未声明 `kind` 时该类型会看到全部资源项。
 *
 * @param catalogs 宿主目录快照
 * @param resourceType 属性编辑器声明的资源类型
 * @returns 目录项副本；缺目录时为空数组
 */
export function resolveDesignerCatalogReferences(
  catalogs: FormDesignerCatalogs | undefined,
  resourceType: DesignerResourceReferenceType,
): FormDesignerReferenceItem[] {
  if (!catalogs) return []
  if (resourceType === 'OPTION_SOURCE') return [...(catalogs.optionSources ?? [])]
  if (resourceType === 'DICTIONARY') return [...(catalogs.dictionaries ?? [])]
  if (resourceType === 'PRINT_TEMPLATE') return [...(catalogs.printTemplates ?? [])]
  if (resourceType === 'HOST_ACTION') return [...(catalogs.hostActions ?? [])]
  if (resourceType === 'ASSET_POLICY') {
    return (catalogs.resources ?? []).filter((item) => !item.kind || item.kind === 'ASSET_POLICY')
  }
  if (resourceType === 'FORM') return filterResources(catalogs.resources, 'FORM')
  if (resourceType === 'PROCESS') return filterResources(catalogs.resources, 'PROCESS')
  if (resourceType === 'IFRAME') return filterResources(catalogs.resources, 'IFRAME')
  return [...(catalogs.resources ?? [])]
}

/**
 * 判断目录项当前是否允许新选。
 *
 * @param item 目录项
 * @returns `enabled` 缺省视为可用
 */
export function isDesignerCatalogReferenceEnabled(item: FormDesignerReferenceItem): boolean {
  return item.enabled !== false
}

/**
 * 按编码查找目录项。
 *
 * @param catalogs 宿主目录
 * @param resourceType 资源类型
 * @param code 稳定编码
 * @returns 匹配项；未找到为空
 */
export function findDesignerCatalogReference(
  catalogs: FormDesignerCatalogs | undefined,
  resourceType: DesignerResourceReferenceType,
  code: string,
): FormDesignerReferenceItem | undefined {
  return resolveDesignerCatalogReferences(catalogs, resourceType).find((item) => item.code === code)
}

/**
 * 诊断已引用目录项是否失效或被停用。
 *
 * 空编码不在这里报错，由字段配置规则处理。目录缺失时不把已保存引用判为失效。
 *
 * @param catalogs 宿主目录
 * @param resourceType 资源类型
 * @param code 已保存编码
 * @param path 诊断路径
 * @returns 可定位诊断
 */
export function diagnoseDesignerCatalogReference(
  catalogs: FormDesignerCatalogs | undefined,
  resourceType: DesignerResourceReferenceType,
  code: unknown,
  path: string,
): DesignerDiagnostic[] {
  if (typeof code !== 'string' || !code) return []
  if (!IDENTIFIER.test(code)) {
    return [
      {
        severity: 'ERROR',
        code: 'CATALOG_REFERENCE_CODE',
        message: '资源编码必须以字母开头，且只能包含字母、数字和下划线',
        path,
      },
    ]
  }
  if (!catalogs) return []
  const items = resolveDesignerCatalogReferences(catalogs, resourceType)
  if (items.length === 0) return []
  const match = items.find((item) => item.code === code)
  if (!match) {
    return [
      {
        severity: 'ERROR',
        code: 'CATALOG_REFERENCE_MISSING',
        message: `目录中不存在编码 ${code} 的资源，来源已失效`,
        path,
      },
    ]
  }
  if (!isDesignerCatalogReferenceEnabled(match)) {
    return [
      {
        severity: 'ERROR',
        code: 'CATALOG_REFERENCE_DISABLED',
        message: `资源「${match.name}」已停用，不能继续作为有效引用`,
        path,
      },
    ]
  }
  return []
}

function filterResources(
  items: FormDesignerReferenceItem[] | undefined,
  kind: string,
): FormDesignerReferenceItem[] {
  const list = items ?? []
  const typed = list.filter((item) => item.kind === kind)
  return typed.length > 0 ? typed : list.filter((item) => !item.kind)
}
