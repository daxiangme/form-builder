import { useEffect, useMemo, useRef, useState } from 'react'
import {
  formatFormPickerCell,
  readFormPickerColumns,
  readFormPickerLeftTree,
  resolveFormPickerPageSize,
  runFormPickerLeftTreeQuery,
  runFormPickerQuery,
  type FormPickerRecordProvider,
  type FormPickerRow,
  type FormResolvedPickerCondition,
  type FormRuntimeAdapterContext,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { cn } from '../lib/cn'
import { formatFormMessage } from '../lib/messages'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { Input } from '../ui/input'
import { FormDataGrid, type FormDataGridColumn } from './DataGrid'

/** 统一选择对话框属性（数据选择、目录选择、结构化选择与引用记录共用）。 */
export interface FormPickerDialogProps {
  /** 弹窗开关。 */
  open: boolean
  /** 开关变更回调。 */
  onOpenChange: (open: boolean) => void
  /** 弹窗标题。 */
  title: string
  /** 记录段选择器 Provider。 */
  provider: FormPickerRecordProvider
  /** 单选或多选。 */
  multiple?: boolean
  /** 多选数量上限（0 或省略表示不限）。 */
  maxSelections?: number
  /** 初始已选行。 */
  initialSelection?: readonly FormPickerRow[]
  /** 触发查询的字段上下文。 */
  fieldId: string
  /** 触发查询的字段编码。 */
  fieldCode: string
  /** 组件类型。 */
  componentType: string
  /** 透传组件配置参数。 */
  parameters?: Record<string, unknown>
  /** 已求值的条件列表。 */
  conditions?: FormResolvedPickerCondition[]
  /** 宿主运行上下文。 */
  adapterContext?: FormRuntimeAdapterContext
  /** 确认选择回调。 */
  onConfirm: (rows: FormPickerRow[]) => void
}

/**
 * 统一数据选择对话框（遵循 UI 规范 §5.4）。
 *
 * 使用 `Dialog size="xl"` 与 `FormDataGrid`：支持可选左侧树、回车/清空查询、取消过期请求、
 * 跨查询/跨分页保留已选项与底部已选芯片展开移除。
 */
export function FormPickerDialog({
  open,
  onOpenChange,
  title,
  provider,
  multiple = false,
  maxSelections = 0,
  initialSelection = [],
  fieldId,
  fieldCode,
  componentType,
  parameters = {},
  conditions = [],
  adapterContext = {},
  onConfirm,
}: FormPickerDialogProps) {
  const { messages } = useFormReactContext()
  const leftTreeSpec = readFormPickerLeftTree(provider)
  const columnsSpec = readFormPickerColumns(provider)
  const defaultPageSize = resolveFormPickerPageSize(provider)

  const [inputKeyword, setInputKeyword] = useState('')
  const [appliedKeyword, setAppliedKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(defaultPageSize)
  const [treeNodeId, setTreeNodeId] = useState<string | undefined>(undefined)
  const [treeNodes, setTreeNodes] = useState<FormPickerRow[]>([])
  const [rows, setRows] = useState<FormPickerRow[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [paginated, setPaginated] = useState(provider.shape === 'PAGED_LIST')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ message: string } | null>(null)
  const [reloadTick, setReloadTick] = useState(0)
  const [showSelectedTray, setShowSelectedTray] = useState(false)

  // 跨查询、跨分页保留已选项（按行 ID 索引）
  const [selectedMap, setSelectedMap] = useState<Map<string, FormPickerRow>>(() => {
    const map = new Map<string, FormPickerRow>()
    for (const item of initialSelection) map.set(item.id, item)
    return map
  })

  const querySeqRef = useRef(0)

  // 打开时同步初始已选项并重置搜索条件
  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const map = new Map<string, FormPickerRow>()
      for (const item of initialSelection) map.set(item.id, item)
      setSelectedMap(map)
      setInputKeyword('')
      setAppliedKeyword('')
      setTreeNodeId(undefined)
      setPage(1)
      setShowSelectedTray(false)
    }
    onOpenChange(nextOpen)
  }

  // 加载左侧树（仅当打开且声明了左树）
  useEffect(() => {
    if (!open || !leftTreeSpec) return
    let active = true
    void runFormPickerLeftTreeQuery(provider, {
      keyword: '',
      context: adapterContext,
    })
      .then((items) => {
        if (active) setTreeNodes(items)
      })
      .catch(() => {
        if (active) setTreeNodes([])
      })
    return () => {
      active = false
    }
  }, [open, leftTreeSpec, provider, adapterContext])

  // 加载记录列表（忽略过期响应，支持 StrictMode 与 Activity）
  useEffect(() => {
    if (!open) return
    let cancelled = false
    const seq = ++querySeqRef.current
    const run = async () => {
      setLoading(true)
      setError(null)
      try {
        const outcome = await runFormPickerQuery(provider, {
          keyword: appliedKeyword,
          conditions,
          treeNodeId,
          fieldId,
          fieldCode,
          componentType,
          parameters,
          context: adapterContext,
          pageNo: page,
          pageSize,
        })
        if (cancelled || seq !== querySeqRef.current) return
        setRows(flattenTreeRows(outcome.items))
        setTotalCount(outcome.totalCount)
        setPaginated(outcome.paginated)
        if (outcome.reason && outcome.items.length === 0) {
          setError({ message: outcome.reason })
        }
      } catch (err) {
        if (cancelled || seq !== querySeqRef.current) return
        setError({ message: err instanceof Error ? err.message : messages.loadFailed })
        setRows([])
      } finally {
        if (!cancelled && seq === querySeqRef.current) setLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [
    open,
    provider,
    appliedKeyword,
    treeNodeId,
    page,
    pageSize,
    reloadTick,
    conditions,
    fieldId,
    fieldCode,
    componentType,
    parameters,
    adapterContext,
    messages.loadFailed,
  ])

  const selectedIds = useMemo(() => new Set(selectedMap.keys()), [selectedMap])
  const selectedRows = useMemo(() => [...selectedMap.values()], [selectedMap])
  const overLimit = multiple && maxSelections > 0 && selectedRows.length > maxSelections

  const gridColumns = useMemo<FormDataGridColumn<FormPickerRow>[]>(
    () =>
      columnsSpec.map((col, idx) => ({
        id: col.code,
        header: col.label,
        width: col.width,
        minWidth: col.minWidth ?? 120,
        grow: !col.width && idx === 0,
        align: col.align ?? 'left',
        cell: (row) => {
          const text = formatFormPickerCell(row, col) || messages.emptyValue
          return (
            <span title={text} className="dxf:block dxf:truncate">
              {text}
            </span>
          )
        },
      })),
    [columnsSpec, messages.emptyValue],
  )

  const handleSelectedIdsChange = (nextIds: Set<string>) => {
    setSelectedMap((prev) => {
      const next = new Map<string, FormPickerRow>()
      if (!multiple) {
        const onlyId = [...nextIds][0]
        if (onlyId) {
          const found = rows.find((item) => item.id === onlyId) ?? prev.get(onlyId)
          if (found) next.set(found.id, found)
        }
        return next
      }
      // 保留不在当前页的已选项，再合并当前页选中态
      const currentPageIds = new Set(rows.map((item) => item.id))
      for (const [id, item] of prev.entries()) {
        if (!currentPageIds.has(id) || nextIds.has(id)) next.set(id, item)
      }
      for (const row of rows) {
        if (nextIds.has(row.id)) next.set(row.id, row)
      }
      return next
    })
  }

  const commitSearch = () => {
    const trimmed = inputKeyword.trim()
    if (trimmed === appliedKeyword) return
    setAppliedKeyword(trimmed)
    setPage(1)
  }

  const clearFilters = () => {
    setInputKeyword('')
    setAppliedKeyword('')
    setTreeNodeId(undefined)
    setPage(1)
  }

  const handleConfirm = () => {
    if (selectedRows.length === 0 || overLimit) return
    onConfirm(selectedRows)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent size="xl">
        <DialogHeader>
          <DialogTitle>{title || provider.title || messages.chooseDataTitle}</DialogTitle>
        </DialogHeader>
        <DialogBody className="dxf:flex dxf:min-h-[360px] dxf:flex-col dxf:gap-3 dxf:p-0">
          <div
            className={cn(
              'dxf:flex dxf:min-h-0 dxf:flex-1 dxf:flex-col',
              leftTreeSpec && 'dxf:md:flex-row',
            )}
          >
            {leftTreeSpec ? (
              <aside className="dxf:w-full dxf:shrink-0 dxf:overflow-y-auto dxf:border-b dxf:border-border dxf:p-3 dxf:md:w-56 dxf:md:border-r dxf:md:border-b-0">
                <div className="dxf:mb-2 dxf:text-caption dxf:font-medium dxf:text-muted-foreground">
                  {leftTreeSpec.title || messages.categoryTitle}
                </div>
                <div className="dxf:flex dxf:flex-col dxf:gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setTreeNodeId(undefined)
                      setPage(1)
                    }}
                    className={cn(
                      'dxf:flex dxf:h-8 dxf:items-center dxf:rounded-[8px] dxf:px-2.5 dxf:text-left dxf:text-body dxf:transition-colors',
                      !treeNodeId
                        ? 'dxf:bg-selected dxf:font-medium dxf:text-primary'
                        : 'dxf:hover:bg-hover',
                    )}
                  >
                    {messages.all}
                  </button>
                  {treeNodes.map((node) => (
                    <LeftTreeBranch
                      key={node.id}
                      node={node}
                      depth={0}
                      selectedId={treeNodeId}
                      onSelect={(id) => {
                        setTreeNodeId(id)
                        setPage(1)
                      }}
                    />
                  ))}
                </div>
              </aside>
            ) : null}

            <div className="dxf:flex dxf:min-h-0 dxf:min-w-0 dxf:flex-1 dxf:flex-col dxf:gap-3 dxf:p-4">
              {/* 工具栏：回车或清空才查询（R-02） */}
              <div className="dxf:flex dxf:items-center dxf:gap-2">
                <div className="dxf:relative dxf:flex dxf:max-w-72 dxf:flex-1 dxf:items-center">
                  <FormIcon
                    icon="ri:search-line"
                    className="dxf:pointer-events-none dxf:absolute dxf:left-2.5 dxf:text-muted-foreground"
                  />
                  <Input
                    value={inputKeyword}
                    placeholder={provider.searchPlaceholder || messages.searchPlaceholder}
                    onChange={(event) => setInputKeyword(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        commitSearch()
                      }
                    }}
                    className="dxf:pr-8 dxf:pl-8"
                  />
                  {inputKeyword ? (
                    <button
                      type="button"
                      aria-label={messages.clear}
                      onClick={() => {
                        setInputKeyword('')
                        if (appliedKeyword) {
                          setAppliedKeyword('')
                          setPage(1)
                        }
                      }}
                      className="dxf:absolute dxf:right-2 dxf:inline-flex dxf:size-5 dxf:items-center dxf:justify-center dxf:rounded-full dxf:text-muted-foreground dxf:hover:bg-hover"
                    >
                      <FormIcon icon="ri:close-line" className="dxf:size-3.5" />
                    </button>
                  ) : null}
                </div>
                <Button variant="outline" onClick={commitSearch}>
                  {messages.query}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={messages.retry}
                  onClick={() => setReloadTick((n) => n + 1)}
                >
                  <FormIcon icon="ri:refresh-line" />
                </Button>
              </div>

              <FormDataGrid
                data={rows}
                columns={gridColumns}
                getRowId={(row) => row.id}
                loading={loading}
                error={error}
                onRetry={() => setReloadTick((n) => n + 1)}
                filtered={Boolean(appliedKeyword || treeNodeId)}
                onClearFilters={clearFilters}
                selectionMode={multiple ? 'multiple' : 'single'}
                selectedIds={selectedIds}
                isRowSelectable={(row) => !row.disabled}
                onSelectedIdsChange={handleSelectedIdsChange}
                onRowActivate={(row) => {
                  if (!multiple && !row.disabled) {
                    onConfirm([row])
                    onOpenChange(false)
                  }
                }}
                pagination={
                  paginated
                    ? {
                        page,
                        pageSize,
                        total: totalCount,
                        onChange: (nextPage, nextSize) => {
                          setPage(nextPage)
                          setPageSize(nextSize)
                        },
                      }
                    : undefined
                }
                maxHeight={360}
                ariaLabel={title || messages.candidateListAriaLabel}
              />

              {showSelectedTray && selectedRows.length > 0 ? (
                <div className="dxf:flex dxf:flex-wrap dxf:gap-1.5 dxf:rounded-control dxf:bg-inset dxf:p-2">
                  {selectedRows.map((item) => (
                    <Badge key={item.id} variant="outline" className="dxf:gap-1">
                      <span>{item.label}</span>
                      <button
                        type="button"
                        aria-label={formatFormMessage(messages.removeLabel, { name: item.label })}
                        onClick={() => {
                          setSelectedMap((prev) => {
                            const next = new Map(prev)
                            next.delete(item.id)
                            return next
                          })
                        }}
                        className="dxf:inline-flex dxf:items-center dxf:text-muted-foreground dxf:hover:text-foreground"
                      >
                        <FormIcon icon="ri:close-line" className="dxf:size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </DialogBody>
        <DialogFooter className="dxf:justify-between">
          <div className="dxf:flex dxf:items-center dxf:gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={selectedRows.length === 0}
              onClick={() => setShowSelectedTray((v) => !v)}
            >
              <span>
                {formatFormMessage(messages.selectedCount, { count: selectedRows.length })}
              </span>
              {selectedRows.length > 0 ? (
                <FormIcon
                  icon={showSelectedTray ? 'ri:arrow-down-s-line' : 'ri:arrow-up-s-line'}
                  slot="inline-end"
                />
              ) : null}
            </Button>
            {overLimit ? (
              <span className="dxf:text-caption dxf:text-danger">
                {formatFormMessage(messages.maxSelectionsExceeded, { max: maxSelections })}
              </span>
            ) : null}
          </div>
          <div className="dxf:flex dxf:items-center dxf:gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {messages.cancel}
            </Button>
            <Button disabled={selectedRows.length === 0 || overLimit} onClick={handleConfirm}>
              {messages.confirm}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function LeftTreeBranch({
  node,
  depth,
  selectedId,
  onSelect,
}: {
  node: FormPickerRow
  depth: number
  selectedId?: string
  onSelect: (id: string) => void
}) {
  const active = selectedId === node.id
  return (
    <div>
      <button
        type="button"
        onClick={() => onSelect(node.id)}
        style={{ paddingLeft: `${10 + depth * 14}px` }}
        className={cn(
          'dxf:flex dxf:h-8 dxf:w-full dxf:items-center dxf:rounded-[8px] dxf:pr-2 dxf:text-left dxf:text-body dxf:transition-colors',
          active ? 'dxf:bg-selected dxf:font-medium dxf:text-primary' : 'dxf:hover:bg-hover',
        )}
      >
        <span className="dxf:truncate">{node.label}</span>
      </button>
      {node.children?.map((child) => (
        <LeftTreeBranch
          key={child.id}
          node={child}
          depth={depth + 1}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}

function flattenTreeRows(items: readonly FormPickerRow[]): FormPickerRow[] {
  const result: FormPickerRow[] = []
  const visit = (list: readonly FormPickerRow[]) => {
    for (const item of list) {
      result.push(item)
      if (item.children?.length) visit(item.children)
    }
  }
  visit(items)
  return result
}
