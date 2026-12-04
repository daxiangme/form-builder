import type { Language } from 'element-plus/es/locale'

/**
 * 选择器与弹窗底栏等组件自有文案。
 *
 * 不包含 Provider 标题、列名等宿主数据。按 Element Plus 语言包的 `name` 选择，
 * 也可把同名键写进语言包的 `el.daxiangForm` 覆盖单条。
 */
export interface ElFormLocaleMessages {
  search: string
  reset: string
  cancel: string
  confirm: string
  confirmSelection: string
  all: string
  searchPlaceholder: string
  noMatchingRecords: string
  queryFailed: string
  loadChildrenFailed: string
  loadLeftTreeFailed: string
  noSelectableRecord: string
  maxSelections: string
  selectedCount: string
  listSeparator: string
  placeholderUnselected: string
  placeholderSelectData: string
  placeholderSelectFormRecord: string
  placeholderSelectProcessInstance: string
  definitionTitleForm: string
  definitionTitleProcess: string
  searchDefinition: string
  recordTitleForm: string
  recordTitleProcess: string
  resolveRecordProviderFailed: string
  processDisplayNameInvalid: string
  pickerProviderMissing: string
  pickerProviderUnbound: string
  lookupProviderMissing: string
  lookupProviderUnbound: string
}

export type ElFormLocaleMessageKey = keyof ElFormLocaleMessages

const zhCn: ElFormLocaleMessages = {
  search: '查询',
  reset: '重置',
  cancel: '取消',
  confirm: '确认',
  confirmSelection: '确认选择',
  all: '全部',
  searchPlaceholder: '搜索',
  noMatchingRecords: '没有匹配记录',
  queryFailed: '查询失败，选择已失败关闭',
  loadChildrenFailed: '加载子节点失败',
  loadLeftTreeFailed: '加载分类树失败',
  noSelectableRecord: '未选择可用记录，当前值保持不变',
  maxSelections: '最多只能选择 {count} 项',
  selectedCount: '已选 {count} 项',
  listSeparator: '、',
  placeholderUnselected: '未选择',
  placeholderSelectData: '请选择数据',
  placeholderSelectFormRecord: '请选择表单记录',
  placeholderSelectProcessInstance: '请选择流程实例',
  definitionTitleForm: '选择已发布表单',
  definitionTitleProcess: '选择已发布流程',
  searchDefinition: '搜索定义',
  recordTitleForm: '选择业务记录',
  recordTitleProcess: '选择流程实例',
  resolveRecordProviderFailed: '解析记录选择器失败',
  processDisplayNameInvalid: '流程引用不能把引擎内部 ID 当作展示值',
  pickerProviderMissing: '宿主未注册数据选择器 {code}，选择已失败关闭',
  pickerProviderUnbound: '尚未绑定数据选择器，选择已失败关闭',
  lookupProviderMissing: '宿主未注册引用选择器 {code}，选择已失败关闭',
  lookupProviderUnbound: '尚未绑定已发布表单或流程，选择已失败关闭',
}

const zhTw: ElFormLocaleMessages = {
  search: '查詢',
  reset: '重設',
  cancel: '取消',
  confirm: '確認',
  confirmSelection: '確認選擇',
  all: '全部',
  searchPlaceholder: '搜尋',
  noMatchingRecords: '沒有符合的記錄',
  queryFailed: '查詢失敗，選擇已關閉',
  loadChildrenFailed: '載入子節點失敗',
  loadLeftTreeFailed: '載入分類樹失敗',
  noSelectableRecord: '未選擇可用記錄，目前值保持不變',
  maxSelections: '最多只能選擇 {count} 項',
  selectedCount: '已選 {count} 項',
  listSeparator: '、',
  placeholderUnselected: '未選擇',
  placeholderSelectData: '請選擇資料',
  placeholderSelectFormRecord: '請選擇表單記錄',
  placeholderSelectProcessInstance: '請選擇流程實例',
  definitionTitleForm: '選擇已發佈表單',
  definitionTitleProcess: '選擇已發佈流程',
  searchDefinition: '搜尋定義',
  recordTitleForm: '選擇業務記錄',
  recordTitleProcess: '選擇流程實例',
  resolveRecordProviderFailed: '解析記錄選擇器失敗',
  processDisplayNameInvalid: '流程引用不能把引擎內部 ID 當作展示值',
  pickerProviderMissing: '宿主未註冊資料選擇器 {code}，選擇已關閉',
  pickerProviderUnbound: '尚未綁定資料選擇器，選擇已關閉',
  lookupProviderMissing: '宿主未註冊引用選擇器 {code}，選擇已關閉',
  lookupProviderUnbound: '尚未綁定已發佈表單或流程，選擇已關閉',
}

const en: ElFormLocaleMessages = {
  search: 'Search',
  reset: 'Reset',
  cancel: 'Cancel',
  confirm: 'OK',
  confirmSelection: 'Confirm',
  all: 'All',
  searchPlaceholder: 'Search',
  noMatchingRecords: 'No matching records',
  queryFailed: 'Search failed. The current value was kept.',
  loadChildrenFailed: 'Failed to load child nodes',
  loadLeftTreeFailed: 'Failed to load categories',
  noSelectableRecord: 'No available record selected. The current value was kept.',
  maxSelections: 'Select at most {count} items',
  selectedCount: '{count} selected',
  listSeparator: ', ',
  placeholderUnselected: 'None selected',
  placeholderSelectData: 'Select data',
  placeholderSelectFormRecord: 'Select a form record',
  placeholderSelectProcessInstance: 'Select a process instance',
  definitionTitleForm: 'Select a published form',
  definitionTitleProcess: 'Select a published process',
  searchDefinition: 'Search definitions',
  recordTitleForm: 'Select a record',
  recordTitleProcess: 'Select a process instance',
  resolveRecordProviderFailed: 'Failed to resolve the record picker',
  processDisplayNameInvalid: 'A process reference cannot use the engine ID as the display name',
  pickerProviderMissing: 'Picker {code} is not registered. Selection was closed.',
  pickerProviderUnbound: 'No picker is bound. Selection was closed.',
  lookupProviderMissing: 'Reference picker {code} is not registered. Selection was closed.',
  lookupProviderUnbound: 'No published form or process is bound. Selection was closed.',
}

const catalogs: Record<string, ElFormLocaleMessages> = {
  'zh-cn': zhCn,
  'zh-tw': zhTw,
  'zh-hk': zhTw,
  'zh-mo': zhTw,
  en,
}

/**
 * 按 Element Plus 语言包 `name` 取组件自有文案；未收录的语言回退英文。
 *
 * @param lang Element Plus `locale.name`，例如 `zh-cn`
 */
export function resolveFormLocaleMessages(lang: string | undefined): ElFormLocaleMessages {
  if (!lang) return en
  return catalogs[lang] ?? catalogs[lang.toLowerCase()] ?? en
}

/**
 * 读取宿主写在语言包 `el.daxiangForm` 上的覆盖项。
 *
 * @param locale 宿主传入或当前生效的 Element Plus 语言包
 */
export function readFormLocaleOverrides(
  locale: Language | undefined,
): Partial<ElFormLocaleMessages> {
  const table = locale?.el
  if (!table || typeof table !== 'object') return {}
  const extra = (table as Record<string, unknown>).daxiangForm
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return {}
  return extra as Partial<ElFormLocaleMessages>
}

/**
 * 把组件自有文案并入 Element Plus 语言包，便于与分页等控件共用同一份配置。
 *
 * @param locale 宿主语言包
 */
export function mergeFormElementPlusLocale(locale: Language): Language {
  const builtin = resolveFormLocaleMessages(locale.name)
  const overrides = readFormLocaleOverrides(locale)
  return {
    ...locale,
    el: {
      ...locale.el,
      daxiangForm: { ...builtin, ...overrides },
    },
  }
}

/**
 * 替换文案中的 `{name}` 占位。
 *
 * @param template 带占位的文案
 * @param vars 占位值
 */
export function interpolateFormLocaleMessage(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (matched, name: string) =>
    name in vars ? String(vars[name]) : matched,
  )
}
