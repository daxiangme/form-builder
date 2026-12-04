import { Activity, useEffect, useMemo, useRef, useState } from 'react'
import { createNodeFromComponent, insertDesignerNode } from '@daxiangme/form-core'
import {
  createDemoDesignerDocument,
  type DesignerDocument,
  type DesignerRuntimeMode,
  type DesignerRuntimeValueStore,
  type DesignerSubmissionProjection,
} from '@daxiangme/form-react'
import { FormDesigner, type FormDesignerHandle } from '@daxiangme/form-react/designer'
import { FormRenderer, type FormRendererHandle } from '@daxiangme/form-react/renderer'
import {
  createLocalPreviewFormAdapter,
  createLocalPreviewPickerProviders,
} from '@daxiangme/form-adapter'

type ActiveTab = 'designer' | 'renderer'

/** React 19 演练场：覆盖设计器、渲染器、明暗主题、紧凑密度、Activity 保活与服务端错误定位。 */
export function App() {
  const [tab, setTab] = useState<ActiveTab>('designer')
  const [document, setDocument] = useState<DesignerDocument>(() =>
    createDemoDesignerDocument('demo-react-form'),
  )
  const [value, setValue] = useState<DesignerRuntimeValueStore>({ fields: {}, collections: {} })
  const [mode, setMode] = useState<Exclude<DesignerRuntimeMode, 'DESIGN'>>('CREATE')
  const [dark, setDark] = useState(false)
  const [compact, setCompact] = useState(false)
  const [disableAdapters, setDisableAdapters] = useState(false)
  const [dialogPreviewOpen, setDialogPreviewOpen] = useState(false)
  const [dialogPortalEl, setDialogPortalEl] = useState<HTMLDivElement | null>(null)
  const [notice, setNotice] = useState('')

  const designerRef = useRef<FormDesignerHandle | null>(null)
  const rendererRef = useRef<FormRendererHandle | null>(null)

  const localAdapterHandle = useMemo(() => createLocalPreviewFormAdapter(), [])
  const localPickers = useMemo(() => createLocalPreviewPickerProviders(), [])

  const toggleDark = () => {
    const next = !dark
    setDark(next)
    window.document.documentElement.classList.toggle('dark', next)
  }

  const toggleCompact = () => {
    const next = !compact
    setCompact(next)
    window.document.documentElement.dataset.density = next ? 'compact' : 'standard'
  }

  const handleSaveRequest = (doc: DesignerDocument) => {
    designerRef.current?.markClean()
    setNotice(`宿主已收到保存请求：${doc.name}（字段数 ${doc.dataSchema.fields.length}）`)
  }

  const handleSubmit = (projection: DesignerSubmissionProjection) => {
    setNotice(
      `校验通过并生成提交投影：主字段 ${Object.keys(projection.fields).length} 项，子表 ${Object.keys(projection.collections).length} 个`,
    )
  }

  const loadLargeTableDemo = () => {
    const demo = createLargeSubtableDemo(500)
    designerRef.current?.replaceDocument(demo.document, false)
    setDocument(demo.document)
    setValue(demo.value)
    setNotice(
      '已加载 500 行明细表压测示例（支持设计态表格列宽/合计预览 + 运行态动态虚拟滚动与实时合计）',
    )
  }

  const triggerServerErrors = () => {
    const firstField = document.dataSchema.fields[0]
    if (!firstField) return
    const result = rendererRef.current?.setServerErrors([
      {
        path: firstField.key,
        message: `服务端校验拒绝：${firstField.label}已被占用`,
        code: 'DUPLICATE_VALUE',
      },
      {
        path: 'unknown_field_xyz',
        message: '未匹配字段的服务端兜底告警',
      },
    ])
    rendererRef.current?.focusFirstError()
    setNotice(
      `写入服务端错误：匹配 ${result?.matched.length ?? 0} 条，未匹配 ${result?.unmatched.length ?? 0} 条`,
    )
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-white px-4 py-2 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-3">
          <strong className="text-sm font-semibold">@daxiangme/form-react Playground</strong>
          <div className="flex rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
            <button
              type="button"
              onClick={() => setTab('designer')}
              className={`rounded-md px-3 py-1 text-xs font-medium ${
                tab === 'designer'
                  ? 'bg-white text-blue-600 shadow-xs dark:bg-zinc-700 dark:text-blue-400'
                  : 'text-zinc-600 dark:text-zinc-300'
              }`}
            >
              设计器 (Activity)
            </button>
            <button
              type="button"
              onClick={() => setTab('renderer')}
              className={`rounded-md px-3 py-1 text-xs font-medium ${
                tab === 'renderer'
                  ? 'bg-white text-blue-600 shadow-xs dark:bg-zinc-700 dark:text-blue-400'
                  : 'text-zinc-600 dark:text-zinc-300'
              }`}
            >
              渲染器 (Activity)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={loadLargeTableDemo}
            className="h-7 rounded-md border border-blue-300 bg-blue-50 px-2.5 font-medium text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300 dark:hover:bg-blue-900"
          >
            500行表格示例
          </button>
          {tab === 'renderer' ? (
            <>
              <ModeSelect value={mode} onChange={setMode} />
              <button
                type="button"
                onClick={triggerServerErrors}
                className="h-7 rounded-md border border-zinc-300 px-2.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                模拟服务端错误
              </button>
              <button
                type="button"
                onClick={() => setDialogPreviewOpen(true)}
                className="h-7 rounded-md border border-zinc-300 px-2.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                宿主弹窗内渲染
              </button>
            </>
          ) : null}

          <button
            type="button"
            role="switch"
            aria-checked={disableAdapters}
            onClick={() => setDisableAdapters((prev) => !prev)}
            className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 transition-colors ${
              disableAdapters
                ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            <span
              className={`inline-flex h-3.5 w-6 items-center rounded-full p-0.5 transition-colors ${
                disableAdapters ? 'bg-amber-500' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`size-2.5 rounded-full bg-white shadow-xs transition-transform ${
                  disableAdapters ? 'translate-x-2.5' : 'translate-x-0'
                }`}
              />
            </span>
            缺 Adapter 失败关闭
          </button>

          <button
            type="button"
            onClick={toggleCompact}
            className="h-7 rounded-md border border-zinc-300 px-2.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            密度：{compact ? '紧凑' : '标准'}
          </button>

          <button
            type="button"
            onClick={toggleDark}
            className="h-7 rounded-md border border-zinc-300 px-2.5 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            {dark ? '深色' : '浅色'}
          </button>
        </div>
      </header>

      {notice ? (
        <div className="flex shrink-0 items-center justify-between border-b border-blue-200 bg-blue-50 px-4 py-1.5 text-xs text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="underline">
            关闭
          </button>
        </div>
      ) : null}

      <main className="relative min-h-0 flex-1 overflow-hidden">
        <Activity mode={tab === 'designer' ? 'visible' : 'hidden'}>
          <div className="h-full w-full">
            <FormDesigner
              ref={designerRef}
              value={document}
              onValueChange={setDocument}
              adapters={disableAdapters ? undefined : localAdapterHandle.adapters}
              pickerProviders={disableAdapters ? undefined : localPickers}
              timeZone="Asia/Shanghai"
              headerLeading={({ documentName, dirty }) => (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{documentName}</span>
                  {dirty ? (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                      未保存
                    </span>
                  ) : null}
                </div>
              )}
              onSaveRequest={handleSaveRequest}
            />
          </div>
        </Activity>

        <Activity mode={tab === 'renderer' ? 'visible' : 'hidden'}>
          <div className="h-full overflow-y-auto p-6">
            <div className="mx-auto max-w-4xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
              <FormRenderer
                ref={rendererRef}
                document={document}
                value={value}
                onValueChange={setValue}
                mode={mode}
                adapters={disableAdapters ? undefined : localAdapterHandle.adapters}
                pickerProviders={disableAdapters ? undefined : localPickers}
                timeZone="Asia/Shanghai"
                showToolbar
                onSubmit={handleSubmit}
                onRuntimeWarning={(msg) => setNotice(`运行警告：${msg}`)}
              />
            </div>
          </div>
        </Activity>
      </main>

      {dialogPreviewOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-6"
        >
          <div className="relative flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
              <h3 className="text-sm font-semibold">
                宿主对话框内嵌套渲染（验证 portalContainer）
              </h3>
              <button
                type="button"
                onClick={() => setDialogPreviewOpen(false)}
                className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              >
                关闭
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <FormRenderer
                document={document}
                value={value}
                onValueChange={setValue}
                mode="CREATE"
                adapters={disableAdapters ? undefined : localAdapterHandle.adapters}
                pickerProviders={disableAdapters ? undefined : localPickers}
                portalContainer={dialogPortalEl}
                timeZone="Asia/Shanghai"
              />
            </div>
          </div>
          <div ref={setDialogPortalEl} className="dx-form-portal" />
        </div>
      ) : null}
    </div>
  )
}

const RUNTIME_MODES: readonly {
  value: Exclude<DesignerRuntimeMode, 'DESIGN'>
  label: string
}[] = [
  { value: 'CREATE', label: 'CREATE（新增）' },
  { value: 'EDIT', label: 'EDIT（编辑）' },
  { value: 'READ_ONLY', label: 'READ_ONLY（只读）' },
  { value: 'DETAIL', label: 'DETAIL（详情）' },
]

function ModeSelect({
  value,
  onChange,
}: {
  value: Exclude<DesignerRuntimeMode, 'DESIGN'>
  onChange: (next: Exclude<DesignerRuntimeMode, 'DESIGN'>) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        role="combobox"
        aria-label="运行模式"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-7 min-w-28 cursor-pointer items-center justify-between gap-2 rounded-md border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
      >
        <span>{value}</span>
        <svg
          viewBox="0 0 24 24"
          className={`size-3.5 text-zinc-500 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? (
        <div
          role="listbox"
          aria-label="运行模式"
          className="absolute top-full left-0 z-50 mt-1.5 min-w-40 overflow-hidden rounded-xl border border-zinc-200 bg-white p-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
        >
          {RUNTIME_MODES.map((item) => {
            const active = item.value === value
            return (
              <button
                key={item.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(item.value)
                  setOpen(false)
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  active
                    ? 'bg-blue-50 font-medium text-blue-600 dark:bg-blue-950/70 dark:text-blue-400'
                    : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
                }`}
              >
                <span>{item.label}</span>
                {active ? (
                  <svg
                    viewBox="0 0 24 24"
                    className="size-3.5 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path d="M20 6 9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : null}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function createLargeSubtableDemo(rowCount: number): {
  document: DesignerDocument
  value: DesignerRuntimeValueStore
} {
  const doc = createDemoDesignerDocument('demo-large-table')
  doc.name = `费用报销申请（${rowCount} 行虚拟滚动明细）`

  const subtableNode = createNodeFromComponent(doc, 'row-subtable')
  if (!subtableNode || subtableNode.nodeType !== 'CONTAINER') {
    return { document: doc, value: { fields: {}, collections: {} } }
  }
  subtableNode.configuration.title = '费用明细表'
  subtableNode.configuration.showIndex = true
  subtableNode.configuration.showSummary = true
  subtableNode.configuration.summaryMethod = 'SUM'
  subtableNode.configuration.pagination = false
  subtableNode.configuration.maxHeight = 400
  insertDesignerNode(doc, subtableNode, {
    containerId: null,
    slotCode: 'root',
    index: doc.uiSchema.root.length,
    placement: 'AFTER',
  })

  const columnSpecs: Array<{
    type: string
    label: string
    width: number
    required?: boolean
    config?: Record<string, unknown>
  }> = [
    { type: 'text', label: '费用项目', width: 200, required: true },
    {
      type: 'select',
      label: '费用类别',
      width: 150,
      config: {
        options: [
          { label: '差旅交通', value: 'travel' },
          { label: '住宿餐饮', value: 'hotel' },
          { label: '办公采购', value: 'office' },
          { label: '云资源服务', value: 'cloud' },
        ],
      },
    },
    { type: 'date', label: '发生日期', width: 170 },
    {
      type: 'number',
      label: '数量',
      width: 120,
      config: { precision: 0, thousandsSeparator: false, currencyPrefix: '' },
    },
    {
      type: 'number',
      label: '金额',
      width: 170,
      required: true,
      config: { precision: 2, thousandsSeparator: true, currencyPrefix: '¥' },
    },
    { type: 'text', label: '备注说明', width: 220 },
  ]

  const subtableRelation = doc.dataSchema.relations.find(
    (rel) => rel.code === subtableNode.configuration.relationCode,
  )
  const subtableEntityCode =
    subtableRelation?.kind === 'ONE_TO_MANY'
      ? subtableRelation.childEntity.code
      : doc.dataSchema.rootEntity.code

  const fieldIds: string[] = []
  for (const spec of columnSpecs) {
    const colNode = createNodeFromComponent(doc, spec.type, { entityCode: subtableEntityCode })
    if (!colNode || colNode.nodeType !== 'FIELD') continue
    const field = doc.dataSchema.fields.find((item) => item.id === colNode.fieldId)
    if (field) {
      field.label = spec.label
      field.required = Boolean(spec.required)
      field.configuration.columnWidth = spec.width
      if (spec.config) Object.assign(field.configuration, spec.config)
      fieldIds.push(field.id)
    }
    insertDesignerNode(doc, colNode, {
      containerId: subtableNode.id,
      slotCode: 'content',
      index: subtableNode.slots[0]?.children.length ?? 0,
      placement: 'INSIDE',
    })
  }

  const categories = ['travel', 'hotel', 'office', 'cloud'] as const
  const titles = ['高铁往返票', '客户现场差旅住宿', '显示器与外设采购', 'GPU 算力月度账单'] as const
  const rows = Array.from({ length: rowCount }, (_, idx) => {
    const day = String((idx % 28) + 1).padStart(2, '0')
    const month = String((idx % 12) + 1).padStart(2, '0')
    const qty = (idx % 5) + 1
    const amount = Number(((idx % 17) * 85.5 + 120).toFixed(2))
    return {
      rowId: `demo-row-${idx + 1}`,
      values: {
        [fieldIds[0]!]: `${titles[idx % titles.length]} #${idx + 1}`,
        [fieldIds[1]!]: categories[idx % categories.length],
        [fieldIds[2]!]: `2026-${month}-${day}`,
        [fieldIds[3]!]: qty,
        [fieldIds[4]!]: amount,
        [fieldIds[5]!]: `自动生成第 ${idx + 1} 条明细记录`,
      },
    }
  })

  return {
    document: doc,
    value: {
      fields: {},
      collections: {
        [subtableNode.id]: rows,
      },
    },
  }
}
