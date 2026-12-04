import type {
  DesignerField,
  DesignerLayoutNode,
  DesignerResolvedFieldState,
  DesignerResolvedNodeState,
  DesignerRuntimeMode,
} from './types'

/**
 * 判断布局节点在运行态是否占据 24 栅格空间。
 *
 * 隐藏字段、`DETAIL` / `READ_ONLY` 模式下的按钮和验证码、以及条件隐藏容器不占据栅格。
 *
 * @param node 待判断的布局节点。
 * @param options 当前运行模式、字段清单与解析态。
 * @returns 占据栅格空间返回 `true`。
 */
export function designerLayoutNodeOccupiesRuntimeGrid(
  node: DesignerLayoutNode,
  options: {
    mode: DesignerRuntimeMode
    fields: DesignerField[]
    fieldStates: Record<string, DesignerResolvedFieldState>
    nodeStates?: Record<string, DesignerResolvedNodeState>
  },
): boolean {
  if (node.nodeType === 'FIELD') {
    const field = options.fields.find((item) => item.id === node.fieldId)
    if (!field) return false
    const state = options.fieldStates[field.id] ?? {
      visible: field.componentType !== 'hidden' && !field.display.hidden,
      required: field.required,
      disabled: field.display.readonly,
    }
    return state.visible
  }
  if (
    (options.mode === 'DETAIL' || options.mode === 'READ_ONLY') &&
    (node.componentType === 'button' || node.componentType === 'captcha')
  ) {
    return false
  }
  return options.nodeStates?.[node.id]?.visible !== false
}
