import './element-plus-runtime-styles'
import type { App, Plugin } from 'vue'
import ElFormDesigner from './FormDesigner.vue'
import ElFormRenderer from './rendering/DesignerPreviewForm.vue'
import {
  formElementPlusLocaleKey,
  type ElFormElementPlusLocale,
} from './infrastructure/form-element-plus-locale'
import './style.css'

/** 普通 Vue 宿主可直接从主包使用的文档创建、编解码、诊断与演示辅助门面。 */
export {
  applyLayoutTemplate,
  createDefaultDesignerContainerBehavior,
  createDefaultDesignerFieldBehavior,
  createDemoDesignerDocument,
  createDesignerOverlayModule,
  createEmptyDesignerDocument,
  createNodeFromComponent,
  decodeDesignerDocument,
  diagnoseDesignerDocument,
  migrateDesignerDocument,
  designerRadiusEditorOptions,
  designerRadiusValueLabel,
  includeDesignerCurrentOption,
  parseDesignerRadiusInput,
  resolveDesignerDialogRadius,
  resolveDesignerCatalogComponents,
  serializeDesignerDocument,
} from '@daxiangme/form-core'

/** 普通 Vue 宿主可直接从主包引用的稳定公共类型。 */
export type {
  DesignerAppearance,
  DesignerComponentAvailability,
  DesignerDevice,
  DesignerDiagnostic,
  DesignerDocument,
  DesignerDocumentDecodeResult,
  DesignerDocumentLimits,
  DesignerField,
  DesignerFieldId,
  DesignerInitialDataModel,
  DesignerLayoutNode,
  DesignerRuntimeAdapters,
  DesignerRuntimeMode,
  DesignerRuntimeValueStore,
  DesignerSubmissionProjection,
  DesignerValidationResult,
  FormDesignerCatalogs,
  FormDesignerComponentCatalogItem,
  FormDesignerHostCapabilities,
  FormFieldAccessFallback,
  FormFieldAccessLevel,
  FormFieldRuntimePolicy,
  FormFieldRuntimePolicyMap,
  FormLocationField,
  FormLocationPickerSession,
  FormLocationValue,
  FormRuntimeAdapterContext,
  FormRuntimeAdapters,
  FormScanReadiness,
  DesignerFieldAssignment,
  DesignerPrintRequest,
  DesignerResultKey,
  FormDesignerLayoutTemplateItem,
  FormEmbeddedResourceAdapter,
  FormDirectoryAdapter,
  FormPickerColumn,
  FormPickerColumnAlign,
  FormPickerDefinitionItem,
  FormPickerDefinitionQuery,
  FormPickerDefinitionStage,
  FormPickerLeftTreeQuery,
  FormPickerLeftTreeSpec,
  FormPickerListProvider,
  FormPickerListQuery,
  FormPickerListResult,
  FormPickerPagedListProvider,
  FormPickerPagedQuery,
  FormPickerPagedResult,
  FormPickerProvider,
  FormPickerProviderMap,
  FormPickerQuery,
  FormPickerQueryBase,
  FormPickerRecordProvider,
  FormPickerReferenceProvider,
  FormPickerResult,
  FormPickerRow,
  FormPickerRuntimeSpec,
  FormPickerShape,
  FormPickerTreeProvider,
  FormPickerTreeQuery,
  FormPickerTreeResult,
  FormPickerTreeSpec,
  ApplyLayoutTemplateRequest,
  ApplyLayoutTemplateResult,
} from '@daxiangme/form-core'

/** 数据选择器规范的默认值与归一化工具，宿主编写 Provider 时可直接复用。 */
export {
  FORM_PICKER_COMPACT_DIALOG_WIDTH,
  FORM_PICKER_DEFINITION_COLUMNS,
  FORM_PICKER_DIALOG_WIDTH,
  FORM_PICKER_SHAPE_LABELS,
  createDirectoryPickerProvider,
  diagnoseFormPickerProviderBinding,
  normalizeFormPickerRow,
  normalizeFormPickerRows,
  readFormPickerColumns,
  resolveFormPickerProvider,
  resolveFormPickerRuntimeSpec,
  runFormPickerQuery,
} from '@daxiangme/form-core'

/** 主包传递依赖的本地预览、高德定位与 DX BPM Adapter 工厂。 */
export {
  createAmapLocationAdapter,
  createDxBpmFormAdapter,
  createLocalPreviewFormAdapter,
  createLocalPreviewPickerProviders,
} from '@daxiangme/form-adapter'
/** 关系表单的内存宿主示例，可用于独立演示保存与冲突处理。 */
export { createLocalRelationFormAdapter } from '@daxiangme/form-adapter'

/** 关系会话与稳定地址工具；所有运行状态均由 Core 持有。 */
export {
  createDesignerRuntimeSession,
  createDesignerCollectionKey,
  createDesignerTargetKey,
  createDesignerRuntimeFeedbackKey,
} from '@daxiangme/form-core'

/** 关系、权限、命令、提交和回执的完整公开契约。 */
export type {
  CreateDesignerRuntimeSessionOptions,
  DesignerCollectionLoadState,
  DesignerCollectionScope,
  DesignerDataEntity,
  DesignerDataSchema,
  DesignerExpression,
  DesignerExpressionFieldScope,
  DesignerExpressionRuntimeContext,
  DesignerFormEvent,
  DesignerEventFlow,
  DesignerOverlayModule,
  DesignerResolvedFieldState,
  DesignerResolvedNodeState,
  DesignerRelation,
  DesignerManyToManyRelation,
  DesignerOneToManyRelation,
  DesignerRelationValueStore,
  DesignerRuntimeRow,
  DesignerRuntimeTarget,
  DesignerRuntimeTargetReference,
  DesignerRuntimeVersion,
  DesignerRuntimeCollection,
  DesignerRuntimeLimits,
  DesignerRuntimeIssue,
  DesignerRuntimePolicyContext,
  DesignerRelationOperation,
  DesignerRuntimeCommand,
  DesignerRuntimeCommandResult,
  DesignerRuntimeSession,
  DesignerRuntimeSnapshot,
  DesignerSubmissionOperation,
  DesignerTargetFieldOrigin,
  DesignerSubmissionBatch,
  DesignerOperationReceipt,
  DesignerSaveReceipt,
  DesignerRelationCandidate,
  DesignerRelationRequest,
  FormRelationRuntimePolicy,
  FormRelationRuntimePolicyResolver,
  FormRelationDataAdapter,
  FormRelationSelectionAdapter,
  FormSubmissionStatusAdapter,
} from '@daxiangme/form-core'

/** Renderer 两种互斥入口的公共属性。 */
export type {
  ElFormRendererProps,
  ElFormRendererLegacyProps,
  ElFormRendererSessionProps,
} from './rendering/el-form-renderer-props'

/** 内存关系宿主工厂与可选演示场景。 */
export type {
  CreateLocalRelationFormAdapterOptions,
  LocalRelationFormAdapterHandle,
  LocalRelationSaveScenario,
  LocalRelationSelectionScenario,
} from '@daxiangme/form-adapter'

/** 主包传递依赖的 Adapter 与传输端口类型。 */
export type {
  CreateAmapLocationAdapterOptions,
  CreateDxBpmFormAdapterOptions,
  CreateLocalPreviewFormAdapterOptions,
  FormTransport,
  FormTransportDownload,
  FormTransportRequest,
  LocalPreviewFormAdapterHandle,
} from '@daxiangme/form-adapter'

/** 插件安装选项。 */
export interface ElFormGenPluginOptions {
  /**
   * Element Plus 语言包，与 `element-plus/es/locale/lang/*` 相同。
   *
   * 作为设计器与 Renderer 的默认语言；组件上再传 `locale` 时以组件为准。
   */
  locale?: ElFormElementPlusLocale
}

/**
 * Vue 3 全局安装入口。
 *
 * 只注册 `ElFormDesigner` 与 `ElFormRenderer`，不负责安装 Element Plus。
 * 语言包由宿主传入，与 Element Plus 配置相同；组件自有文案按语言包 `name` 切换。
 */
export const ElFormGenPlugin: Plugin<ElFormGenPluginOptions | undefined> = {
  install(app: App, options?: ElFormGenPluginOptions) {
    app.component('ElFormDesigner', ElFormDesigner)
    app.component('ElFormRenderer', ElFormRenderer)
    if (options?.locale) app.provide(formElementPlusLocaleKey, options.locale)
  },
}

export { ElFormDesigner, ElFormRenderer }
export { useFormLocale } from './infrastructure/use-form-locale'
export type { ElFormElementPlusLocale }
export type {
  ElFormLocaleMessageKey,
  ElFormLocaleMessages,
} from './infrastructure/form-locale-messages'

export default ElFormGenPlugin
