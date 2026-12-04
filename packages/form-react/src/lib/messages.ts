/** `@daxiangme/form-react` 全部可由宿主覆盖的界面文案表。 */
export interface FormReactMessages {
  /** 通用确定按钮。 */
  confirm: string
  /** 通用取消按钮。 */
  cancel: string
  /** 通用关闭按钮。 */
  close: string
  /** 通用保存按钮。 */
  save: string
  /** 通用重置按钮。 */
  reset: string
  /** 通用提交按钮。 */
  submit: string
  /** 通用新增按钮。 */
  add: string
  /** 通用编辑按钮。 */
  edit: string
  /** 通用复制按钮。 */
  copy: string
  /** 通用删除按钮。 */
  delete: string
  /** 通用更多菜单按钮。 */
  more: string
  /** 通用重试按钮。 */
  retry: string
  /** 通用清空按钮。 */
  clear: string
  /** 通用清空筛选按钮。 */
  clearFilters: string
  /** 通用查询按钮。 */
  query: string
  /** 通用全部选项。 */
  all: string
  /** 通用搜索输入框占位。 */
  searchPlaceholder: string
  /** 空值占位符号。 */
  emptyValue: string
  /** 无数据默认文案。 */
  emptyData: string
  /** 有筛选无匹配文案。 */
  emptyFiltered: string
  /** 加载失败标题。 */
  loadFailed: string
  /** 表单初始化失败默认提示。 */
  initFailed: string
  /** 能力不可用后缀。 */
  unavailableSuffix: string
  /** 未提供 Adapter 默认原因。 */
  adapterMissingReason: string
  /** 组件暂不可用默认原因。 */
  componentUnavailableReason: string
  /** 缺少 React 渲染实现原因。 */
  rendererMissingReason: string
  /** 行子表总条数文案，支持 `{count}`。 */
  totalRows: string
  /** 已选数量文案，支持 `{count}`。 */
  selectedCount: string
  /** 分页每页条数后缀。 */
  pageSizeSuffix: string
  /** 上一页无障碍名称。 */
  prevPage: string
  /** 下一页无障碍名称。 */
  nextPage: string
  /** 确认删除标题。 */
  confirmDeleteTitle: string
  /** 确认解除关联标题。 */
  confirmUnlinkTitle: string
  /** 确认删除说明。 */
  confirmDeleteDescription: string
  /** 解除关联按钮。 */
  unlink: string
  /** 关联已有记录按钮。 */
  linkExisting: string
  /** 已关联状态标签。 */
  linkedTag: string
  /** 加载数据按钮。 */
  loadData: string
  /** 加载更多按钮。 */
  loadMore: string
  /** 弹层编辑按钮。 */
  dialogEdit: string
  /** 操作列标题。 */
  actionsColumn: string
  /** 名称列标题。 */
  nameColumn: string
  /** 标识列标题。 */
  idColumn: string
  /** 块子表新增一项按钮。 */
  addBlockItem: string
  /** 行子表新增一行按钮。 */
  addTableRow: string
  /** 块子表项标题，支持 `{index}`。 */
  blockItemTitle: string
  /** 子表弹层编辑标题，支持 `{title}`。 */
  subtableEditTitle: string
  /** 块子表默认标题。 */
  defaultBlockSubtableTitle: string
  /** 行子表默认标题。 */
  defaultRowSubtableTitle: string
  /** 撤销按钮。 */
  undo: string
  /** 重做按钮。 */
  redo: string
  /** 诊断按钮。 */
  diagnostics: string
  /** 组件库面板标题。 */
  paletteTitle: string
  /** 属性检查器标题。 */
  inspectorTitle: string
  /** 画布空态提示。 */
  canvasEmpty: string
  /** 画布空态键盘辅助提示。 */
  canvasEmptyHint: string
  /** 未选中节点属性提示。 */
  inspectorEmpty: string
  /** 预览按钮。 */
  preview: string
  /** 桌面设备。 */
  desktop: string
  /** 移动设备。 */
  mobile: string
  /** 未保存提示。 */
  unsaved: string
  /** 未命名表单默认名。 */
  unnamedForm: string
  /** 布尔“是”。 */
  yes: string
  /** 布尔“否”。 */
  no: string
  /** 开关“开启”。 */
  switchOn: string
  /** 开关“关闭”。 */
  switchOff: string
  /** 评分分值模板，支持 `{score}`。 */
  rateScore: string
  /** 通用下载无障碍标签，支持 `{name}`。 */
  downloadLabel: string
  /** 通用删除无障碍标签，支持 `{name}`。 */
  deleteLabel: string
  /** 通用移除无障碍标签，支持 `{name}`。 */
  removeLabel: string
  /** 默认输入占位，支持 `{label}`。 */
  inputPlaceholder: string
  /** 默认选择占位，支持 `{label}`。 */
  selectPlaceholder: string
  /** 通用请选择占位。 */
  pleaseSelect: string
  /** 下拉清空选项。 */
  clearSelectionOption: string
  /** 无可选项提示。 */
  noOptions: string
  /** 日期范围分隔符默认值。 */
  rangeSeparator: string
  /** 选择日期占位。 */
  selectDatePlaceholder: string
  /** 选择日期时间占位。 */
  selectDateTimePlaceholder: string
  /** 选择日期范围占位。 */
  selectDateRangePlaceholder: string
  /** 选择多日期占位。 */
  selectMultipleDatesPlaceholder: string
  /** 多日期摘要模板，支持 `{preview}`、`{count}`。 */
  multipleDatesSummary: string
  /** 日期快捷项：今天。 */
  shortcutToday: string
  /** 日期快捷项：近 7 天。 */
  shortcutLast7Days: string
  /** 日期快捷项：近 30 天。 */
  shortcutLast30Days: string
  /** 表格全选当前页无障碍标签。 */
  selectAllCurrentPage: string
  /** 表格选择行无障碍标签，支持 `{index}`。 */
  selectRowLabel: string
  /** 流水号默认占位。 */
  serialNumberAutoGenerate: string
  /** 二维码标签。 */
  qrCode: string
  /** 条形码标签。 */
  barcode: string
  /** 审批意见占位。 */
  opinionPlaceholder: string
  /** 默认步骤名称模板，支持 `{index}`。 */
  defaultStepLabel: string
  /** 当前步骤提示模板，支持 `{label}`。 */
  currentStepSummary: string
  /** 动态选择能力名。 */
  dynamicOptionCapability: string
  /** 动态选择端口缺失原因。 */
  dynamicOptionMissingReason: string
  /** 动态选项加载失败默认消息。 */
  dynamicOptionLoadFailed: string
  /** 日期范围计算失败默认消息。 */
  dateRangeCalcFailed: string
  /** 扫码能力名与按钮文字。 */
  scanCode: string
  /** 扫码端口缺失原因。 */
  scanMissingReason: string
  /** 扫码输入占位。 */
  scanPlaceholder: string
  /** 扫码失败默认消息。 */
  scanFailed: string
  /** OCR 识别能力名。 */
  ocrCapability: string
  /** OCR 端口缺失原因。 */
  ocrMissingReason: string
  /** OCR 识别失败默认消息。 */
  ocrFailed: string
  /** OCR 上传按钮文字。 */
  ocrUploadButton: string
  /** 定位能力名与按钮文字。 */
  location: string
  /** 定位端口缺失原因。 */
  locationMissingReason: string
  /** 定位输入占位。 */
  locationPlaceholder: string
  /** 获取定位失败默认消息。 */
  locationFailed: string
  /** 地区选择能力名。 */
  regionCapability: string
  /** 地区端口缺失原因。 */
  regionMissingReason: string
  /** 自定义 JSON 输入占位。 */
  customJsonPlaceholder: string
  /** 文件上传能力名。 */
  fileUploadCapability: string
  /** 文件上传端口缺失原因。 */
  assetMissingReason: string
  /** 已保存文件数量摘要，支持 `{count}`。 */
  savedAssetsSummary: string
  /** 文件解析失败默认消息。 */
  assetResolveFailed: string
  /** 文件下载失败默认消息。 */
  assetDownloadFailed: string
  /** 上传失败默认消息。 */
  uploadFailed: string
  /** 上传并发超限提示。 */
  uploadConcurrencyLimit: string
  /** 上传数量超限提示，支持 `{maxCount}`。 */
  uploadMaxCountError: string
  /** 上传大小超限提示，支持 `{maxSizeMb}`。 */
  uploadMaxSizeError: string
  /** 上传类型不支持提示，支持 `{accept}`。 */
  uploadAcceptError: string
  /** 拖拽上传主提示。 */
  uploadDragPrompt: string
  /** 拖拽上传限制说明，支持 `{maxCount}`、`{maxSizeMb}`。 */
  uploadDragHint: string
  /** 选择文件按钮。 */
  chooseFiles: string
  /** 文件上传计数与限制，支持 `{current}`、`{maxCount}`、`{maxSizeMb}`。 */
  uploadQuotaHint: string
  /** 默认文件名称，支持 `{index}`。 */
  defaultFileName: string
  /** 上传中状态。 */
  uploading: string
  /** 选择按钮默认文字，支持 `{label}`。 */
  chooseLabel: string
  /** 选择定义默认标题。 */
  chooseDefinitionTitle: string
  /** 选择数据默认标题。 */
  chooseDataTitle: string
  /** 左侧树默认标题。 */
  categoryTitle: string
  /** 候选列表默认无障碍标签。 */
  candidateListAriaLabel: string
  /** 超过最大选择数提示，支持 `{max}`。 */
  maxSelectionsExceeded: string
  /** 选择器 Provider 缺失原因。 */
  pickerMissingReason: string
  /** 引用定义加载失败默认消息。 */
  definitionLoadFailed: string
  /** 引用记录加载失败默认消息。 */
  referenceRecordsLoadFailed: string
  /** 手写签名默认标题。 */
  signatureTitle: string
  /** 手写签名资产模式能力名。 */
  signatureAssetCapability: string
  /** 手写签名资产端口缺失原因。 */
  signatureAssetMissingReason: string
  /** 签名导出失败提示。 */
  signatureExportFailed: string
  /** 签名上传失败提示。 */
  signatureUploadFailed: string
  /** 个人签名端口缺失提示。 */
  personalSignatureMissing: string
  /** 个人签名加载失败提示。 */
  personalSignatureFailed: string
  /** 重新签名按钮。 */
  resignButton: string
  /** 点击签名按钮。 */
  signButton: string
  /** 使用个人签名按钮。 */
  usePersonalSignature: string
  /** 已签署提示，支持 `{value}`。 */
  signedSummary: string
  /** 签名画板引导文案。 */
  signatureCanvasHint: string
  /** 默认标题元素文本。 */
  defaultHeadingText: string
  /** 默认提示元素标题。 */
  defaultAlertTitle: string
  /** 默认按钮元素文本。 */
  defaultButtonText: string
  /** 验证码能力名。 */
  captchaCapability: string
  /** 验证码不可用原因。 */
  captchaUnavailableReason: string
  /** 默认分组标题。 */
  defaultGroupTitle: string
  /** 默认内嵌页面标题。 */
  defaultIframeTitle: string
  /** 内嵌页面未配置资源编码原因。 */
  iframeMissingCodeReason: string
  /** 内嵌页面未配置端口原因。 */
  iframeMissingAdapterReason: string
  /** 内嵌页面未解析到地址原因。 */
  iframeEmptyUrlReason: string
  /** 内嵌页面解析失败默认消息。 */
  iframeResolveFailed: string
  /** 设计器视口：自适应。 */
  viewportFit: string
  /** 设计器视口：桌面模板，支持 `{width}`。 */
  viewportDesktop: string
  /** 设计器视口：移动模板，支持 `{width}`。 */
  viewportMobile: string
  /** 切换栅格参考线提示。 */
  toggleGrid: string
  /** 左侧大纲与模块标签页。 */
  outlineAndModulesTab: string
  /** 运行预览弹窗标题，支持 `{name}`。 */
  runtimePreviewTitle: string
  /** 运行模式：新增。 */
  modeCreate: string
  /** 运行模式：编辑。 */
  modeEdit: string
  /** 运行模式：只读。 */
  modeReadOnly: string
  /** 运行模式：详情。 */
  modeDetail: string
  /** 组件区搜索占位，支持 `{title}`。 */
  paletteSearchPlaceholder: string
  /** 组件区无匹配提示。 */
  paletteNoMatch: string
  /** 组件区不可用角标。 */
  badgeUnavailable: string
  /** 组件区需适配角标。 */
  badgeConditional: string
  /** 组件分组：布局与容器。 */
  groupLayout: string
  /** 组件分组：基础字段。 */
  groupBasic: string
  /** 组件分组：高级字段。 */
  groupAdvanced: string
  /** 组件分组：动态与业务选择。 */
  groupDynamic: string
  /** 组件分组：子表与明细。 */
  groupSubtable: string
  /** 组件分组：辅助元素。 */
  groupAuxiliary: string
  /** 画布拖动排序无障碍标签，支持 `{name}`。 */
  canvasDragSortLabel: string
  /** 上移按钮无障碍标签。 */
  moveUp: string
  /** 下移按钮无障碍标签。 */
  moveDown: string
  /** 复制节点无障碍标签。 */
  duplicateNode: string
  /** 删除节点无障碍标签。 */
  deleteNode: string
  /** 画布内嵌页面占位，支持 `{code}`。 */
  canvasIframePlaceholder: string
  /** 未配置文本。 */
  unconfigured: string
  /** 画布默认分组容器名。 */
  canvasGroupContainer: string
  /** 画布拖放槽位提示。 */
  dropZoneHint: string
  /** 大纲：表单视图与弹层模块标题。 */
  outlineViewsTitle: string
  /** 新建弹窗模块提示。 */
  createDialogModuleTitle: string
  /** 新建弹窗按钮文案。 */
  createDialogModuleShort: string
  /** 新建抽屉模块提示。 */
  createDrawerModuleTitle: string
  /** 新建抽屉按钮文案。 */
  createDrawerModuleShort: string
  /** 主表单视图名称。 */
  mainFormView: string
  /** 节点大纲标题。 */
  outlineTreeTitle: string
  /** 节点大纲空态。 */
  outlineEmpty: string
  /** 诊断无问题提示。 */
  diagnosticsEmpty: string
  /** 诊断严重级别：错误。 */
  severityError: string
  /** 诊断严重级别：警告。 */
  severityWarning: string
  /** 属性检查器：表单设置页签。 */
  inspectorFormTab: string
  /** 属性检查器：字段标题。 */
  inspectorFieldLabel: string
  /** 属性检查器：字段编码。 */
  inspectorFieldKey: string
  /** 属性检查器：帮助提示。 */
  inspectorHelpText: string
  /** 属性检查器：帮助提示占位。 */
  inspectorHelpTextPlaceholder: string
  /** 属性检查器：桌面栅格。 */
  inspectorPcSpan: string
  /** 属性检查器：移动栅格。 */
  inspectorMobileSpan: string
  /** 属性检查器：必填。 */
  inspectorRequired: string
  /** 属性检查器：默认只读。 */
  inspectorReadonly: string
  /** 属性检查器：默认隐藏。 */
  inspectorHidden: string
  /** 属性检查器：组件属性分组标题。 */
  inspectorComponentProps: string
  /** 属性检查器：表单名称。 */
  inspectorFormName: string
  /** 属性检查器：表单说明。 */
  inspectorFormDescription: string
  /** 属性检查器：标签位置。 */
  inspectorLabelPosition: string
  /** 标签位置：顶部。 */
  labelPositionTop: string
  /** 标签位置：左侧。 */
  labelPositionLeft: string
  /** 标签位置：右侧。 */
  labelPositionRight: string
  /** 属性检查器：容器样式。 */
  inspectorContainerStyle: string
  /** 容器样式：边框。 */
  surfaceBordered: string
  /** 容器样式：阴影。 */
  surfaceShadow: string
  /** 容器样式：无。 */
  surfaceNone: string
  /** 属性检查器：全局圆角。 */
  inspectorGlobalRadius: string
  /** 选项编辑器：默认新选项名称，支持 `{index}`。 */
  defaultOptionLabel: string
  /** 选项编辑器：添加按钮。 */
  addOption: string
  /** 选项编辑器：拖动柄无障碍标签，支持 `{label}`。 */
  reorderOptionLabel: string
  /** 选项编辑器：显示名占位。 */
  optionLabelPlaceholder: string
  /** 选项编辑器：取值占位。 */
  optionValuePlaceholder: string
  /** 选项编辑器：键盘排序提示。 */
  optionReorderHint: string
  /** 校验规则：分组标题。 */
  validationRulesTitle: string
  /** 校验规则：默认规则名，支持 `{index}`。 */
  defaultRuleName: string
  /** 校验规则：添加规则按钮。 */
  addRule: string
  /** 校验规则：无规则提示。 */
  noValidationRules: string
  /** 校验规则类型：长度范围。 */
  ruleTypeLength: string
  /** 校验规则类型：数值范围。 */
  ruleTypeRange: string
  /** 校验规则类型：格式。 */
  ruleTypeFormat: string
  /** 校验规则类型：正则。 */
  ruleTypeRegex: string
  /** 校验规则类型：日期范围。 */
  ruleTypeDate: string
  /** 校验规则：删除规则无障碍标签。 */
  deleteRule: string
  /** 校验规则：自定义错误提示占位。 */
  ruleMessagePlaceholder: string
}

/** 默认简体中文文案。 */
export const DEFAULT_FORM_REACT_MESSAGES: Readonly<FormReactMessages> = Object.freeze({
  confirm: '确定',
  cancel: '取消',
  close: '关闭',
  save: '保存',
  reset: '重置',
  submit: '提交',
  add: '新增',
  edit: '编辑',
  copy: '复制',
  delete: '删除',
  more: '更多',
  retry: '重试',
  clear: '清空',
  clearFilters: '清空筛选',
  query: '查询',
  all: '全部',
  searchPlaceholder: '输入关键词后按回车查询',
  emptyValue: '-',
  emptyData: '暂无记录',
  emptyFiltered: '没有符合条件的记录',
  loadFailed: '数据加载失败',
  initFailed: '表单初始化失败',
  unavailableSuffix: '不可用',
  adapterMissingReason: '宿主未配置对应能力端口，操作已失败关闭',
  componentUnavailableReason: '该组件在当前版本暂不可用',
  rendererMissingReason: '该组件缺少对应 React 渲染实现，已失败关闭且不回退为文本框',
  totalRows: '共 {count} 条',
  selectedCount: '已选 {count} 项',
  pageSizeSuffix: '条/页',
  prevPage: '上一页',
  nextPage: '下一页',
  confirmDeleteTitle: '确认删除该行？',
  confirmUnlinkTitle: '确认解除关联？',
  confirmDeleteDescription: '该行已填写数据，删除后可通过重置恢复基线（未保存数据将丢失）。',
  unlink: '解除关联',
  linkExisting: '关联已有记录',
  linkedTag: '已关联',
  loadData: '加载数据',
  loadMore: '加载更多',
  dialogEdit: '弹层编辑',
  actionsColumn: '操作',
  nameColumn: '名称',
  idColumn: '标识',
  addBlockItem: '新增一项',
  addTableRow: '新增一行',
  blockItemTitle: '第 {index} 项',
  subtableEditTitle: '{title} · 编辑记录',
  defaultBlockSubtableTitle: '块子表',
  defaultRowSubtableTitle: '行子表',
  undo: '撤销',
  redo: '重做',
  diagnostics: '诊断',
  paletteTitle: '组件',
  inspectorTitle: '属性',
  canvasEmpty: '从左侧点击或拖拽组件到此处开始搭建表单',
  canvasEmptyHint: '也可在左侧组件区按 Enter 键快速插入，画布内支持 Alt+↑/↓ 调整顺序',
  inspectorEmpty: '选中画布中的节点以编辑属性',
  preview: '预览',
  desktop: '桌面',
  mobile: '移动',
  unsaved: '未保存',
  unnamedForm: '未命名表单',
  yes: '是',
  no: '否',
  switchOn: '开启',
  switchOff: '关闭',
  rateScore: '{score} 分',
  downloadLabel: '下载 {name}',
  deleteLabel: '删除 {name}',
  removeLabel: '移除 {name}',
  inputPlaceholder: '请输入{label}',
  selectPlaceholder: '请选择{label}',
  pleaseSelect: '请选择',
  clearSelectionOption: '清空选择',
  noOptions: '暂无可选项',
  rangeSeparator: '至',
  selectDatePlaceholder: '选择日期',
  selectDateTimePlaceholder: '选择日期时间',
  selectDateRangePlaceholder: '选择开始和结束日期',
  selectMultipleDatesPlaceholder: '选择多个日期',
  multipleDatesSummary: '{preview} 等 {count} 个日期',
  shortcutToday: '今天',
  shortcutLast7Days: '近 7 天',
  shortcutLast30Days: '近 30 天',
  selectAllCurrentPage: '全选当前页',
  selectRowLabel: '选择第 {index} 行',
  serialNumberAutoGenerate: '保存后自动生成',
  qrCode: '二维码',
  barcode: '条形码',
  opinionPlaceholder: '请输入审批意见',
  defaultStepLabel: '步骤 {index}',
  currentStepSummary: '当前阶段：{label}',
  dynamicOptionCapability: '动态选择',
  dynamicOptionMissingReason: '宿主未配置 dynamicOption 端口',
  dynamicOptionLoadFailed: '动态选项加载失败',
  dateRangeCalcFailed: '日期范围计算失败',
  scanCode: '扫码',
  scanMissingReason: '宿主未注入 scan 扫码端口',
  scanPlaceholder: '点击扫码获取结果',
  scanFailed: '扫码失败',
  ocrCapability: 'OCR 识别',
  ocrMissingReason: '宿主未注入 ocr 识别端口',
  ocrFailed: 'OCR 识别失败',
  ocrUploadButton: '上传图片识别',
  location: '定位',
  locationMissingReason: '宿主未注入 location 定位端口',
  locationPlaceholder: '点击定位获取当前位置',
  locationFailed: '获取定位失败',
  regionCapability: '地区选择',
  regionMissingReason: '宿主未配置 region 地区级联端口',
  customJsonPlaceholder: '请输入自定义 JSON 数据',
  fileUploadCapability: '文件上传',
  assetMissingReason: '宿主未注入 asset 资产端口，上传已失败关闭',
  savedAssetsSummary: '已保存 {count} 个文件标识',
  assetResolveFailed: '文件信息解析失败',
  assetDownloadFailed: '文件下载失败',
  uploadFailed: '上传失败',
  uploadConcurrencyLimit: '同时上传数已达上限（3），请点击重试',
  uploadMaxCountError: '最多上传 {maxCount} 个文件',
  uploadMaxSizeError: '文件超过 {maxSizeMb} MB 上限',
  uploadAcceptError: '不支持的文件类型（允许：{accept}）',
  uploadDragPrompt: '点击或拖拽文件到此处上传',
  uploadDragHint: '最多 {maxCount} 个，单个不超过 {maxSizeMb} MB',
  chooseFiles: '选择文件',
  uploadQuotaHint: '{current}/{maxCount} · 单文件 ≤ {maxSizeMb} MB',
  defaultFileName: '文件 {index}',
  uploading: '上传中…',
  chooseLabel: '选择{label}',
  chooseDefinitionTitle: '选择定义',
  chooseDataTitle: '选择数据',
  categoryTitle: '分类',
  candidateListAriaLabel: '候选记录列表',
  maxSelectionsExceeded: '最多选择 {max} 项',
  pickerMissingReason: '宿主未注册对应选择器 Provider，选择动作已失败关闭',
  definitionLoadFailed: '引用定义加载失败',
  referenceRecordsLoadFailed: '加载引用记录失败',
  signatureTitle: '手写签名',
  signatureAssetCapability: '手写签名（资产存储）',
  signatureAssetMissingReason: '当前签名字段配置为资产模式，但宿主未提供 asset 端口',
  signatureExportFailed: '无法导出签名图片',
  signatureUploadFailed: '签名上传失败',
  personalSignatureMissing: '宿主未配置个人签名端口',
  personalSignatureFailed: '加载个人签名失败',
  resignButton: '重新签名',
  signButton: '点击签名',
  usePersonalSignature: '使用个人签名',
  signedSummary: '已签署（{value}）',
  signatureCanvasHint: '在上方空白区域手写签名，确认后写入表单。',
  defaultHeadingText: '标题',
  defaultAlertTitle: '提示信息',
  defaultButtonText: '操作按钮',
  captchaCapability: '验证码',
  captchaUnavailableReason: '验证码控件在当前版本保留为不可用状态',
  defaultGroupTitle: '分组',
  defaultIframeTitle: '内嵌页面',
  iframeMissingCodeReason: '未配置受控资源编码',
  iframeMissingAdapterReason: '宿主未配置 embeddedResource 端口，内嵌页面已失败关闭',
  iframeEmptyUrlReason: '未解析到允许嵌入的资源地址',
  iframeResolveFailed: '内嵌资源解析失败',
  viewportFit: '自适应',
  viewportDesktop: '桌面 {width}',
  viewportMobile: '移动 {width}',
  toggleGrid: '切换栅格参考线',
  outlineAndModulesTab: '大纲与模块',
  runtimePreviewTitle: '运行预览 · {name}',
  modeCreate: '新增',
  modeEdit: '编辑',
  modeReadOnly: '只读',
  modeDetail: '详情',
  paletteSearchPlaceholder: '搜索{title}',
  paletteNoMatch: '没有匹配的组件',
  badgeUnavailable: '不可用',
  badgeConditional: '需适配',
  groupLayout: '布局与容器',
  groupBasic: '基础字段',
  groupAdvanced: '高级字段',
  groupDynamic: '动态与业务选择',
  groupSubtable: '子表与明细',
  groupAuxiliary: '辅助元素',
  canvasDragSortLabel: '拖动排序 {name}',
  moveUp: '上移',
  moveDown: '下移',
  duplicateNode: '复制节点',
  deleteNode: '删除节点',
  canvasIframePlaceholder: '内嵌页面（资源编码：{code}）',
  unconfigured: '未配置',
  canvasGroupContainer: '分组容器',
  dropZoneHint: '拖放组件到此区域',
  outlineViewsTitle: '表单视图与弹层模块',
  createDialogModuleTitle: '新建弹窗模块',
  createDialogModuleShort: '+弹窗',
  createDrawerModuleTitle: '新建抽屉模块',
  createDrawerModuleShort: '+抽屉',
  mainFormView: '主表单',
  outlineTreeTitle: '节点大纲',
  outlineEmpty: '画布暂无节点',
  diagnosticsEmpty: '当前设计文档未发现结构或规则问题',
  severityError: '错误',
  severityWarning: '警告',
  inspectorFormTab: '表单设置',
  inspectorFieldLabel: '字段标题',
  inspectorFieldKey: '字段编码 (key)',
  inspectorHelpText: '帮助提示',
  inspectorHelpTextPlaceholder: '可选填写说明',
  inspectorPcSpan: '桌面栅格 (24列)',
  inspectorMobileSpan: '移动栅格 (24列)',
  inspectorRequired: '必填',
  inspectorReadonly: '默认只读',
  inspectorHidden: '默认隐藏',
  inspectorComponentProps: '组件属性',
  inspectorFormName: '表单名称',
  inspectorFormDescription: '表单说明',
  inspectorLabelPosition: '标签位置',
  labelPositionTop: '顶部',
  labelPositionLeft: '左侧',
  labelPositionRight: '右侧',
  inspectorContainerStyle: '容器样式',
  surfaceBordered: '边框',
  surfaceShadow: '阴影',
  surfaceNone: '无',
  inspectorGlobalRadius: '全局圆角',
  defaultOptionLabel: '选项 {index}',
  addOption: '添加',
  reorderOptionLabel: '调整 {label} 的顺序（Alt+↑/↓）',
  optionLabelPlaceholder: '显示名',
  optionValuePlaceholder: '取值',
  optionReorderHint: '聚焦左侧拖动柄后可按 Alt+↑ / Alt+↓ 调整顺序',
  validationRulesTitle: '校验规则',
  defaultRuleName: '规则 {index}',
  addRule: '添加规则',
  noValidationRules: '暂无额外校验规则',
  ruleTypeLength: '长度范围',
  ruleTypeRange: '数值范围',
  ruleTypeFormat: '格式（邮箱/电话/编码）',
  ruleTypeRegex: '正则匹配',
  ruleTypeDate: '日期范围',
  deleteRule: '删除规则',
  ruleMessagePlaceholder: '自定义错误提示（可选）',
})

/**
 * 合并宿主自定义文案与默认简体中文文案。
 *
 * @param overrides 宿主传入的部分文案覆盖。
 * @returns 完整文案对象。
 */
export function resolveFormReactMessages(
  overrides?: Partial<FormReactMessages>,
): FormReactMessages {
  return overrides
    ? { ...DEFAULT_FORM_REACT_MESSAGES, ...overrides }
    : { ...DEFAULT_FORM_REACT_MESSAGES }
}

/**
 * 替换文案中的 `{key}` 占位符。
 *
 * @param template 含占位符的文案模板。
 * @param params 替换参数。
 * @returns 格式化后的文案。
 */
export function formatFormMessage(
  template: string,
  params: Record<string, string | number>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) =>
    key in params ? String(params[key]) : '',
  )
}
