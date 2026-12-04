import type {
  FormRelationDataAdapter,
  FormRelationSelectionAdapter,
  FormSubmissionStatusAdapter,
} from './runtime-session-types'
import type { FormPreferenceStorageAdapter } from './workbench-preferences'

/** 设计器文档当前稳定版本。 */
export const DESIGNER_DOCUMENT_VERSION = '2.0' as const

/** 设计器字段的语义数据类型，不包含任何数据库方言。 */
export type DesignerSemanticType =
  | 'STRING'
  | 'LONG_TEXT'
  | 'NUMBER'
  | 'BOOLEAN'
  | 'DATE'
  | 'DATE_TIME'
  | 'FILE'
  | 'REFERENCE'
  | 'OBJECT'
  | 'ARRAY'

/** 本地字段与未来权威字段来源之间的绑定状态。 */
export type DesignerBindingStatus = 'UNBOUND' | 'BOUND' | 'STALE' | 'INCOMPATIBLE' | 'MISSING'

/**
 * 设计器组件的目录可用性。
 *
 * - `AVAILABLE`：设计态可选，不展示原因。
 * - `CONDITIONAL`：设计态可选；必须展示 `unavailableReason`；不阻止保存。运行期是否可用由 Adapter、权限或设备决定。
 * - `UNAVAILABLE`：设计态不可选；画布已有节点保留并告警。
 *
 * 宿主只应通过 `FormDesignerCatalogs.components` 声明这三态，不要把条件可用猜成 `capabilities` 布尔值。
 */
export type DesignerComponentAvailability = 'AVAILABLE' | 'CONDITIONAL' | 'UNAVAILABLE'

/** 组件面板的稳定分类。 */
export type DesignerComponentGroup =
  'LAYOUT' | 'BASIC' | 'ADVANCED' | 'DYNAMIC' | 'SUBTABLE' | 'AUXILIARY'

/** 设计器与静态运行预览共用的模式。 */
export type DesignerRuntimeMode = 'DESIGN' | 'CREATE' | 'EDIT' | 'READ_ONLY' | 'DETAIL'

/** 设计文档字段的稳定身份。 */
export type DesignerFieldId = string

/** 服务端下发的字段访问级别；必填由设计文档控制，不再编码为访问级别。 */
export type FormFieldAccessLevel = 'HIDDEN' | 'READ_ONLY' | 'EDITABLE'

/**
 * 传入字段权限映射后，未列出字段的缺省访问级别。
 *
 * 默认 `HIDDEN`：漏传字段不会意外放宽权限。宿主只传关心的字段时须显式设为 `EDITABLE`。
 */
export type FormFieldAccessFallback = 'HIDDEN' | 'EDITABLE'

/** 单个字段的运行策略；权限只有可编辑、只读、隐藏三个值。 */
export interface FormFieldRuntimePolicy {
  /** 三态访问级别。 */
  accessLevel: FormFieldAccessLevel
  /**
   * 宿主强制必填。
   *
   * 只能加严：仅 `true` 生效，`false` 与缺省均忽略。隐藏或只读时仍会自动取消必填。
   */
  required?: boolean
}

/** 以字段 ID 为键的完整运行策略投影。 */
export type FormFieldRuntimePolicyMap = Record<DesignerFieldId, FormFieldRuntimePolicy>

/** 设计器当前设备。移动端只复用同一份 Schema。 */
export type DesignerDevice = 'desktop' | 'mobile'

/**
 * 静态预览中的子表行。
 *
 * `rowId` 只标识当前预览副本中的一行；`values` 使用字段 ID 作为键，避免字段编码调整后串行数据。
 */
export interface DesignerSubtableRow {
  rowId: string
  values: Record<string, unknown>
}

/**
 * 子表各展示形态共用的只读列投影。
 *
 * 列标识来自布局节点，字段身份来自 Data Schema；该投影不进入设计文档，也不持有可变节点引用。
 */
/** 子表列投影定义。 */
export interface DesignerSubtableColumn {
  /** 对应布局节点标识。 */
  columnId: string
  /** 对应字段标识。 */
  fieldId: string
  /** 对应字段编码。 */
  fieldKey: string
  /** 列标题。 */
  label: string
  /** 字段组件类型。 */
  componentType: string
  /** 字段语义类型。 */
  semanticType: DesignerSemanticType
  /** 可选自定义列宽（px）；缺省时按组件类型自动计算最小宽度。 */
  width?: number
  /** 按组件类型推导的最小列宽（px）。 */
  minWidth?: number
}

/**
 * 静态运行预览的值仓库。
 *
 * 普通字段与集合值分开保存；集合以子表容器节点 ID 为键，整个仓库只属于预览副本，不允许写回设计文档。
 */
export interface DesignerRuntimeValueStore {
  fields: Record<string, unknown>
  collections: Record<string, DesignerSubtableRow[]>
}

/** 表达式读取字段时的受控数据作用域。 */
export type DesignerExpressionFieldScope = 'ROOT' | 'CURRENT_ROW' | 'ANCESTOR'

/** 表达式可读取的受控上下文值。 */
export type DesignerExpressionContextKey =
  'RUNTIME_MODE' | 'DEVICE' | 'CURRENT_USER_ID' | 'CURRENT_TENANT_ID' | 'NOW'

/** 声明式表达式 AST；Core 不持久化或执行自由脚本。 */
export type DesignerExpression =
  | { kind: 'LITERAL'; value: string | number | boolean | null }
  | {
      kind: 'FIELD'
      fieldId: string
      scope: DesignerExpressionFieldScope
      /** ANCESTOR 作用域的父链层数；1 表示直接父行。 */
      ancestorDepth?: number
      /** 对象值字段的一级属性名，例如定位字段的 `province`。 */
      valueKey?: string
    }
  | { kind: 'VARIABLE'; variableCode: string }
  | { kind: 'CONTEXT'; key: DesignerExpressionContextKey }
  | {
      kind: 'CALL'
      function: DesignerExpressionFunction
      arguments: DesignerExpression[]
    }

/** 表达式解释器允许的纯函数目录。 */
export type DesignerExpressionFunction =
  | 'AND'
  | 'OR'
  | 'NOT'
  | 'EQ'
  | 'NE'
  | 'GT'
  | 'GTE'
  | 'LT'
  | 'LTE'
  | 'EMPTY'
  | 'NOT_EMPTY'
  | 'IN'
  | 'CONTAINS'
  | 'ADD'
  | 'SUBTRACT'
  | 'MULTIPLY'
  | 'DIVIDE'
  | 'CONCAT'
  | 'COALESCE'
  | 'LENGTH'
  | 'IF'

/** 字段运行状态规则。 */
export interface DesignerFieldStateRule {
  id: string
  target: 'VISIBLE' | 'REQUIRED' | 'DISABLED'
  condition: DesignerExpression
  valueWhenTrue: boolean
  valueWhenFalse?: boolean
}

/** 容器条件显隐规则；容器只有显示状态，必填与禁用仍属于字段。 */
export interface DesignerContainerStateRule {
  id: string
  target: 'VISIBLE'
  condition: DesignerExpression
  valueWhenTrue: boolean
  valueWhenFalse?: boolean
}

/** 容器高级行为；当前只承载条件显隐。 */
export interface DesignerContainerBehavior {
  stateRules: DesignerContainerStateRule[]
}

/** 联动规则覆盖已有目标值时采用的受控策略。 */
export type DesignerLinkageOverwritePolicy = 'ALWAYS' | 'EMPTY_ONLY' | 'CONFIRM'

/** 确定性重算并使目标字段保持只读的计算公式。 */
export interface DesignerFormulaValueRule {
  id: string
  mode: 'FORMULA'
  expression: DesignerExpression
  condition?: DesignerExpression
}

/** 仅在依赖字段变化后执行的数据联动。 */
export interface DesignerLinkageValueRule {
  id: string
  mode: 'LINKAGE'
  expression: DesignerExpression
  condition?: DesignerExpression
  overwritePolicy: DesignerLinkageOverwritePolicy
}

/** 字段计算或赋值联动规则。 */
export type DesignerFieldValueRule = DesignerFormulaValueRule | DesignerLinkageValueRule

/** 字段验证规则类型。必填仍由字段 required 或状态规则独立决定。 */
export type DesignerValidationRuleType =
  | 'LENGTH'
  | 'RANGE'
  | 'PRECISION'
  | 'FORMAT'
  | 'REGEX'
  | 'DATE'
  | 'SELECTION'
  | 'FILE'
  | 'COMPARE_FIELD'
  | 'EXPRESSION'
  | 'SUBTABLE'
  | 'REMOTE'

/** 验证规则通用字段；规则参数由具体类型收紧。 */
export interface DesignerValidationRuleBase {
  id: string
  name: string
  enabled: boolean
  trigger: 'CHANGE' | 'BLUR' | 'SUBMIT'
  severity: 'ERROR' | 'WARNING'
  message: string
  condition?: DesignerExpression
}

/** 最小值与最大值区间配置。 */
export interface DesignerValidationRangeConfiguration {
  minimum?: number
  maximum?: number
}

/** 跨字段比较允许的受控操作符。 */
export type DesignerValidationComparisonOperator = 'EQ' | 'NE' | 'GT' | 'GTE' | 'LT' | 'LTE'

/** 各验证规则类型对应的严格参数。 */
export interface DesignerValidationConfigurationMap {
  LENGTH: DesignerValidationRangeConfiguration
  RANGE: DesignerValidationRangeConfiguration
  PRECISION: { scale: number }
  FORMAT: { format: 'EMAIL' | 'PHONE' | 'IDENTIFIER' }
  REGEX: { pattern: string }
  DATE: { minimum?: string; maximum?: string }
  SELECTION: DesignerValidationRangeConfiguration
  FILE: { maximumCount?: number; maximumSizeMb?: number; accept?: string }
  COMPARE_FIELD: { fieldId: string; operator: DesignerValidationComparisonOperator }
  EXPRESSION: { expression: DesignerExpression }
  SUBTABLE: { containerId: string; minimumRows?: number; maximumRows?: number }
  REMOTE: { provider: string; validatorId: string }
}

/** 声明式字段验证规则判别联合，JSON 外形保持 `type + configuration`。 */
export type DesignerValidationRule = {
  [Type in DesignerValidationRuleType]: DesignerValidationRuleBase & {
    type: Type
    configuration: DesignerValidationConfigurationMap[Type]
  }
}[DesignerValidationRuleType]

/** 字段是否进入最终提交数据。 */
export type DesignerFieldSubmitBehavior = 'AUTO' | 'INCLUDE' | 'EXCLUDE'

/** 组件可绑定的运行事件。 */
export type DesignerComponentEvent = 'CHANGE' | 'BLUR' | 'FOCUS' | 'CLICK'

/** 字段行为配置。 */
export interface DesignerFieldBehavior {
  stateRules: DesignerFieldStateRule[]
  valueRules: DesignerFieldValueRule[]
  validationRules: DesignerValidationRule[]
  submitBehavior: DesignerFieldSubmitBehavior
  eventBindings: Partial<Record<DesignerComponentEvent, string>>
}

/** 静态选项的稳定结构。 */
export interface DesignerOption {
  label: string
  value: string | number | boolean
  disabled?: boolean
  children?: DesignerOption[]
}

/** 可选外部字段绑定引用；Core 只保存稳定引用，不解释业务来源。 */
export interface DesignerFieldBinding {
  provider: string
  sourceId: string
  fieldId: string
  fieldPath: string
  sourceDataType: string
  sourceRevision?: number
}

/** 设计文档保存的外部数据模型身份；不包含物理表、物理列或键映射。 */
export interface DesignerDataModelSource {
  provider: string
  sourceId: string
  sourceRevision?: number
}

/** 设计文档中的语义实体身份。 */
export interface DesignerDataEntity {
  id: string
  code: string
  name: string
}

/** 任意合法父实体到子实体的一对多关系。 */
export interface DesignerOneToManyRelation {
  /** 关系操作语义；子行归属于当前父行。 */
  kind: 'ONE_TO_MANY'
  id: string
  code: string
  name: string
  parentEntityId: string
  childEntity: DesignerDataEntity
  loadMode: 'SYNC' | 'ASYNC'
}

/** 多对多关系；childEntity 是关联记录实体，targetEntity 是共享目标实体。 */
export interface DesignerManyToManyRelation extends Omit<DesignerOneToManyRelation, 'kind'> {
  /** 关联与解除操作不代表创建或删除共享目标实体。 */
  kind: 'MANY_TO_MANY'
  /** 被关联的共享目标实体，不含宿主运行引用。 */
  targetEntity: DesignerDataEntity
}

/** 设计文档中的关系定义；运行身份及权限由独立会话持有。 */
export type DesignerRelation = DesignerOneToManyRelation | DesignerManyToManyRelation

/** 字段基础校验。专属校验继续存放在版本化组件配置中。 */
export interface DesignerFieldValidation {
  minimumLength?: number
  maximumLength?: number
  minimum?: number
  maximum?: number
  pattern?: string
  message?: string
}

/** 字段展示配置。 */
export interface DesignerFieldDisplay {
  placeholder: string
  hidden: boolean
  readonly: boolean
}

/** 数据 Schema 中的本地语义字段。 */
export interface DesignerField {
  id: string
  /** 字段所属语义实体编码；根级字段必须属于主实体，子表列必须属于对应子实体。 */
  entityCode: string
  key: string
  label: string
  semanticType: DesignerSemanticType
  componentType: string
  configurationVersion: number
  configuration: Record<string, unknown>
  defaultValue: unknown
  helpText: string
  required: boolean
  validation: DesignerFieldValidation
  /** 条件状态、计算联动、独立验证、提交投影和事件绑定。 */
  behavior: DesignerFieldBehavior
  display: DesignerFieldDisplay
  bindingStatus: DesignerBindingStatus
  primaryKey: boolean
  systemField: boolean
  displayOrder: number
  binding?: DesignerFieldBinding
}

/** 文档内持久化的数据模型目录。 */
export interface DesignerDataSchema {
  source?: DesignerDataModelSource
  rootEntity: DesignerDataEntity
  /** 以实体 ID 唯一化的语义目录，包含根实体、子实体、关联实体及共享目标。 */
  entities: DesignerDataEntity[]
  relations: DesignerRelation[]
  fields: DesignerField[]
}

/** 单端 24 栅格配置。 */
export interface DesignerDeviceGrid {
  /** 占用的列数，范围 1～24。 */
  span: number
  /**
   * 相对上一节点的左留白列数，与跨度之和不超过 24。
   * 当前行剩余列不足以放下偏移加跨度时换行，并从新行第 0 列起排。
   */
  offset: number
  showLabel: boolean
  labelPosition: 'INHERIT' | 'TOP' | 'LEFT' | 'RIGHT'
}

/** PC 与移动端共用字段树时的响应式布局。 */
export interface DesignerResponsiveGrid {
  pc: DesignerDeviceGrid
  mobile: DesignerDeviceGrid
}

/** 引用数据字段的 UI 节点。 */
export interface DesignerFieldNode {
  nodeType: 'FIELD'
  id: string
  fieldId: string
  layout: DesignerResponsiveGrid
}

/** 容器中的稳定命名插槽。 */
export interface DesignerLayoutSlot {
  id: string
  slotCode: string
  label: string
  children: DesignerLayoutNode[]
  /** 标签页等具名插槽的条件显隐；与容器行为同构，解码时补齐默认空规则。 */
  behavior?: DesignerContainerBehavior
}

/** 显式布局或辅助组件节点。 */
export interface DesignerContainerNode {
  nodeType: 'CONTAINER'
  id: string
  componentType: string
  configurationVersion: number
  configuration: Record<string, unknown>
  layout: DesignerResponsiveGrid
  slots: DesignerLayoutSlot[]
  /** 容器条件显隐；解码时补齐默认空规则。 */
  behavior?: DesignerContainerBehavior
  /** 容器或辅助组件仅保存注册表允许的事件绑定。 */
  eventBindings?: Partial<Record<DesignerComponentEvent, string>>
}

/** 设计器 UI Schema 节点。 */
export type DesignerLayoutNode = DesignerFieldNode | DesignerContainerNode

/**
 * 表单字段控件、显式容器和弹窗共用的受控圆角。
 *
 * `THEME` 表示跟随宿主 `--el-border-radius-base`；数字为 0～32 且为 4 的倍数的像素值。
 */
export type DesignerRadiusValue = 'THEME' | number

/** @deprecated 请使用 `DesignerRadiusValue`。旧档位会在解码时映射为像素。 */
export type DesignerRadiusPreset = DesignerRadiusValue

/** 表单显式布局容器允许使用的表面样式。 */
export type DesignerContainerStyle = 'NONE' | 'BORDERED' | 'SHADOW'

/** 容器节点对表单默认表面样式的覆盖值。 */
export type DesignerContainerStyleOverride = 'INHERIT' | DesignerContainerStyle | 'FILLED'

/** 容器节点对表单默认圆角的覆盖值。 */
export type DesignerContainerRadiusOverride = 'INHERIT' | DesignerRadiusValue

/** 批量恢复容器外观继承时可独立处理的配置维度。 */
export type DesignerContainerAppearanceDimension = 'STYLE' | 'RADIUS'

/** 表单整体外观配置。 */
export interface DesignerAppearance {
  /** 标签相对控件的位置。新建文档默认为顶部。 */
  labelPosition: 'TOP' | 'LEFT' | 'RIGHT'
  labelWidth: number
  labelSuffix: string
  /** 标签文字对齐。新建文档默认为左对齐；切换到顶部位置时会强制左对齐。 */
  labelAlign: 'LEFT' | 'RIGHT'
  defaultPlaceholder: string
  gridGutter: number
  /** 字段栅格的纵向行距，单位为 px，合法范围为 0～64。 */
  rowGap: number
  defaultPcSpan: number
  defaultMobileSpan: number
  readonlyDisplayMode: 'CONTROL' | 'TEXT'
  size: 'SMALL' | 'DEFAULT' | 'LARGE'
  /**
   * 普通字段控件统一使用的圆角。
   *
   * `THEME` 跟随宿主 `--el-border-radius-base`；数字为 0～32 且为 4 的倍数的像素值。
   * 运行弹窗外壳在跟随系统时使用 16px，自定义像素与此项保持一致。
   */
  controlRadius: DesignerRadiusValue
  /** 支持表面的显式布局容器在未覆盖时使用的默认样式。 */
  containerStyle: DesignerContainerStyle
  /**
   * 支持表面的显式布局容器在未覆盖时使用的默认圆角。
   *
   * `THEME` 跟随宿主主题；数字为 0～32 且为 4 的倍数的像素值。新建文档默认为 8。
   */
  containerRadius: DesignerRadiusValue
}

/** 表单提交时对普通隐藏字段的统一处理策略。 */
export interface DesignerSubmitPolicy {
  ignoreHiddenFields: boolean
}

/** 运行态动作栏中的受控按钮。 */
export interface DesignerActionBarButton {
  action: 'SUBMIT' | 'RESET' | 'PRINT'
  label: string
  enabled: boolean
  /** 打印按钮绑定的宿主模板编码；仅 `PRINT` 使用，不写 URL 或文件。 */
  templateCode?: string
}

/** 表单运行态动作栏配置。 */
export interface DesignerActionBar {
  visible: boolean
  position: 'TOP' | 'BOTTOM' | 'BOTH'
  /** 动作栏按钮水平对齐；设计画布预览与运行态都会消费。 */
  align: 'LEFT' | 'CENTER' | 'RIGHT'
  buttons: DesignerActionBarButton[]
}

/** 表单持久化变量定义；运行值不写入设计文档。 */
export interface DesignerVariableDefinition {
  id: string
  code: string
  name: string
  valueType: 'STRING' | 'NUMBER' | 'BOOLEAN' | 'DATE' | 'OBJECT'
  initialValue: string | number | boolean | null
}

/** 数据源输入或输出映射。 */
export interface DesignerDataSourceMapping {
  source: string
  target: string
}

/** Core 只保存稳定来源身份和映射，不保存 URL、SQL、请求头或凭据。 */
export interface DesignerDataSourceDefinition {
  id: string
  code: string
  name: string
  provider: string
  sourceId: string
  sourceRevision?: number
  inputMappings: DesignerDataSourceMapping[]
  outputMappings: DesignerDataSourceMapping[]
}

/** 表单生命周期事件。 */
export type DesignerFormEvent =
  'INITIALIZED' | 'BEFORE_SUBMIT' | 'AFTER_SUBMIT' | 'AFTER_COMMIT' | 'RESET'

/** 声明式动作步骤类型。 */
export type DesignerEventActionType =
  | 'SET_FIELD'
  | 'CLEAR_FIELD'
  | 'COPY_FIELD'
  | 'SET_VARIABLE'
  | 'VALIDATE'
  | 'SUBMIT'
  | 'RESET'
  | 'PRINT'
  | 'MESSAGE'
  | 'OPEN_MODULE'
  | 'CONFIRM_MODULE'
  | 'CANCEL_MODULE'
  | 'NAVIGATE_RESOURCE'
  | 'REFRESH_DATA_SOURCE'
  | 'HOST_ACTION'

/** 事件动作的错误处理策略。 */
export type DesignerEventErrorPolicy = 'STOP' | 'CONTINUE'

/** 引导式事件流中的单个动作。 */
export interface DesignerEventActionStep {
  id: string
  stepType: 'ACTION'
  name: string
  actionType: DesignerEventActionType
  configuration: Record<string, unknown>
  guard?: DesignerExpression
  guardFailure: 'SKIP' | 'BLOCK'
  onError: DesignerEventErrorPolicy
}

/** 条件分支。 */
export interface DesignerEventConditionBranch {
  id: string
  name: string
  condition: DesignerExpression
  steps: DesignerEventStep[]
}

/** 引导式事件流中的条件节点。 */
export interface DesignerEventConditionStep {
  id: string
  stepType: 'CONDITION'
  name: string
  branches: DesignerEventConditionBranch[]
  elseSteps: DesignerEventStep[]
}

/** 事件流递归步骤。 */
export type DesignerEventStep = DesignerEventActionStep | DesignerEventConditionStep

/** 可由字段、容器或表单生命周期引用的声明式事件流。 */
export interface DesignerEventFlow {
  id: string
  code: string
  name: string
  trigger:
    | { scope: 'FORM'; event: DesignerFormEvent }
    | { scope: 'COMPONENT'; event: DesignerComponentEvent; nodeId: string }
  enabled: boolean
  steps: DesignerEventStep[]
}

/** 弹层模块类型。 */
export type DesignerOverlayKind = 'DIALOG' | 'DRAWER'

/** 弹层模块的数据草稿来源。 */
export type DesignerOverlayDataContext = 'FORM_DRAFT' | 'SUBTABLE_ROW_DRAFT'

/** 弹窗在运行态允许使用的最大高度档位。 */
export type DesignerOverlayMaxHeightPreset = 'COMPACT' | 'STANDARD' | 'SPACIOUS' | 'VIEWPORT'

/** 主体之外可被事件打开的弹窗或抽屉视图。 */
export interface DesignerOverlayModule {
  id: string
  code: string
  name: string
  kind: DesignerOverlayKind
  dataContext: DesignerOverlayDataContext
  /** 行草稿的语义实体 ID；主表草稿使用根实体。 */
  contextEntityId?: string
  width: number
  /**
   * 弹窗使用的受控圆角；抽屉保留该值但不渲染圆角。
   *
   * `THEME` 跟随表单控件圆角：跟随系统时外壳为 16px，自定义像素与全局圆角一致。
   */
  radius: DesignerRadiusValue
  /** 弹窗运行最大高度；抽屉保留该值但继续占满可用高度。 */
  maxHeightPreset: DesignerOverlayMaxHeightPreset
  root: DesignerLayoutNode[]
}

/** 国际化词条。 */
export interface DesignerI18nEntry {
  key: string
  values: Record<string, string>
}

/** 表单国际化配置。 */
export interface DesignerI18nConfiguration {
  enabled: boolean
  defaultLocale: string
  locales: string[]
  entries: DesignerI18nEntry[]
}

/** 可设计视图集合。主体 root 保持旧协议位置，弹层作为增量集合。 */
export interface DesignerUiSchema {
  root: DesignerLayoutNode[]
  overlays: DesignerOverlayModule[]
}

/** 独立设计器完整文档。 */
export interface DesignerDocument {
  documentVersion: typeof DESIGNER_DOCUMENT_VERSION
  id: string
  name: string
  description: string
  dataSchema: DesignerDataSchema
  uiSchema: DesignerUiSchema
  appearance: DesignerAppearance
  submitPolicy: DesignerSubmitPolicy
  actionBar: DesignerActionBar
  variables: DesignerVariableDefinition[]
  dataSources: DesignerDataSourceDefinition[]
  eventFlows: DesignerEventFlow[]
  i18n: DesignerI18nConfiguration
  actions: DesignerAction[]
  extensions: Record<string, unknown>
}

/** Core 仅保存声明式动作引用，不接受自由脚本。 */
export interface DesignerAction {
  code: string
  name: string
  handlerType: 'SAVE' | 'RESET' | 'DELETE' | 'PRINT' | 'NAVIGATE'
  target?: string
}

/** 属性编辑器中的稳定原子选项。 */
export interface DesignerPropertyOption {
  label: string
  value: string | number | boolean
  disabled?: boolean
}

/** 属性编辑器的共享行为；历史值策略只影响编辑显示，不会改写文档。 */
export interface DesignerPropertyEditorBase {
  visibleWhen?: (configuration: Readonly<Record<string, unknown>>) => boolean
  legacyValuePolicy?: 'PRESERVE' | 'REJECT'
  /** 为需要保留的旧枚举值提供可理解的显示名称，避免属性面板暴露内部编码。 */
  legacyValueLabels?: Readonly<Record<string, string>>
}

/**
 * 组件注册项使用的业务语义属性编辑器。
 *
 * 判别联合把受控选项、单位、范围和专属能力集中在注册表，属性面板只解释该接口，
 * 不再根据字段 key 或 JavaScript 值类型猜测应该使用哪一种输入控件。
 */
export type DesignerPropertyEditor =
  | (DesignerPropertyEditorBase & {
      type: 'TEXT'
      maxLength?: number
    })
  | (DesignerPropertyEditorBase & {
      type: 'TEXTAREA'
      rows?: number
      maxLength?: number
    })
  | (DesignerPropertyEditorBase & {
      type: 'NUMBER'
      minimum?: number
      maximum?: number
      step?: number
      unit?: string
    })
  | (DesignerPropertyEditorBase & { type: 'BOOLEAN' })
  | (DesignerPropertyEditorBase & {
      type: 'SELECT' | 'SEGMENTED'
      options: DesignerPropertyOption[]
    })
  | (DesignerPropertyEditorBase & {
      type: 'PRESET_NUMBER'
      options: DesignerPropertyOption[]
      minimum?: number
      maximum?: number
      unit?: string
    })
  | (DesignerPropertyEditorBase & {
      /**
       * 圆角选择器。预设为跟随系统与常用 4 的倍数像素，检查器允许手输其它合法值。
       *
       * `includeInherit` 为真时增加「跟随表单」，供容器级覆盖使用。
       */
      type: 'RADIUS'
      includeInherit?: boolean
    })
  | (DesignerPropertyEditorBase & { type: 'COLOR' })
  | (DesignerPropertyEditorBase & { type: 'OPTIONS' })
  | (DesignerPropertyEditorBase & {
      type: 'MULTI_SELECT'
      options: DesignerPropertyOption[]
    })
  | (DesignerPropertyEditorBase & { type: 'RESULT_KEYS' })
  | (DesignerPropertyEditorBase & {
      type: 'FIELD_ASSIGNMENTS'
      /** 映射来源键的固定候选；缺省时读取同字段 `resultKeys`。 */
      sourceKeys?: DesignerPropertyOption[]
    })
  | (DesignerPropertyEditorBase & { type: 'FIELD_ID' })
  | (DesignerPropertyEditorBase & {
      type: 'DATE_FORMAT'
      sourceKey: string
    })
  | (DesignerPropertyEditorBase & { type: 'FILE_TYPES' })
  | (DesignerPropertyEditorBase & {
      type: 'URL'
      maxLength?: number
    })
  | (DesignerPropertyEditorBase & {
      type: 'RESOURCE_REFERENCE'
      resourceType: DesignerResourceReferenceType
      unavailableReason: string
    })
  | (DesignerPropertyEditorBase & { type: 'STRUCTURED_PICKER' })
  | (DesignerPropertyEditorBase & { type: 'REFERENCE_LOOKUP' })
  | (DesignerPropertyEditorBase & {
      type: 'GRID_SPAN'
      device: DesignerDevice
    })
  | (DesignerPropertyEditorBase & {
      type: 'GRID_OFFSET'
      spanKey: string
    })
  | (DesignerPropertyEditorBase & {
      type: 'IDENTIFIER'
      maxLength?: number
    })

/** 注册项贡献给属性工作台的结构化属性。 */
export interface DesignerPropertyDefinition {
  key: string
  label: string
  section: 'BASIC' | 'DATA' | 'DISPLAY' | 'CAPABILITY'
  editor: DesignerPropertyEditor
  description?: string
}

/** 组件注册项是组件目录、节点工厂、属性和渲染行为的唯一真源。 */
export interface DesignerComponentRegistration {
  componentType: string
  name: string
  icon: string
  group: DesignerComponentGroup
  nodeKind: 'FIELD' | 'CONTAINER'
  semanticType: DesignerSemanticType
  compatibleSemanticTypes: DesignerSemanticType[]
  configurationVersion: number
  defaultConfiguration: Readonly<Record<string, unknown>>
  defaultSpan: number
  /** 新建节点的外层字段标签默认状态；已有文档继续使用节点自身布局值。 */
  defaultShowLabel: boolean
  /** 详情态外层标签策略；自描述组件可以隐藏重复标签，但不改写布局配置。 */
  detailLabelPolicy: 'INHERIT' | 'HIDE'
  /** 只有 SURFACE 容器才允许继承或覆盖表单级容器外观。 */
  containerAppearance: 'NONE' | 'SURFACE'
  /** 目录解析后的可用性；设计器面板、属性提示和文档诊断必须读这一份。 */
  availability: DesignerComponentAvailability
  /** 非 `AVAILABLE` 时必须向设计者展示的原因。 */
  unavailableReason: string
  acceptsChildren: boolean
  /** 注册项显式声明可绑定事件；未声明时不显示事件入口。 */
  supportedEvents?: DesignerComponentEvent[]
  /** 对象值字段可供表达式 `valueKey` 读取的一级属性名。 */
  valueKeys?: string[]
  /**
   * 告诉设计者该组件运行期需要宿主注入什么。
   *
   * 文案只描述接入方式，不得包含 URL、Token 或密钥。
   */
  hostSetupHint?: string
  properties: DesignerPropertyDefinition[]
}

/** 运行表达式时由 Host 提供的只读上下文。 */
export interface DesignerExpressionRuntimeContext {
  fields: Record<string, unknown>
  currentRow?: Record<string, unknown>
  /** 当前行的祖先值，从直接父行开始；仅包含已授权可读字段。 */
  ancestors?: Record<string, unknown>[]
  /** 会话提供的权威读值入口；存在时所有字段引用经该入口执行权限与作用域检查。 */
  readField?: (
    fieldId: string,
    scope: DesignerExpressionFieldScope,
    ancestorDepth?: number,
  ) => unknown
  variables: Record<string, unknown>
  context: Partial<Record<DesignerExpressionContextKey, unknown>>
}

/** 字段解释后的运行状态。 */
export interface DesignerResolvedFieldState {
  visible: boolean
  required: boolean
  disabled: boolean
  /** 宿主访问级别；未传运行策略时为空，提交投影据此区分宿主只读与文档只读。 */
  accessLevel?: FormFieldAccessLevel
}

/** 布局节点条件解析结果。 */
export interface DesignerResolvedNodeState {
  visible: boolean
}

/** 单条运行验证结果。 */
export interface DesignerValidationResult {
  fieldId: string
  ruleId: string
  severity: 'ERROR' | 'WARNING'
  message: string
}

/** 字段下方分别展示的错误与非阻断警告。 */
export interface DesignerFieldFeedback {
  error?: string
  warning?: string
}

/** 提交投影结果。 */
export interface DesignerSubmissionProjection {
  fields: Record<string, unknown>
  collections: Record<string, DesignerSubtableRow[]>
  excludedFieldIds: string[]
}

/** 宿主注入给远程能力的稳定运行上下文，不包含认证凭据或传输配置。 */
export interface FormRuntimeAdapterContext {
  applicationCode?: string
  resourceCode?: string
  formId?: string
  recordToken?: string
  moduleCode?: string
  rowKey?: string
  extension?: Readonly<Record<string, unknown>>
}

/** 文件上传完成后供运行表单展示的资源元数据。 */
export interface FormAssetReference {
  assetId: string
  name: string
  size: number
  contentType?: string
  downloadUrl?: string
}

/** 文件上传请求；Schema 只保存约束，真实文件和宿主上下文只存在于本次调用。 */
export interface FormAssetUploadRequest {
  file: File
  fieldId: string
  fieldCode: string
  policyRef?: string
  context: FormRuntimeAdapterContext
}

/** 文件元数据批量解析请求。 */
export interface FormAssetResolveRequest {
  assetIds: string[]
  fieldId: string
  fieldCode: string
  context: FormRuntimeAdapterContext
}

/** 文件下载请求。 */
export interface FormAssetDownloadRequest {
  assetId: string
  fieldId: string
  fieldCode: string
  context: FormRuntimeAdapterContext
}

/** 文件下载结果；宿主可以返回可访问 URL 或需要浏览器保存的 Blob。 */
export type FormAssetDownloadResult =
  | { kind: 'URL'; url: string; fileName?: string }
  | { kind: 'BLOB'; blob: Blob; fileName: string; contentType?: string }

/** 文件上传、元数据解析与下载端口。物理删除不属于字段编辑语义。 */
export interface FormAssetAdapter {
  upload: (request: FormAssetUploadRequest) => Promise<FormAssetReference>
  resolve: (request: FormAssetResolveRequest) => Promise<FormAssetReference[]>
  download: (request: FormAssetDownloadRequest) => Promise<FormAssetDownloadResult>
}

/** 受控远程验证 Adapter。 */
export interface DesignerRemoteValidationAdapter {
  validate: (request: {
    provider: string
    validatorId: string
    value: unknown
    fieldId: string
  }) => Promise<{ valid: boolean; message?: string }>
}

/** 受控数据源运行 Adapter。 */
export interface DesignerDataSourceAdapter {
  execute: (
    definition: DesignerDataSourceDefinition,
    input: Record<string, unknown>,
  ) => Promise<Record<string, unknown>>
}

/** Host 动作与同应用资源导航 Adapter。 */
export interface DesignerHostActionAdapter {
  execute: (actionCode: string, input: Record<string, unknown>) => Promise<void>
  navigateResource: (resourceCode: string, openInNewPage: boolean) => Promise<void>
}

/** 同应用资源导航端口。 */
export interface FormNavigationAdapter {
  navigate: (request: {
    resourceCode: string
    openInNewPage: boolean
    context: FormRuntimeAdapterContext
  }) => Promise<void>
}

/** 字段配置中保存的稳定外部来源引用；禁止写入 URL、SQL、Token。 */
export interface DesignerExternalSourceRef {
  code: string
  provider?: string
  sourceId?: string
  sourceRevision?: number
}

/** 选择对话框显示列的声明式格式；禁止函数体。 */
export type DesignerPickerColumnFormat =
  | { type: 'NONE' }
  | { type: 'DATE'; pattern: string }
  | { type: 'DICTIONARY'; dictionaryKey: string }
  | { type: 'ENUM'; mapping: Record<string, string> }

/** 选择条件允许的比较符。 */
export type DesignerPickerComparator =
  'EQ' | 'NE' | 'GT' | 'GTE' | 'LT' | 'LTE' | 'LIKE' | 'IN' | 'NOT_IN' | 'IS_NULL' | 'IS_NOT_NULL'

/** 条件取值来源；禁止自由脚本。 */
export type DesignerPickerValueSource =
  | { type: 'FIXED'; value: string | number | boolean | null }
  | { type: 'FIELD'; fieldId: string }
  | { type: 'DICTIONARY'; dictionaryKey: string; itemCode?: string }
  | { type: 'DATE'; expression: 'TODAY' | 'NOW' }
  | { type: 'DYNAMIC_PARAM'; paramCode: string }

/** 选择对话框的一条查询条件。 */
export interface DesignerPickerCondition {
  id: string
  column: string
  dataType: 'STRING' | 'NUMBER' | 'BOOLEAN' | 'DATE' | 'DATETIME'
  comparator: DesignerPickerComparator
  valueSource: DesignerPickerValueSource
}

/** 回填映射角色；主键与展示名用于写入控件自身值。 */
export type DesignerPickerMappingRole = 'PRIMARY_KEY' | 'DISPLAY_NAME' | 'VALUE'

/** 源列到表单字段的受控回填。 */
export interface DesignerPickerReturnMapping {
  sourceColumn: string
  targetFieldId: string
  role?: DesignerPickerMappingRole
}

/**
 * `data-dialog` / `custom-data` 与目录类控件共用的选择绑定。
 *
 * 只保存宿主 Provider 编码、联动过滤条件与回填映射。形态、列、树形、左树与取数方式全部由
 * `pickerProviders` 里注册的 `FormPickerProvider` 声明，不写入表单文档。
 */
export interface DesignerStructuredPickerBinding {
  /** 指向宿主注册的 Provider 编码。 */
  source: DesignerExternalSourceRef
  /** 用本表单其他字段的值过滤候选。 */
  conditions: DesignerPickerCondition[]
  /** 选中行到表单字段的受控回填。 */
  returnMappings: DesignerPickerReturnMapping[]
}

/**
 * 表单引用 / 流程引用在设计文档中的绑定。
 *
 * `source.code` 已指定已发布定义时，运行态跳过「选定义」这一段，直接打开记录选择。
 */
export interface DesignerReferenceLookupBinding {
  /** 已发布表单或流程编码；留空时运行态先让用户选定义。 */
  source: DesignerExternalSourceRef
  /** 用本表单其他字段的值过滤候选记录。 */
  conditions: DesignerPickerCondition[]
  /** 选中记录到表单字段的受控回填。 */
  returnMappings: DesignerPickerReturnMapping[]
}

/** 选择控件写入自身的稳定值。 */
export interface DesignerPickerFieldValue {
  id: string
  label: string
}

/** 已解析、可供宿主执行的一条条件。 */
export interface FormResolvedPickerCondition {
  column: string
  dataType: DesignerPickerCondition['dataType']
  comparator: DesignerPickerComparator
  value: unknown
}

/** 表单引用或流程引用的主体类型，决定弹窗文案与目录过滤。 */
export type FormReferenceLookupSubject = 'FORM' | 'PROCESS'

/** iframe 受控资源解析请求。 */
export interface FormEmbeddedResourceResolveRequest {
  resourceCode: string
  context: FormRuntimeAdapterContext
}

/** iframe 解析结果；URL 只存在于运行期。 */
export interface FormEmbeddedResourceResolveResult {
  url: string
  sandboxSummary: string
}

/** 把资源编码解析为可加载页面的端口。 */
export interface FormEmbeddedResourceAdapter {
  resolve: (
    request: FormEmbeddedResourceResolveRequest,
  ) => Promise<FormEmbeddedResourceResolveResult>
}

/** 事件流或动作栏触发打印时交给宿主的请求。 */
export interface DesignerPrintRequest {
  templateCode?: string
}

/** 人员、组织、角色和岗位等目录选择端口。 */
export interface FormDirectoryAdapter {
  query: (request: {
    subjectType: string
    keyword: string
    pageNo: number
    pageSize: number
    context: FormRuntimeAdapterContext
  }) => Promise<{
    items: Array<{ id: string; label: string; description?: string }>
    totalCount: number
  }>
}

/** OCR 识别端口。URL 与鉴权由宿主实现持有。 */
export interface FormOcrAdapter {
  recognize: (request: {
    file: File
    fieldId: string
    fieldCode: string
    provider?: string
    context: FormRuntimeAdapterContext
  }) => Promise<Record<string, unknown>>
}

/** 扫码设备就绪状态。 */
export interface FormScanReadiness {
  ready: boolean
  /** 未就绪原因，直接展示给填报人。 */
  unreadyReason?: string
}

/** 扫码端口。宿主可以是移动端外壳、扫码枪中间件或浏览器 BarcodeDetector。 */
export interface FormScanAdapter {
  /** 查询设备或外壳是否就绪；缺失时视为就绪。 */
  readiness?: (request: { context: FormRuntimeAdapterContext }) => FormScanReadiness
  /** 订阅就绪状态变化，返回取消订阅函数。 */
  subscribeReadiness?: (
    listener: (state: FormScanReadiness) => void,
    request: { context: FormRuntimeAdapterContext },
  ) => () => void
  scan: (request: {
    fieldId: string
    fieldCode: string
    formats?: string[]
    parameter?: unknown
    context: FormRuntimeAdapterContext
  }) => Promise<{ text: string }>
}

/**
 * 定位结果值对象。
 *
 * 与地图服务商无关的固定结构。厂商响应解析与坐标系换算由 Adapter 完成，
 * 组件只按设计态勾选裁剪字段后写入表单值。坐标系固定为 GCJ02。
 */
export interface FormLocationValue {
  longitude: number
  latitude: number
  coordinateSystem: 'GCJ02'
  address?: string
  name?: string
  province?: string
  city?: string
  district?: string
  township?: string
  streetAddress?: string
  adcode?: string
  /** 省市区行政区划编码路径，供回填地区级联字段使用。 */
  adcodePath?: string[]
  source?: 'CURRENT' | 'PICK'
  collectedAt?: string
  provider?: string
  accuracyMeters?: number
}

/** VO 中可单独勾选输出的字段。坐标系不在可选集合内。 */
export type FormLocationField = Exclude<keyof FormLocationValue, 'coordinateSystem'>

/**
 * 地图选点会话。弹窗外壳由渲染层提供，Adapter 只操作画布与地理编码。
 */
export interface FormLocationPickerSession {
  /** 按关键字搜索地点并移动地图。 */
  search: (keyword: string) => Promise<void>
  /** 当前选中值；尚未完成选点时可能为空。 */
  getValue: () => FormLocationValue | undefined
  /** 销毁地图实例并释放画布。 */
  destroy: () => void
}

/** 定位端口。地图 SDK 与密钥由宿主持有，不进入库。 */
export interface FormLocationAdapter {
  locate: (request: {
    enableHighAccuracy?: boolean
    timeoutMilliseconds?: number
    context: FormRuntimeAdapterContext
  }) => Promise<FormLocationValue>
  /**
   * 由宿主打开完整选点界面；返回 undefined 表示用户取消。
   *
   * 若同时提供 `bindPicker`，Vue 渲染层会优先使用画布弹窗，不再调用本方法。
   */
  pick?: (request: {
    fieldId: string
    fieldCode: string
    provider?: string
    initial?: FormLocationValue
    defaultCenter?: { longitude: number; latitude: number }
    requestedFields?: FormLocationField[]
    context: FormRuntimeAdapterContext
  }) => Promise<FormLocationValue | undefined>
  /**
   * 把地图画布挂到渲染层弹窗提供的节点上。
   *
   * 地址输入、确认/取消和弹窗宽度由 `el-form-gen` 负责；本方法只渲染地图并回传选点结果。
   */
  bindPicker?: (request: {
    canvas: HTMLElement
    fieldId: string
    fieldCode: string
    provider?: string
    initial?: FormLocationValue
    defaultCenter?: { longitude: number; latitude: number }
    requestedFields?: FormLocationField[]
    onChange: (value: FormLocationValue) => void
    context: FormRuntimeAdapterContext
  }) => Promise<FormLocationPickerSession>
}

/** 采集类组件把结果回填到其他字段的受控映射。 */
export interface DesignerFieldAssignment {
  sourceKey: string
  targetFieldId: DesignerFieldId
}

/** OCR 接口返回值的手动声明项。 */
export interface DesignerResultKey {
  key: string
  name: string
}

/** 动态选项查询与已选值回显端口。 */
export interface FormDynamicOptionAdapter {
  query: (request: {
    fieldId: string
    fieldCode: string
    keyword?: string
    parentValues?: Record<string, unknown>
    pageNo: number
    pageSize?: number
    resolveValues?: Array<string | number | boolean>
    context: FormRuntimeAdapterContext
  }) => Promise<{ items: DesignerOption[]; totalCount: number }>
}

/** 日期范围计算端口。 */
export interface FormDateRangeAdapter {
  calculate: (request: {
    fieldId: string
    fieldCode: string
    startValue: string
    endValue: string
    context: FormRuntimeAdapterContext
  }) => Promise<Record<string, unknown>>
}

/** 验证码或挑战签发端口。 */
export interface FormChallengeAdapter {
  issue: (request: {
    fieldId?: string
    fieldCode?: string
    context: FormRuntimeAdapterContext
  }) => Promise<{ challengeId: string; expiresAt?: string }>
}

/** 个人签名查询和复用端口。 */
export interface FormPersonalSignatureAdapter {
  queryReusable?: (request: {
    context: FormRuntimeAdapterContext
  }) => Promise<Array<{ signatureId: string; name?: string; previewUrl?: string }>>
  reuse: (request: {
    fieldId: string
    fieldCode: string
    signatureId?: string
    context: FormRuntimeAdapterContext
  }) => Promise<FormAssetReference>
}

/** 地区及字典级联数据端口。 */
export interface FormRegionCascadeAdapter {
  loadTree?: (request: {
    maximumLevel?: number
    context: FormRuntimeAdapterContext
  }) => Promise<{ items: DesignerOption[]; datasetVersion?: string }>
  queryChildren?: (request: {
    parentCode?: string
    context: FormRuntimeAdapterContext
  }) => Promise<DesignerOption[]>
}

/** 属性面板从宿主目录选择稳定资源时使用的资源类型。 */
export type DesignerResourceReferenceType =
  | 'DICTIONARY'
  | 'PROCESS'
  | 'FORM'
  | 'ASSET_POLICY'
  | 'OPTION_SOURCE'
  | 'RESOURCE'
  | 'PRINT_TEMPLATE'
  | 'HOST_ACTION'
  | 'IFRAME'

/** 设计资源目录中的稳定引用项。 */
export interface FormDesignerReferenceItem {
  code: string
  name: string
  description?: string
  enabled?: boolean
  /** 同一目录槽内的细分，例如 `FORM` / `PROCESS` / `IFRAME`。 */
  kind?: string
  provider?: string
  sourceId?: string
  sourceRevision?: number
  /** 该资源已声明的出站引用，供表单循环引用诊断。 */
  referencedCodes?: string[]
}

/**
 * 可套用到当前设计文档的布局模板。
 *
 * `fragment` 只含可序列化布局节点；`fieldKeys` 把模板字段身份对齐到当前文档字段编码。
 */
export interface FormDesignerLayoutTemplateItem extends FormDesignerReferenceItem {
  fragment: DesignerLayoutNode[]
  fieldKeys?: Record<string, string>
}

/**
 * 目录对内置组件可用性的受控覆盖。
 *
 * 这是组件可不可选的唯一真源。传入非空 `components` 时，未列出的内置组件会变为 `UNAVAILABLE`。
 */
export interface FormDesignerComponentCatalogItem {
  /** 内置组件的稳定编码，必须与注册表 `componentType` 一致。 */
  componentType: string
  availability: DesignerComponentAvailability
  /** `CONDITIONAL` 与 `UNAVAILABLE` 时应提供，供面板、属性提示和文档诊断展示。 */
  unavailableReason?: string
}

/**
 * 宿主向设计器声明的历史能力开关。
 *
 * @deprecated 组件可用性请只写 `catalogs.components` 的三态。重叠键仅为兼容收紧；`remoteValidation`、`dataSource`、`dateRange` 不会影响组件目录，请改用 `adapters`。
 */
export interface FormDesignerHostCapabilities {
  /** @deprecated 请改用 `components` 中 `file` 的三态。 */
  upload?: boolean
  /** @deprecated 请改用 `components` 中 `ocr` 的三态。 */
  ocr?: boolean
  /** @deprecated 请改用 `components` 中 `scan-code` 的三态。 */
  scan?: boolean
  /** @deprecated 请改用 `components` 中 `position` 的三态。 */
  location?: boolean
  /** @deprecated 不会影响组件目录，请通过 `adapters.remoteValidation` 声明。 */
  remoteValidation?: boolean
  /** @deprecated 不会影响组件目录，请通过 `adapters.dataSource` 声明。 */
  dataSource?: boolean
  /** @deprecated 请改用 `components` 中 `user`、`role`、`organization`、`post` 的三态。 */
  directory?: boolean
  /** @deprecated 请改用 `components` 中 `dynamic-select`、`dynamic-cascade` 的三态。 */
  dynamicOptions?: boolean
  /** @deprecated 不会影响组件目录，请通过 `adapters.dateRange` 声明。 */
  dateRange?: boolean
  /** @deprecated 请改用 `components` 中 `captcha` 的三态。 */
  challenge?: boolean
  /** @deprecated 请改用 `components` 中 `signature` 的三态。 */
  personalSignature?: boolean
  /** @deprecated 请改用 `components` 中 `region` 的三态。 */
  regionCascade?: boolean
}

/**
 * 设计器纯数据目录快照。
 *
 * 组件可用性只认 `components` 三态，不允许注入任意组件、任意 Element Plus Props、CSS、URL 或脚本。
 * 运行期是否具备扫码、定位等端口，继续只看是否传入对应 `adapters`。
 */
export interface FormDesignerCatalogs {
  components?: FormDesignerComponentCatalogItem[]
  dictionaries?: FormDesignerReferenceItem[]
  optionSources?: FormDesignerReferenceItem[]
  serialNumberRules?: FormDesignerReferenceItem[]
  layoutTemplates?: FormDesignerLayoutTemplateItem[]
  resources?: FormDesignerReferenceItem[]
  hostActions?: FormDesignerReferenceItem[]
  printTemplates?: FormDesignerReferenceItem[]
  /**
   * 历史能力开关。
   *
   * @deprecated 请只使用 `components` 声明组件可用性。传入任一键会在解析诊断中告警；`false` 仍会把对应组件收成 `CONDITIONAL` 并覆盖原因。
   */
  capabilities?: FormDesignerHostCapabilities
}

/** 联动覆盖已有字段值前由 Host 提供的受控确认 Adapter。 */
export interface DesignerLinkageConfirmationAdapter {
  confirmOverwrite: (request: {
    fieldId: string
    fieldLabel: string
    currentValue: unknown
    nextValue: unknown
  }) => Promise<boolean>
}

/** 静态运行预览可选 Adapter 集合；缺少能力时必须失败关闭。 */
export interface DesignerRuntimeAdapters {
  /** 按集合作用域加载已授权关系行。 */
  relationData?: FormRelationDataAdapter
  /** 多对多候选查询、引用回显与选择有效性检查。 */
  relationSelection?: FormRelationSelectionAdapter
  /** 查询结果未知的提交批次，避免盲目重放已执行操作。 */
  submissionStatus?: FormSubmissionStatusAdapter
  asset?: FormAssetAdapter
  remoteValidation?: DesignerRemoteValidationAdapter
  dataSource?: DesignerDataSourceAdapter
  hostAction?: DesignerHostActionAdapter
  linkageConfirmation?: DesignerLinkageConfirmationAdapter
  navigation?: FormNavigationAdapter
  /**
   * 人员、角色、组织与岗位的兼容取数端口。
   *
   * 未注册对应 `pickerProviders` 时用它合成一个只有名称与说明两列的 Provider；
   * 新接入建议直接注册 Provider 以获得列宽、树形与多列搜索能力。
   */
  directory?: FormDirectoryAdapter
  /** 把 iframe 资源编码解析为受控 URL。 */
  embeddedResource?: FormEmbeddedResourceAdapter
  ocr?: FormOcrAdapter
  scan?: FormScanAdapter
  location?: FormLocationAdapter
  dynamicOption?: FormDynamicOptionAdapter
  dateRange?: FormDateRangeAdapter
  challenge?: FormChallengeAdapter
  personalSignature?: FormPersonalSignatureAdapter
  region?: FormRegionCascadeAdapter
  /** 可选的工作区偏好存储端口；缺省时回退到内存态，组件不直接访问浏览器存储。 */
  preferenceStorage?: FormPreferenceStorageAdapter
}

/** 对外公开的运行 Adapter 集合别名。 */
export type FormRuntimeAdapters = DesignerRuntimeAdapters

/** 文档诊断级别。 */
export type DesignerDiagnosticSeverity = 'ERROR' | 'WARNING'

/** 设计文档的可定位诊断。 */
export interface DesignerDiagnostic {
  severity: DesignerDiagnosticSeverity
  code: string
  message: string
  path: string
}

/** 文档解码结果。错误诊断存在时不返回文档。 */
export interface DesignerDocumentDecodeResult {
  document?: DesignerDocument
  diagnostics: DesignerDiagnostic[]
}

/** 文档诊断的资源限制；宿主可与运行会话使用相同设置。 */
export interface DesignerDocumentLimits {
  /** 最大关系嵌套层数，默认 16。 */
  maxRelationDepth?: number
  /** 最大布局嵌套层数，默认 32。 */
  maxLayoutDepth?: number
}

/** 画布中可接收新节点的稳定目标。 */
export interface DesignerDropTarget {
  containerId: string | null
  slotCode: string
  index: number
  placement?: 'BEFORE' | 'AFTER' | 'INSIDE' | 'GRID'
  columnStart?: number
}

/** 设计态拖放会话；该状态只服务当前交互，不进入设计文档。 */
export interface DesignerDragSession {
  active: boolean
  source: 'PALETTE' | 'CANVAS' | null
  sourceNodeId: string
  target?: DesignerDropTarget
  accepted: boolean
  rejectionReason: string
}

/** Sortable 在设计器内部暴露的最小移动上下文，避免工作台依赖第三方完整事件类型。 */
export interface DesignerSortableMoveEvent {
  dragged: HTMLElement
  related: HTMLElement
  to: HTMLElement
  from?: HTMLElement
  willInsertAfter?: boolean
}

/** 24 栅格投影中的字段或布局节点单元。 */
export interface DesignerCanvasCell {
  nodeId: string
  index: number
  row: number
  start: number
  span: number
}

/** 24 栅格投影中的空白可放置单元。 */
export interface DesignerCanvasGap {
  index: number
  row: number
  start: number
  span: number
}

/** 设计态只读栅格投影，不作为第二份 Schema 持久化。 */
export interface DesignerCanvasProjection {
  cells: DesignerCanvasCell[]
  gaps: DesignerCanvasGap[]
  rowCount: number
}

/** 运行态 ElRow 使用的空白列。 */
export interface DesignerCanvasFlowGap {
  kind: 'gap'
  key: string
  span: number
}

/** 运行态 ElRow 使用的节点列。 */
export interface DesignerCanvasFlowNode {
  kind: 'node'
  key: string
  node: DesignerLayoutNode
  span: number
}

/**
 * 将 24 栅格投影摊平后的渲染项。
 *
 * 空白列对应换行前吃掉的剩余列，或当前行内的偏移留白；节点列对应实际控件。
 */
export type DesignerCanvasFlowItem = DesignerCanvasFlowGap | DesignerCanvasFlowNode

/** 大纲使用的只读投影节点。 */
export interface DesignerOutlineItem {
  id: string
  label: string
  typeLabel: string
  children: DesignerOutlineItem[]
}

/** Host 首次向独立 Core 注入的字段描述。 */
export interface DesignerInitialField {
  fieldId: string
  fieldCode: string
  fieldName: string
  sourceDataType: string
  semanticType: DesignerSemanticType
  defaultComponentType: string
  physicalColumnName?: string
  required?: boolean
  readonly?: boolean
  primaryKey?: boolean
  systemField?: boolean
  displayOrder?: number
}

/** Host 首次向独立 Core 注入的实体描述。 */
export interface DesignerInitialEntity {
  entityId: string
  entityCode: string
  entityName: string
  physicalTableName?: string
  fields: DesignerInitialField[]
}

/** Host 首次注入的一对多关系；省略 kind 时兼容旧一级参数。 */
export interface DesignerInitialOneToManyRelation {
  kind?: 'ONE_TO_MANY'
  relationId: string
  relationCode: string
  relationName: string
  parentEntityId: string
  childEntity: DesignerInitialEntity
  loadMode?: 'SYNC' | 'ASYNC'
  keyMappings?: Array<{ parentFieldId: string; childFieldId: string }>
}

/** Host 首次注入的多对多关系，关联实体和共享目标实体分别声明。 */
export interface DesignerInitialManyToManyRelation extends Omit<
  DesignerInitialOneToManyRelation,
  'kind'
> {
  kind: 'MANY_TO_MANY'
  targetEntity: DesignerInitialEntity
}

/** 首次参数中的通用关系定义。 */
export type DesignerInitialRelation =
  DesignerInitialOneToManyRelation | DesignerInitialManyToManyRelation

/** Host 首次初始化 Core 时使用的数据模型参数。 */
export interface DesignerInitialDataModel {
  provider: string
  sourceId: string
  sourceRevision?: number
  rootEntity: DesignerInitialEntity
  /** 可选规范实体目录；省略时从根实体与关系引用归并，保持旧参数兼容。 */
  entities?: DesignerInitialEntity[]
  relations: DesignerInitialRelation[]
}

/** 物理来源信息只存在于当前 Core 会话，绝不进入设计文档。 */
export interface DesignerSourceMetadataIndex {
  provider: string
  sourceId: string
  sourceRevision?: number
  entities: Record<string, { physicalTableName?: string }>
  fields: Record<string, { physicalColumnName?: string }>
  relations: Record<
    string,
    {
      keyMappings: Array<{ parentFieldId: string; childFieldId: string }>
    }
  >
}

/** 字段页一次生成主表和子表布局时的受控请求。 */
export interface DesignerGenerateLayoutRequest {
  fieldIds: string[]
  /** 明确字段应放入的关系容器；共享目标字段可在不同关系布局中复用。 */
  fieldPlacements?: Array<{ fieldId: string; relationCode: string }>
  relations: Array<{
    relationCode: string
    componentType: 'row-subtable' | 'block-subtable'
  }>
}

/** 主实体可修改的语义身份属性。 */
export type DesignerRootEntityPatch = Partial<Pick<DesignerDataEntity, 'name' | 'code'>>

/** 一级子表关系可修改的语义身份属性。 */
export interface DesignerRelationPatch {
  name?: string
  code?: string
  childEntityName?: string
  childEntityCode?: string
  /** 更改关系语义；切换为多对多时必须同时指定合法目标实体 ID。 */
  kind?: DesignerRelation['kind']
  /** 多对多共享目标在规范实体目录中的 ID。 */
  targetEntityId?: string
  /** 创建新的本地共享实体并作为目标；只包含语义名称和编码。 */
  createTargetEntity?: Pick<DesignerDataEntity, 'name' | 'code'>
}
