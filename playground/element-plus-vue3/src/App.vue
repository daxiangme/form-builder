<template>
  <main class="playground-shell">
    <header class="playground-toolbar">
      <div>
        <strong>Form Gen</strong>
        <small>Vue 3 + Element Plus · el-form-gen</small>
      </div>
      <ElSegmented v-model="workspace" :options="workspaceOptions" />
      <ElSelect v-if="workspace === 'RUNTIME'" v-model="activeModule" aria-label="运行视图">
        <ElOption label="主体" value="" />
        <ElOption
          v-for="module in document.uiSchema.overlays"
          :key="module.code"
          :label="module.name"
          :value="module.code"
        />
      </ElSelect>
      <ElSelect
        v-if="workspace === 'RUNTIME'"
        v-model="policyScenario"
        class="playground-policy"
        aria-label="字段权限场景"
      >
        <ElOption
          v-for="option in policyScenarioOptions"
          :key="option.value"
          :label="option.label"
          :value="option.value"
        />
      </ElSelect>
      <ElSelect
        v-if="workspace === 'RUNTIME'"
        v-model="captureScenario"
        class="playground-policy"
        aria-label="采集验收场景"
      >
        <ElOption
          v-for="option in captureScenarioOptions"
          :key="option.value"
          :label="option.label"
          :value="option.value"
        />
      </ElSelect>
      <ElSelect v-model="device" aria-label="视口">
        <ElOption label="桌面" value="desktop" />
        <ElOption label="移动" value="mobile" />
      </ElSelect>
      <ElSelect
        v-if="workspace === 'DESIGN'"
        v-model="catalogScenario"
        class="playground-catalog"
        aria-label="设计器目录场景"
      >
        <ElOption
          v-for="option in catalogScenarioOptions"
          :key="option.value"
          :label="option.label"
          :value="option.value"
        />
      </ElSelect>
      <ElSelect
        :model-value="controlRadius"
        filterable
        allow-create
        default-first-option
        aria-label="全局圆角"
        @update:model-value="setControlRadius"
      >
        <ElOption
          v-for="option in radiusOptions"
          :key="String(option.value)"
          :label="option.label"
          :value="option.value"
        />
      </ElSelect>
      <ElSwitch v-model="dark" active-text="深色" inactive-text="浅色" />
    </header>

    <section v-if="workspace === 'DESIGN'" class="playground-workspace is-designer">
      <ElFormDesigner
        v-model="document"
        :catalogs="designerCatalogs"
        :adapters="playgroundAdapters"
        :picker-providers="pickerProviders"
        :adapter-context="adapterContext"
        :locale="elementPlusLocale"
        @save-request="showMessage('设计文档已交给宿主保存')"
        @export-request="showMessage('设计文档已交给宿主导出')"
      >
        <template #header-leading="{ documentName, dirty }">
          <span class="playground-designer-title" :title="documentName">
            {{ documentName }}
            <i v-if="dirty" aria-label="存在未保存修改" />
          </span>
        </template>
      </ElFormDesigner>
    </section>

    <section v-else-if="workspace === 'RELATION_DESIGN'" class="playground-workspace is-designer">
      <ElFormDesigner
        v-model="relationDocument"
        :locale="elementPlusLocale"
        @save-request="showMessage('关系设计文档已交给宿主保存')"
      >
        <template #header-leading="{ documentName, dirty }">
          <span class="playground-designer-title" :title="documentName">
            {{ documentName }}
            <i v-if="dirty" aria-label="存在未保存修改" />
          </span>
        </template>
      </ElFormDesigner>
    </section>
    <section v-else-if="workspace === 'RELATIONS'" class="playground-workspace is-runtime">
      <RelationPlayground :device="device" />
    </section>
    <section v-else class="playground-workspace is-runtime">
      <ElFormRenderer
        v-model="runtimeValue"
        :document="document"
        :device="device"
        :mode="runtimeMode"
        :active-module="activeModule"
        :overlay-only="Boolean(activeModule)"
        :field-runtime-policy="fieldRuntimePolicy"
        :field-runtime-policy-fallback="fieldRuntimePolicyFallback"
        :adapters="playgroundAdapters"
        :picker-providers="pickerProviders"
        :adapter-context="adapterContext"
        :locale="elementPlusLocale"
        :print="handlePrint"
        show-toolbar
        @submit="handleSubmit"
        @overlay-closed="activeModule = ''"
      />
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import RelationPlayground from './RelationPlayground.vue'
import { createRelationPlaygroundDocument } from './relation-playground-fixture'
import {
  ElFormDesigner,
  ElFormRenderer,
  createDemoDesignerDocument,
  createDesignerOverlayModule,
  createEmptyDesignerDocument,
  createLocalPreviewFormAdapter,
  createLocalPreviewPickerProviders,
  createNodeFromComponent,
  designerRadiusEditorOptions,
  designerRadiusValueLabel,
  includeDesignerCurrentOption,
  parseDesignerRadiusInput,
  resolveDesignerCatalogComponents,
  type DesignerLayoutNode,
  type DesignerDevice,
  type DesignerDocument,
  type DesignerRuntimeMode,
  type DesignerRuntimeValueStore,
  type DesignerSubmissionProjection,
  type FormDesignerCatalogs,
  type FormFieldAccessFallback,
  type FormFieldRuntimePolicyMap,
} from 'el-form-gen'

const elementPlusLocale = zhCn

type RuntimeMode = Exclude<DesignerRuntimeMode, 'DESIGN'>
type PolicyScenario =
  'SCHEMA' | 'ALL_EDITABLE' | 'MIXED' | 'EMPTY' | 'PARTIAL_EDITABLE' | 'HOST_REQUIRED'
type CatalogScenario = 'NONE' | 'COMPONENTS' | 'CAPABILITIES'
type CaptureScenario = 'READY' | 'SCAN_UNREADY'

const workspaceOptions = [
  { label: '设计器', value: 'DESIGN' },
  { label: '运行态', value: 'RUNTIME' },
  { label: '关系设计', value: 'RELATION_DESIGN' },
  { label: '关系表单', value: 'RELATIONS' },
]
const policyScenarioOptions: Array<{ label: string; value: PolicyScenario }> = [
  { label: '独立 Schema（不传策略）', value: 'SCHEMA' },
  { label: '权威投影 · 全可编辑', value: 'ALL_EDITABLE' },
  { label: '权威投影 · 三态权限', value: 'MIXED' },
  { label: '部分投影 · 回退可编辑', value: 'PARTIAL_EDITABLE' },
  { label: '权威投影 · 空映射失败关闭', value: 'EMPTY' },
  { label: '权威投影 · 宿主强制必填', value: 'HOST_REQUIRED' },
]
const captureScenarioOptions: Array<{ label: string; value: CaptureScenario }> = [
  { label: '采集端口就绪', value: 'READY' },
  { label: '扫码未就绪', value: 'SCAN_UNREADY' },
]
const catalogScenarioOptions: Array<{ label: string; value: CatalogScenario }> = [
  { label: '无目录', value: 'NONE' },
  { label: '仅 components 三态', value: 'COMPONENTS' },
  { label: '叠 capabilities.scan=false', value: 'CAPABILITIES' },
]
const workspace = ref<'DESIGN' | 'RUNTIME' | 'RELATION_DESIGN' | 'RELATIONS'>('DESIGN')
const catalogScenario = ref<CatalogScenario>('NONE')
const dark = ref(false)
const device = ref<DesignerDevice>('desktop')
const activeModule = ref('')
const runtimeMode = ref<RuntimeMode>('CREATE')
const policyScenario = ref<PolicyScenario>('SCHEMA')
const captureScenario = ref<CaptureScenario>('READY')
const runtimeValue = ref<DesignerRuntimeValueStore>({ fields: {}, collections: {} })
const document = ref<DesignerDocument>(createPlaygroundDocument())
const relationDocument = ref<DesignerDocument>(createRelationPlaygroundDocument())
const localAdapter = createLocalPreviewFormAdapter()
const pickerProviders = createLocalPreviewPickerProviders()
const adapterContext = computed(() => ({
  applicationCode: 'playground',
  resourceCode: 'sample_form',
}))
const radiusOptions = computed(() =>
  includeDesignerCurrentOption(
    designerRadiusEditorOptions(false),
    document.value.appearance.controlRadius,
    (value) => (typeof value === 'number' ? designerRadiusValueLabel(value) : String(value)),
  ),
)
const controlRadius = computed(() => document.value.appearance.controlRadius)
const fieldRuntimePolicy = computed<FormFieldRuntimePolicyMap | undefined>(() =>
  buildFieldRuntimePolicy(document.value, policyScenario.value),
)
const fieldRuntimePolicyFallback = computed<FormFieldAccessFallback | undefined>(() =>
  policyScenario.value === 'PARTIAL_EDITABLE' ? 'EDITABLE' : undefined,
)
const designerCatalogs = computed<FormDesignerCatalogs>(() =>
  buildDesignerCatalogs(catalogScenario.value, document.value),
)
const runtimeAdapters = computed(() => {
  if (captureScenario.value !== 'SCAN_UNREADY' || !localAdapter.adapters.scan) {
    return localAdapter.adapters
  }
  return {
    ...localAdapter.adapters,
    scan: {
      ...localAdapter.adapters.scan,
      readiness: () => ({
        ready: false,
        unreadyReason: '扫码枪未连接（验收场景）',
      }),
      subscribeReadiness(listener: (state: { ready: boolean; unreadyReason?: string }) => void) {
        listener({ ready: false, unreadyReason: '扫码枪未连接（验收场景）' })
        return () => undefined
      },
    },
  }
})
const playgroundAdapters = computed(() => ({
  ...runtimeAdapters.value,
  hostAction: {
    async execute(actionCode: string) {
      ElMessage.success(`已执行宿主动作 ${actionCode}`)
    },
    async navigateResource(resourceCode: string) {
      ElMessage.success(`已导航到 ${resourceCode}`)
    },
  },
}))

watch(dark, (enabled) => globalThis.document.documentElement.classList.toggle('dark', enabled), {
  immediate: true,
})

onBeforeUnmount(() => localAdapter.dispose())

function setControlRadius(value: unknown): void {
  const next = parseDesignerRadiusInput(value)
  if (next === undefined) return
  document.value = {
    ...document.value,
    appearance: { ...document.value.appearance, controlRadius: next },
  }
}

function showMessage(message: string): void {
  ElMessage.success(message)
}

function handleSubmit(projection: DesignerSubmissionProjection): void {
  console.info(projection)
  showMessage(`宿主已收到提交投影，排除 ${projection.excludedFieldIds.length} 个字段`)
}

function handlePrint(request?: { templateCode?: string }): void {
  showMessage(
    request?.templateCode ? `已请求打印模板 ${request.templateCode}` : '已请求打印当前表单',
  )
}

function buildDesignerCatalogs(
  scenario: CatalogScenario,
  formDocument: DesignerDocument,
): FormDesignerCatalogs {
  const bpmCatalogs = buildBpmCatalogs(formDocument)
  if (scenario === 'NONE') return bpmCatalogs
  const components = resolveDesignerCatalogComponents().components.map((item) => {
    if (item.componentType === 'scan-code') {
      return {
        componentType: 'scan-code',
        availability: 'CONDITIONAL' as const,
        unavailableReason: '需要 BarcodeDetector 支持',
      }
    }
    if (item.componentType === 'ocr') {
      return {
        componentType: 'ocr',
        availability: 'UNAVAILABLE' as const,
        unavailableReason: '当前目录未开放 OCR',
      }
    }
    return {
      componentType: item.componentType,
      availability: item.availability,
      unavailableReason: item.unavailableReason || undefined,
    }
  })
  if (scenario === 'CAPABILITIES') {
    return { ...bpmCatalogs, components, capabilities: { scan: false } }
  }
  return { ...bpmCatalogs, components }
}

function buildBpmCatalogs(formDocument: DesignerDocument): FormDesignerCatalogs {
  const subject = formDocument.dataSchema.fields.find((field) => field.label === '申请主题')
  const draft = createEmptyDesignerDocument('playground-layout-template')
  const group = createNodeFromComponent(draft, 'group', {
    configuration: { title: '套用后的分组' },
  })
  const templateTitle = createNodeFromComponent(draft, 'text', { label: '申请主题' })
  if (group?.nodeType === 'CONTAINER' && templateTitle) {
    group.slots[0]?.children.push(templateTitle)
  }
  return {
    optionSources: [
      {
        code: 'employees',
        name: '员工名册',
        provider: 'local',
        sourceId: 'employees',
        sourceRevision: 1,
      },
      {
        code: 'expense_items',
        name: '费用科目',
        provider: 'local',
        sourceId: 'expense_items',
        sourceRevision: 1,
      },
      { code: 'user', name: '人员目录', provider: 'local' },
      {
        code: 'office_supplies',
        name: '办公用品',
        provider: 'local',
        sourceId: 'office_supplies',
      },
      {
        code: 'purchase_process',
        name: '采购申请流程',
        provider: 'local',
        sourceId: 'purchase_process',
      },
      {
        code: 'materials',
        name: '仓库物料',
        provider: 'local',
        sourceId: 'materials',
      },
      {
        code: 'org_nodes',
        name: '组织节点',
        provider: 'local',
        sourceId: 'org_nodes',
      },
    ],
    resources: [
      {
        code: 'vendor_form',
        name: '供应商档案',
        kind: 'FORM',
        referencedCodes: [],
      },
      {
        code: 'asset_form',
        name: '资产台账',
        kind: 'FORM',
        referencedCodes: [],
      },
      {
        code: 'published_forms',
        name: '任意已发布表单（两段选择）',
        kind: 'FORM',
        referencedCodes: [],
      },
      {
        code: 'purchase_process',
        name: '采购申请流程',
        kind: 'PROCESS',
      },
      {
        code: 'help_center',
        name: '帮助中心',
        kind: 'IFRAME',
      },
      {
        code: 'dept_tree',
        name: '部门树',
      },
    ],
    layoutTemplates: [
      {
        code: 'bpm_section',
        name: 'BPM 分组示例',
        fragment: group ? [group] : [],
        fieldKeys:
          templateTitle?.nodeType === 'FIELD' && subject
            ? { [templateTitle.fieldId]: subject.key }
            : {},
      },
    ],
    printTemplates: [{ code: 'expense_print', name: '费用申请打印单' }],
    hostActions: [
      { code: 'archive_record', name: '归档当前申请' },
      { code: 'disabled_action', name: '已停用动作', enabled: false },
    ],
  }
}

function buildFieldRuntimePolicy(
  formDocument: DesignerDocument,
  scenario: PolicyScenario,
): FormFieldRuntimePolicyMap | undefined {
  if (scenario === 'SCHEMA') return undefined
  if (scenario === 'EMPTY') return {}
  const rootCode = formDocument.dataSchema.rootEntity.code
  const rootFields = formDocument.dataSchema.fields.filter((field) => field.entityCode === rootCode)
  if (scenario === 'PARTIAL_EDITABLE') {
    const first = rootFields[0]
    return first ? { [first.id]: { accessLevel: 'READ_ONLY' } } : {}
  }
  if (scenario === 'HOST_REQUIRED') {
    const target = rootFields.find((field) => field.required !== true) ?? rootFields[0]
    return Object.fromEntries(
      formDocument.dataSchema.fields.map((field) => [
        field.id,
        field.id === target?.id
          ? { accessLevel: 'EDITABLE' as const, required: true }
          : { accessLevel: 'EDITABLE' as const },
      ]),
    )
  }
  return Object.fromEntries(
    formDocument.dataSchema.fields.map((field) => {
      if (scenario === 'ALL_EDITABLE') return [field.id, { accessLevel: 'EDITABLE' as const }]
      if (field.componentType === 'file') return [field.id, { accessLevel: 'READ_ONLY' as const }]
      if (field.entityCode !== rootCode) {
        const siblingIndex = formDocument.dataSchema.fields
          .filter((item) => item.entityCode === field.entityCode)
          .findIndex((item) => item.id === field.id)
        return [
          field.id,
          { accessLevel: siblingIndex === 0 ? ('READ_ONLY' as const) : ('EDITABLE' as const) },
        ]
      }
      const index = rootFields.findIndex((item) => item.id === field.id)
      if (index === 1) return [field.id, { accessLevel: 'READ_ONLY' as const }]
      if (index === 2) return [field.id, { accessLevel: 'HIDDEN' as const }]
      return [field.id, { accessLevel: 'EDITABLE' as const }]
    }),
  )
}

function appendCaptureDemoFields(document: DesignerDocument): void {
  const recognizedName = createNodeFromComponent(document, 'text', { label: '识别姓名' })
  const recognizedAmount = createNodeFromComponent(document, 'text', { label: '识别金额' })
  const locationAddress = createNodeFromComponent(document, 'text', { label: '定位地址' })
  const locationRegion = createNodeFromComponent(document, 'text', { label: '定位省市区' })
  const inlineSignature = createNodeFromComponent(document, 'signature', { label: '内联签名' })
  const assetSignature = createNodeFromComponent(document, 'signature', {
    label: '文件签名',
    configuration: { storageMode: 'ASSET' },
  })
  const combinedOpinion = createNodeFromComponent(document, 'opinion', {
    label: '审批意见',
    configuration: { mode: 'COMBINED' },
  })
  const location = createNodeFromComponent(document, 'position', {
    label: '现场定位',
    configuration: {
      allowManualPick: true,
      showCoordinates: true,
      fieldMappings: [
        { sourceKey: 'address', targetFieldId: layoutFieldId(locationAddress) },
        { sourceKey: 'province', targetFieldId: layoutFieldId(locationRegion) },
      ].filter((item) => item.targetFieldId),
    },
  })
  const ocr = createNodeFromComponent(document, 'ocr', {
    label: '票据识别',
    configuration: {
      retainOriginal: true,
      resultKeys: [
        { key: 'name', name: '姓名' },
        { key: 'amount', name: '金额' },
      ],
      fieldMappings: [
        { sourceKey: 'name', targetFieldId: layoutFieldId(recognizedName) },
        { sourceKey: 'amount', targetFieldId: layoutFieldId(recognizedAmount) },
      ].filter((item) => item.targetFieldId),
    },
  })
  for (const node of [
    recognizedName,
    recognizedAmount,
    locationAddress,
    locationRegion,
    inlineSignature,
    assetSignature,
    combinedOpinion,
    location,
    ocr,
  ]) {
    if (node) document.uiSchema.root.push(node)
  }
}

function layoutFieldId(node: DesignerLayoutNode | undefined): string {
  return node?.nodeType === 'FIELD' ? node.fieldId : ''
}

function appendBpmDemoFields(document: DesignerDocument): void {
  const deptKeyword = createNodeFromComponent(document, 'text', {
    label: '员工部门关键字',
    configuration: { placeholder: '用于过滤员工选择' },
  })
  const employeeName = createNodeFromComponent(document, 'text', { label: '选中员工姓名' })
  const orderName = createNodeFromComponent(document, 'text', { label: '选中费用科目' })
  const vendorName = createNodeFromComponent(document, 'text', { label: '选中供应商' })
  const processTitle = createNodeFromComponent(document, 'text', { label: '选中流程标题' })
  const extraNote = createNodeFromComponent(document, 'textarea', {
    label: '补充说明',
    configuration: { rows: 3 },
  })
  const showExtra = createNodeFromComponent(document, 'switch', { label: '显示补充页' })
  const employeePicker = createNodeFromComponent(document, 'data-dialog', {
    label: '分页 + 左树 · 员工',
    configuration: {
      buttonText: '选择员工',
      picker: {
        source: { code: 'employees', provider: 'local', sourceId: 'employees', sourceRevision: 1 },
        conditions: [
          {
            id: 'emp-dept-like',
            column: 'dept',
            dataType: 'STRING',
            comparator: 'LIKE',
            valueSource: { type: 'FIELD', fieldId: layoutFieldId(deptKeyword) },
          },
        ],
        returnMappings: [
          { sourceColumn: 'empNo', targetFieldId: '', role: 'PRIMARY_KEY' },
          {
            sourceColumn: 'name',
            targetFieldId: layoutFieldId(employeeName),
            role: 'DISPLAY_NAME',
          },
        ],
      },
    },
  })
  const orderPicker = createNodeFromComponent(document, 'custom-data', {
    label: '树形 · 费用科目',
    configuration: {
      buttonText: '选择科目',
      picker: {
        source: { code: 'expense_items', provider: 'local', sourceId: 'expense_items' },
        conditions: [],
        returnMappings: [
          { sourceColumn: 'code', targetFieldId: '', role: 'PRIMARY_KEY' },
          { sourceColumn: 'name', targetFieldId: layoutFieldId(orderName), role: 'DISPLAY_NAME' },
        ],
      },
    },
  })
  const supplyPicker = createNodeFromComponent(document, 'data-dialog', {
    label: '不分页 + 左树 · 办公用品',
    configuration: {
      buttonText: '选择用品',
      picker: {
        source: { code: 'office_supplies', provider: 'local', sourceId: 'office_supplies' },
        conditions: [],
        returnMappings: [
          { sourceColumn: 'sku', targetFieldId: '', role: 'PRIMARY_KEY' },
          { sourceColumn: 'name', targetFieldId: '', role: 'DISPLAY_NAME' },
        ],
      },
    },
  })
  const userPicker = createNodeFromComponent(document, 'user', {
    label: '不分页列表 · 经办人',
    configuration: {
      buttonText: '选择经办人',
      picker: {
        source: { code: 'user' },
        conditions: [],
        returnMappings: [
          { sourceColumn: 'id', targetFieldId: '', role: 'PRIMARY_KEY' },
          { sourceColumn: 'label', targetFieldId: '', role: 'DISPLAY_NAME' },
        ],
      },
    },
  })
  const rolePicker = createNodeFromComponent(document, 'role', {
    label: '目录兼容 · 通知角色',
    configuration: { buttonText: '选择角色', selectionMode: 'MULTIPLE', maxSelections: 3 },
  })
  const materialPicker = createNodeFromComponent(document, 'data-dialog', {
    label: '树形 + 左树 · 物料',
    configuration: {
      buttonText: '选择物料',
      picker: {
        source: { code: 'materials', provider: 'local', sourceId: 'materials' },
        conditions: [],
        returnMappings: [
          { sourceColumn: 'code', targetFieldId: '', role: 'PRIMARY_KEY' },
          { sourceColumn: 'name', targetFieldId: '', role: 'DISPLAY_NAME' },
        ],
      },
    },
  })
  const orgPicker = createNodeFromComponent(document, 'organization', {
    label: '树形懒加载 · 组织',
    configuration: {
      buttonText: '选择组织',
      picker: {
        source: { code: 'org_nodes' },
        conditions: [],
        returnMappings: [
          { sourceColumn: 'id', targetFieldId: '', role: 'PRIMARY_KEY' },
          { sourceColumn: 'name', targetFieldId: '', role: 'DISPLAY_NAME' },
        ],
      },
    },
  })
  const formReference = createNodeFromComponent(document, 'form-reference', {
    label: '已绑定引用 · 供应商',
    configuration: {
      buttonText: '选择表单记录',
      lookup: {
        source: { code: 'vendor_form' },
        conditions: [],
        returnMappings: [
          { sourceColumn: 'vendorNo', targetFieldId: '', role: 'PRIMARY_KEY' },
          { sourceColumn: 'name', targetFieldId: layoutFieldId(vendorName), role: 'DISPLAY_NAME' },
        ],
      },
    },
  })
  const publishedFormReference = createNodeFromComponent(document, 'form-reference', {
    label: '两段引用 · 已发布表单',
    configuration: {
      buttonText: '先选表单再选记录',
      lookup: { source: { code: 'published_forms' }, conditions: [], returnMappings: [] },
    },
  })
  const processReference = createNodeFromComponent(document, 'process-reference', {
    label: '分页列表 · 采购申请',
    configuration: {
      buttonText: '选择流程实例',
      lookup: {
        source: { code: 'purchase_process' },
        conditions: [],
        returnMappings: [
          { sourceColumn: 'instanceNo', targetFieldId: '', role: 'PRIMARY_KEY' },
          {
            sourceColumn: 'title',
            targetFieldId: layoutFieldId(processTitle),
            role: 'DISPLAY_NAME',
          },
        ],
      },
    },
  })
  const hostButton = createNodeFromComponent(document, 'button', {
    configuration: { text: '归档当前申请', buttonType: 'primary' },
  })
  const iframe = createNodeFromComponent(document, 'iframe', {
    configuration: {
      title: '帮助中心',
      resourceCode: 'help_center',
      height: 280,
      allowForms: true,
      allowPopups: false,
      allowScripts: false,
    },
  })
  const legacyIframe = createNodeFromComponent(document, 'iframe', {
    configuration: {
      title: '历史自由地址',
      url: 'https://example.org/legacy',
      height: 200,
    },
  })
  const tabs = createNodeFromComponent(document, 'tabs', {
    configuration: { tabs: ['基础信息', '补充页'] },
  })
  const pickerGroup = createNodeFromComponent(document, 'group', {
    configuration: { title: '数据选择器形态', columns: 1 },
  })
  const pickerNodes = [
    deptKeyword,
    employeePicker,
    employeeName,
    processReference,
    processTitle,
    userPicker,
    supplyPicker,
    orderPicker,
    orderName,
    materialPicker,
    orgPicker,
    formReference,
    vendorName,
    publishedFormReference,
    rolePicker,
  ]
  if (pickerGroup?.nodeType === 'CONTAINER') {
    for (const node of pickerNodes) {
      if (node) pickerGroup.slots[0]?.children.push(node)
    }
    document.uiSchema.root.push(pickerGroup)
  } else {
    for (const node of pickerNodes) {
      if (node) document.uiSchema.root.push(node)
    }
  }
  if (showExtra) document.uiSchema.root.push(showExtra)
  if (tabs?.nodeType === 'CONTAINER') {
    const first = tabs.slots[0]
    const second = tabs.slots[1]
    if (first && extraNote) first.children.push(extraNote)
    if (second) {
      const extraField = createNodeFromComponent(document, 'text', {
        label: '仅补充页可见',
        configuration: { placeholder: '隐藏页签时不校验、不提交' },
      })
      if (extraField?.nodeType === 'FIELD') {
        const field = document.dataSchema.fields.find((item) => item.id === extraField.fieldId)
        if (field) field.required = true
        second.children.push(extraField)
      }
      if (showExtra?.nodeType === 'FIELD') {
        second.behavior = {
          stateRules: [
            {
              id: 'playground-tab-extra',
              target: 'VISIBLE',
              valueWhenTrue: true,
              valueWhenFalse: false,
              condition: {
                kind: 'CALL',
                function: 'EQ',
                arguments: [
                  { kind: 'FIELD', fieldId: showExtra.fieldId, scope: 'ROOT' },
                  { kind: 'LITERAL', value: true },
                ],
              },
            },
          ],
        }
      }
    }
    document.uiSchema.root.push(tabs)
  }
  if (iframe) document.uiSchema.root.push(iframe)
  if (legacyIframe) document.uiSchema.root.push(legacyIframe)
  if (hostButton) {
    document.uiSchema.root.push(hostButton)
    document.eventFlows.push({
      id: 'playground_host_action_flow',
      code: 'playground_host_action',
      name: '演示宿主动作',
      trigger: { scope: 'COMPONENT', event: 'CLICK', nodeId: hostButton.id },
      enabled: true,
      steps: [
        {
          id: 'playground_host_action_step',
          stepType: 'ACTION',
          name: '归档',
          actionType: 'HOST_ACTION',
          configuration: { actionCode: 'archive_record' },
          guardFailure: 'SKIP',
          onError: 'STOP',
        },
      ],
    })
  }
}

function createPlaygroundDocument(): DesignerDocument {
  const value = createDemoDesignerDocument('dx-form-playground')
  value.name = 'Form Gen 独立组件示例'
  value.dataSchema.source = {
    provider: 'dx-bpm',
    sourceId:
      'expense-application-master-data-model-very-long-identity-for-narrow-inspector-2026-candidate',
    sourceRevision: 17,
  }
  const scanCode = createNodeFromComponent(value, 'scan-code', {
    label: '资产扫码',
    configuration: { allowManualInput: true },
  })
  if (scanCode) value.uiSchema.root.push(scanCode)
  appendCaptureDemoFields(value)
  appendBpmDemoFields(value)
  value.actionBar.buttons = value.actionBar.buttons.map((button) =>
    button.action === 'PRINT'
      ? { ...button, enabled: true, templateCode: 'expense_print' }
      : button,
  )
  const typeField = value.dataSchema.fields.find((field) => field.label === '申请类型')
  const noteField = value.dataSchema.fields.find((field) => field.label === '申请说明')
  if (noteField) noteField.required = true
  const noteIndex = value.uiSchema.root.findIndex(
    (node) => node.nodeType === 'FIELD' && node.fieldId === noteField?.id,
  )
  const group = createNodeFromComponent(value, 'group', {
    configuration: { title: '申请说明（选择类型后显示）' },
  })
  if (group?.nodeType === 'CONTAINER' && noteIndex >= 0) {
    const [noteNode] = value.uiSchema.root.splice(noteIndex, 1)
    if (noteNode) group.slots[0]?.children.push(noteNode)
    if (typeField) {
      group.behavior = {
        stateRules: [
          {
            id: 'playground-note-visible',
            target: 'VISIBLE',
            valueWhenTrue: true,
            valueWhenFalse: false,
            condition: {
              kind: 'CALL',
              function: 'NOT_EMPTY',
              arguments: [{ kind: 'FIELD', fieldId: typeField.id, scope: 'ROOT' }],
            },
          },
        ],
      }
    }
    value.uiSchema.root.splice(noteIndex, 0, group)
  }
  const subtable = createNodeFromComponent(value, 'row-subtable', {
    label: '费用明细',
    configuration: { allowCreate: true, allowCopy: true, allowDelete: true, showIndex: true },
  })
  if (subtable?.nodeType === 'CONTAINER') {
    const relationCode =
      typeof subtable.configuration.relationCode === 'string'
        ? subtable.configuration.relationCode
        : ''
    const entityCode = value.dataSchema.relations.find((relation) => relation.code === relationCode)
      ?.childEntity.code
    const itemName = createNodeFromComponent(value, 'text', {
      label: '费用项目',
      entityCode,
      configuration: { placeholder: '请输入费用项目' },
    })
    const itemAmount = createNodeFromComponent(value, 'number', {
      label: '金额',
      entityCode,
      configuration: { precision: 2, currencyPrefix: '¥' },
    })
    if (itemName) subtable.slots[0]?.children.push(itemName)
    if (itemAmount) subtable.slots[0]?.children.push(itemAmount)
    value.uiSchema.root.push(subtable)
  }
  const dialog = createDesignerOverlayModule(value, 'DIALOG')
  dialog.name = '费用明细'
  dialog.width = 760
  const dialogText = createNodeFromComponent(value, 'text', {
    label: '费用用途',
    configuration: { placeholder: '请输入费用用途' },
  })
  const dialogFile = createNodeFromComponent(value, 'file', {
    label: '费用凭证',
    configuration: { maxCount: 5, maxSizeMb: 20, assetPolicyRef: 'GENERAL' },
  })
  if (dialogText) dialog.root.push(dialogText)
  if (dialogFile) dialog.root.push(dialogFile)
  value.uiSchema.overlays.push(dialog)

  const drawer = createDesignerOverlayModule(value, 'DRAWER')
  drawer.name = '申请说明'
  drawer.width = 520
  const drawerText = createNodeFromComponent(value, 'textarea', {
    label: '详细说明',
    configuration: { rows: 8, maxLength: 2000 },
  })
  if (drawerText) drawer.root.push(drawerText)
  value.uiSchema.overlays.push(drawer)
  return value
}
</script>
