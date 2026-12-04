import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { useDelayedFlag } from '../hooks/use-delayed-flag'
import { cn } from '../lib/cn'
import { formatFormMessage } from '../lib/messages'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { Skeleton } from '../ui/skeleton'
import { FormEmptyState, FormErrorState } from './StateViews'

/** 表格列定义。 */
export interface FormDataGridColumn<TData> {
  /** 列唯一标识。 */
  id: string
  /** 列标题。 */
  header: ReactNode
  /** 固定宽度（px）；不传或可伸缩列使用 `minmax(minWidth, 1fr)`。 */
  width?: number
  /** 最小宽度（px），默认 140。 */
  minWidth?: number
  /** 是否允许水平拉伸填满剩余空间。 */
  grow?: boolean
  /** 对齐方向，数字列应设为 `right`。 */
  align?: 'left' | 'center' | 'right'
  /** 固定在开始或结束一侧。 */
  pin?: 'start' | 'end'
  /** 单元格渲染函数。 */
  cell: (row: TData, rowIndex: number) => ReactNode
}

/** 分页受控状态。 */
export interface FormDataGridPagination {
  /** 当前页码（从 1 开始）。 */
  page: number
  /** 每页条数。 */
  pageSize: number
  /** 总条数。 */
  total: number
  /** 可选页大小选项，默认 `[10, 20, 50, 100, 200]`。 */
  pageSizeOptions?: readonly number[]
  /** 页码或页大小变化回调。 */
  onChange: (page: number, pageSize: number) => void
}

/** 内部统一数据表格属性，对齐宿主 `DxDataTable` / `DxListView` 规则。 */
export interface FormDataGridProps<TData> {
  /** 行数据列表。 */
  data: readonly TData[]
  /** 列配置。 */
  columns: readonly FormDataGridColumn<TData>[]
  /** 行唯一键提取器。 */
  getRowId: (row: TData, index: number) => string
  /** 是否加载中（200ms 延迟骨架）。 */
  loading?: boolean
  /** 错误态信息。 */
  error?: { message: string; code?: string; traceId?: string } | null
  /** 错误态重试回调。 */
  onRetry?: () => void
  /** 空态覆盖或状态描述。 */
  empty?: ReactNode
  /** 是否处于有筛选但无结果状态。 */
  filtered?: boolean
  /** 清空筛选回调。 */
  onClearFilters?: () => void
  /** 选择模式：关闭 / 单选 / 多选。 */
  selectionMode?: 'none' | 'single' | 'multiple'
  /** 已选行 ID 集合。 */
  selectedIds?: ReadonlySet<string>
  /** 判断某行是否允许选择（例如已关联记录禁止取消）。 */
  isRowSelectable?: (row: TData) => boolean
  /** 选择变更回调。 */
  onSelectedIdsChange?: (next: Set<string>) => void
  /** 键盘激活行回调（Enter 或单选双击）。 */
  onRowActivate?: (row: TData) => void
  /** 可选分页栏配置。 */
  pagination?: FormDataGridPagination
  /** 最大滚动高度（px），默认 420。 */
  maxHeight?: number
  /** 是否包含行内可编辑控件（为真时遵循自然 Tab 顺序，否则单 Tab 停靠点支持方向键）。 */
  editableCells?: boolean
  /** 底部浮动批量条插槽。 */
  batchBar?: ReactNode
  /** 可选吸底合计行，按列 ID 映射展示内容。 */
  summaryRow?: Readonly<Record<string, ReactNode>>
  /** 需滚动定位的目标行下标（配合 `scrollToTick` 在虚拟滚动下精准定位）。 */
  scrollToRowIndex?: number
  /** 触发滚动定位的递增信号。 */
  scrollToTick?: number
  /** 启用虚拟滚动的行数阈值（缺省时编辑态 30 行、只读态 60 行自动启用）。 */
  virtualThreshold?: number
  /** 表格无障碍标签。 */
  ariaLabel?: string
  /** 附加容器类名。 */
  className?: string
}

const DEFAULT_PAGE_SIZES = [10, 20, 50, 100, 200] as const

/**
 * `@daxiangme/form-react` 私有统一数据表格（`div` + CSS Grid + TanStack Table & Virtual）。
 *
 * 供行子表、数据选择对话框、引用查找与关联已有记录共用，保持与宿主 `DxListView` 一致的交互与外观。
 */
export function FormDataGrid<TData>({
  data,
  columns,
  getRowId,
  loading = false,
  error = null,
  onRetry,
  empty,
  filtered = false,
  onClearFilters,
  selectionMode = 'none',
  selectedIds,
  isRowSelectable,
  onSelectedIdsChange,
  onRowActivate,
  pagination,
  maxHeight = 420,
  editableCells = false,
  batchBar,
  summaryRow,
  scrollToRowIndex,
  scrollToTick = 0,
  virtualThreshold,
  ariaLabel,
  className,
}: FormDataGridProps<TData>) {
  'use no memo'

  const { messages } = useFormReactContext()
  const viewportFrameRef = useRef<HTMLDivElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const vTrackRef = useRef<HTMLDivElement | null>(null)
  const vThumbRef = useRef<HTMLDivElement | null>(null)
  const hTrackRef = useRef<HTMLDivElement | null>(null)
  const hThumbRef = useRef<HTMLDivElement | null>(null)
  const scrollIdleTimerRef = useRef<number | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const showSkeleton = useDelayedFlag(loading)

  const selectableRows = useMemo(
    () => data.filter((row) => (isRowSelectable ? isRowSelectable(row) : true)),
    [data, isRowSelectable],
  )

  const allSelected =
    selectionMode === 'multiple' &&
    selectableRows.length > 0 &&
    selectableRows.every((row, idx) => selectedIds?.has(getRowId(row, idx)))
  const someSelected =
    selectionMode === 'multiple' &&
    !allSelected &&
    selectableRows.some((row, idx) => selectedIds?.has(getRowId(row, idx)))

  const toggleAll = useCallback(() => {
    if (selectionMode !== 'multiple' || !onSelectedIdsChange) return
    const next = new Set(selectedIds ?? [])
    if (allSelected) {
      selectableRows.forEach((row, idx) => next.delete(getRowId(row, idx)))
    } else {
      selectableRows.forEach((row, idx) => next.add(getRowId(row, idx)))
    }
    onSelectedIdsChange(next)
  }, [allSelected, getRowId, onSelectedIdsChange, selectableRows, selectedIds, selectionMode])

  const toggleRow = useCallback(
    (row: TData, index: number) => {
      if (selectionMode === 'none' || !onSelectedIdsChange) return
      if (isRowSelectable && !isRowSelectable(row)) return
      const id = getRowId(row, index)
      if (selectionMode === 'single') {
        onSelectedIdsChange(new Set([id]))
        return
      }
      const next = new Set(selectedIds ?? [])
      if (next.has(id)) next.delete(id)
      else next.add(id)
      onSelectedIdsChange(next)
    },
    [getRowId, isRowSelectable, onSelectedIdsChange, selectedIds, selectionMode],
  )

  const mergedColumns = useMemo<FormDataGridColumn<TData>[]>(() => {
    if (selectionMode !== 'multiple') return [...columns]
    const selectionColumn: FormDataGridColumn<TData> = {
      id: '__select__',
      header: (
        <Checkbox
          checked={allSelected ? true : someSelected ? 'indeterminate' : false}
          onCheckedChange={toggleAll}
          aria-label={messages.selectAllCurrentPage}
        />
      ),
      width: 44,
      pin: 'start',
      align: 'center',
      cell: (row, rowIndex) => {
        const id = getRowId(row, rowIndex)
        const selectable = isRowSelectable ? isRowSelectable(row) : true
        return (
          <Checkbox
            checked={Boolean(selectedIds?.has(id))}
            disabled={!selectable}
            onCheckedChange={() => toggleRow(row, rowIndex)}
            onClick={(event) => event.stopPropagation()}
            aria-label={formatFormMessage(messages.selectRowLabel, { index: rowIndex + 1 })}
          />
        )
      },
    }
    return [selectionColumn, ...columns]
  }, [
    allSelected,
    columns,
    getRowId,
    isRowSelectable,
    messages.selectAllCurrentPage,
    messages.selectRowLabel,
    selectedIds,
    selectionMode,
    someSelected,
    toggleAll,
    toggleRow,
  ])

  const tanstackColumns = useMemo<ColumnDef<TData>[]>(
    () =>
      mergedColumns.map((col) => ({
        id: col.id,
        header: () => col.header,
        cell: (info) => col.cell(info.row.original, info.row.index),
      })),
    [mergedColumns],
  )

  // 组件首行已声明 'use no memo' 主动退出 React Compiler，避免 TanStack Table 实例被缓存导致陈旧视图（R-03）。
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data as TData[],
    columns: tanstackColumns,
    getRowId: (row, idx) => getRowId(row, idx),
    getCoreRowModel: getCoreRowModel(),
  })

  const rows = table.getRowModel().rows
  const effectiveVirtualThreshold = virtualThreshold ?? (editableCells ? 30 : 60)
  const enableVirtual = rows.length > effectiveVirtualThreshold
  const virtualizer = useVirtualizer({
    count: enableVirtual ? rows.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => (editableCells ? 52 : 44),
    overscan: editableCells ? 6 : 10,
  })

  const syncOverlayScrollbars = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const { scrollTop, scrollHeight, clientHeight, scrollLeft, scrollWidth, clientWidth } = el

    const vTrack = vTrackRef.current
    const vThumb = vThumbRef.current
    if (vTrack && vThumb) {
      const maxScrollY = scrollHeight - clientHeight
      if (maxScrollY > 1 && vTrack.clientHeight > 0) {
        vTrack.style.visibility = 'visible'
        const trackH = vTrack.clientHeight
        const thumbH = Math.max(28, Math.round((clientHeight / scrollHeight) * trackH))
        const offsetY = Math.round((scrollTop / maxScrollY) * Math.max(0, trackH - thumbH))
        vThumb.style.height = `${thumbH}px`
        vThumb.style.transform = `translate3d(0, ${offsetY}px, 0)`
      } else {
        vTrack.style.visibility = 'hidden'
      }
    }

    const hTrack = hTrackRef.current
    const hThumb = hThumbRef.current
    if (hTrack && hThumb) {
      const maxScrollX = scrollWidth - clientWidth
      if (maxScrollX > 1 && hTrack.clientWidth > 0) {
        hTrack.style.visibility = 'visible'
        const trackW = hTrack.clientWidth
        const thumbW = Math.max(36, Math.round((clientWidth / scrollWidth) * trackW))
        const offsetX = Math.round((scrollLeft / maxScrollX) * Math.max(0, trackW - thumbW))
        hThumb.style.width = `${thumbW}px`
        hThumb.style.transform = `translate3d(${offsetX}px, 0, 0)`
      } else {
        hTrack.style.visibility = 'hidden'
      }
    }
  }, [])

  const handleViewportScroll = useCallback(() => {
    syncOverlayScrollbars()
    const frame = viewportFrameRef.current
    if (!frame) return
    frame.dataset.scrolling = 'true'
    if (scrollIdleTimerRef.current !== null) window.clearTimeout(scrollIdleTimerRef.current)
    scrollIdleTimerRef.current = window.setTimeout(() => {
      if (viewportFrameRef.current) delete viewportFrameRef.current.dataset.scrolling
      scrollIdleTimerRef.current = null
    }, 700)
  }, [syncOverlayScrollbars])

  useEffect(() => {
    syncOverlayScrollbars()
    if (typeof ResizeObserver === 'undefined') return
    let rafId: number | null = null
    const scheduleSync = () => {
      if (rafId !== null) return
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        syncOverlayScrollbars()
      })
    }
    const observer = new ResizeObserver(scheduleSync)
    if (scrollRef.current) observer.observe(scrollRef.current)
    if (contentRef.current) observer.observe(contentRef.current)
    return () => {
      observer.disconnect()
      if (rafId !== null) window.cancelAnimationFrame(rafId)
      if (scrollIdleTimerRef.current !== null) {
        window.clearTimeout(scrollIdleTimerRef.current)
        scrollIdleTimerRef.current = null
      }
    }
  }, [syncOverlayScrollbars, rows.length, mergedColumns.length])

  const startThumbDrag = useCallback(
    (axis: 'y' | 'x', event: ReactPointerEvent<HTMLDivElement>) => {
      event.preventDefault()
      event.stopPropagation()
      const el = scrollRef.current
      const track = axis === 'y' ? vTrackRef.current : hTrackRef.current
      const thumb = axis === 'y' ? vThumbRef.current : hThumbRef.current
      if (!el || !track || !thumb) return
      const startCoord = axis === 'y' ? event.clientY : event.clientX
      const startScroll = axis === 'y' ? el.scrollTop : el.scrollLeft
      const maxScroll =
        axis === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
      const trackSpan =
        axis === 'y'
          ? track.clientHeight - thumb.clientHeight
          : track.clientWidth - thumb.clientWidth
      if (maxScroll <= 0 || trackSpan <= 0) return

      const onMove = (moveEvent: PointerEvent) => {
        const delta = (axis === 'y' ? moveEvent.clientY : moveEvent.clientX) - startCoord
        const nextScroll = startScroll + (delta / trackSpan) * maxScroll
        if (axis === 'y') el.scrollTop = nextScroll
        else el.scrollLeft = nextScroll
      }
      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [],
  )

  // 虚拟滚动或大数据下响应外部行定位请求（如提交校验自动定位到第 N 行或新增行滚动到底部）
  useEffect(() => {
    if (
      scrollToRowIndex === undefined ||
      scrollToRowIndex < 0 ||
      scrollToRowIndex >= rows.length ||
      scrollToTick <= 0
    ) {
      return
    }
    if (enableVirtual) {
      virtualizer.scrollToIndex(scrollToRowIndex, { align: 'center' })
      return
    }
    const targetEl = scrollRef.current?.querySelector(`[data-dxf-grid-row="${scrollToRowIndex}"]`)
    if (targetEl instanceof HTMLElement) {
      targetEl.scrollIntoView({ block: 'nearest' })
    }
  }, [enableVirtual, rows.length, scrollToRowIndex, scrollToTick, virtualizer])

  const gridTemplateColumns = useMemo(
    () =>
      mergedColumns
        .map((col) => {
          const min = col.minWidth ?? col.width ?? 140
          if (col.width && !col.grow) return `${col.width}px`
          return `minmax(${min}px, 1fr)`
        })
        .join(' '),
    [mergedColumns],
  )

  const pinOffsets = useMemo(() => {
    const startOffsets = new Map<string, number>()
    const endOffsets = new Map<string, number>()
    let startAcc = 0
    for (const col of mergedColumns) {
      if (col.pin === 'start') {
        startOffsets.set(col.id, startAcc)
        startAcc += col.width ?? col.minWidth ?? 140
      }
    }
    let endAcc = 0
    for (let i = mergedColumns.length - 1; i >= 0; i -= 1) {
      const col = mergedColumns[i]!
      if (col.pin === 'end') {
        endOffsets.set(col.id, endAcc)
        endAcc += col.width ?? col.minWidth ?? 140
      }
    }
    const lastStartId = [...startOffsets.keys()].at(-1)
    const firstEndId = [...endOffsets.keys()].at(-1)
    return { startOffsets, endOffsets, lastStartId, firstEndId }
  }, [mergedColumns])

  const handleGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (editableCells || rows.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((prev) => Math.min(rows.length - 1, prev + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((prev) => Math.max(0, prev - 1))
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActiveIndex(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActiveIndex(rows.length - 1)
    } else if (event.key === ' ' && selectionMode !== 'none') {
      event.preventDefault()
      const target = rows[activeIndex]
      if (target) toggleRow(target.original, target.index)
    } else if (event.key === 'Enter' && onRowActivate) {
      event.preventDefault()
      const target = rows[activeIndex]
      if (target) onRowActivate(target.original)
    } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a') {
      if (selectionMode === 'multiple') {
        event.preventDefault()
        toggleAll()
      }
    }
  }

  const skeletonRowCount = Math.max(rows.length, 4)
  const pageCount = pagination
    ? Math.max(1, Math.ceil(pagination.total / Math.max(1, pagination.pageSize)))
    : 1
  const showPagination = Boolean(pagination && pagination.total > pagination.pageSize)

  const renderRow = (rowIndex: number) => {
    const row = rows[rowIndex]!
    const rowId = getRowId(row.original, rowIndex)
    const isSelected = Boolean(selectedIds?.has(rowId))
    const isActive = !editableCells && rowIndex === activeIndex

    return (
      <div
        key={row.id}
        role="row"
        data-dxf-grid-row={rowIndex}
        aria-selected={selectionMode !== 'none' ? isSelected : undefined}
        data-active={isActive || undefined}
        onClick={() => {
          setActiveIndex(rowIndex)
          if (selectionMode === 'single') toggleRow(row.original, rowIndex)
        }}
        onDoubleClick={() => {
          if (selectionMode === 'single' && onRowActivate) onRowActivate(row.original)
        }}
        style={{ gridTemplateColumns, minHeight: 'var(--dx-form-row-height)' }}
        className={cn(
          'dxf:relative dxf:grid dxf:border-b dxf:border-border dxf:transition-colors dxf:duration-(--dx-form-duration-feedback)',
          editableCells ? 'dxf:items-start' : 'dxf:items-center',
          isSelected ? 'dxf:bg-selected' : 'dxf:bg-background dxf:hover:bg-hover',
          isActive &&
            'dxf:group-focus-visible/grid:after:pointer-events-none dxf:group-focus-visible/grid:after:absolute dxf:group-focus-visible/grid:after:inset-0 dxf:group-focus-visible/grid:after:ring-2 dxf:group-focus-visible/grid:after:ring-ring dxf:group-focus-visible/grid:after:ring-inset',
        )}
      >
        {row.getVisibleCells().map((cell, colIndex) => {
          const colSpec = mergedColumns[colIndex]!
          const isStart = colSpec.pin === 'start'
          const isEnd = colSpec.pin === 'end'
          return (
            <div
              key={cell.id}
              role="gridcell"
              style={{
                insetInlineStart: isStart ? pinOffsets.startOffsets.get(colSpec.id) : undefined,
                insetInlineEnd: isEnd ? pinOffsets.endOffsets.get(colSpec.id) : undefined,
              }}
              className={cn(
                'dxf:flex dxf:min-w-0 dxf:items-center dxf:px-3 dxf:text-body',
                editableCells ? 'dxf:min-h-[var(--dx-form-row-height)] dxf:py-2' : 'dxf:py-1.5',
                colSpec.align === 'right' && 'dxf:justify-end dxf:text-right',
                colSpec.align === 'center' && 'dxf:justify-center dxf:text-center',
                (isStart || isEnd) && 'dxf:sticky dxf:z-[1] dxf:bg-inherit',
                colSpec.id === pinOffsets.lastStartId && 'dxf:border-r dxf:border-border',
                colSpec.id === pinOffsets.firstEndId && 'dxf:border-l dxf:border-border',
              )}
            >
              <div className={cn('dxf:min-w-0 dxf:flex-1', !editableCells && 'dxf:truncate')}>
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div
      data-slot="data-grid"
      className={cn(
        'dxf:flex dxf:flex-col dxf:overflow-hidden dxf:rounded-control dxf:border dxf:border-border dxf:bg-background',
        className,
      )}
    >
      <div
        ref={viewportFrameRef}
        className="dxf:group/gridframe dxf:relative dxf:flex dxf:min-h-0 dxf:flex-1 dxf:overflow-hidden"
      >
        <div
          ref={scrollRef}
          role="grid"
          data-virtualized={enableVirtual ? 'true' : undefined}
          aria-label={ariaLabel}
          aria-busy={loading || undefined}
          aria-rowcount={pagination?.total ?? rows.length}
          tabIndex={editableCells ? undefined : 0}
          onKeyDown={handleGridKeyDown}
          onScroll={handleViewportScroll}
          style={{ maxHeight }}
          className="dxf-hide-scrollbar dxf:group/grid dxf:relative dxf:min-h-0 dxf:flex-1 dxf:overflow-auto dxf:outline-none"
        >
          <div ref={contentRef} className="dxf:w-max dxf:min-w-full">
            {/* 吸顶表头 */}
            <div
              role="row"
              style={{ gridTemplateColumns }}
              className="dxf:sticky dxf:top-0 dxf:z-[3] dxf:grid dxf:min-h-9 dxf:items-center dxf:border-b dxf:border-border dxf:bg-inset dxf:text-caption dxf:font-medium dxf:text-muted-foreground"
            >
              {table.getHeaderGroups()[0]?.headers.map((header, colIndex) => {
                const colSpec = mergedColumns[colIndex]!
                const isStart = colSpec.pin === 'start'
                const isEnd = colSpec.pin === 'end'
                return (
                  <div
                    key={header.id}
                    role="columnheader"
                    style={{
                      insetInlineStart: isStart
                        ? pinOffsets.startOffsets.get(colSpec.id)
                        : undefined,
                      insetInlineEnd: isEnd ? pinOffsets.endOffsets.get(colSpec.id) : undefined,
                    }}
                    className={cn(
                      'dxf:flex dxf:min-w-0 dxf:items-center dxf:px-3 dxf:py-2',
                      colSpec.align === 'right' && 'dxf:justify-end dxf:text-right',
                      colSpec.align === 'center' && 'dxf:justify-center dxf:text-center',
                      (isStart || isEnd) && 'dxf:sticky dxf:z-[4] dxf:bg-inset',
                      colSpec.id === pinOffsets.lastStartId && 'dxf:border-r dxf:border-border',
                      colSpec.id === pinOffsets.firstEndId && 'dxf:border-l dxf:border-border',
                    )}
                  >
                    <span className="dxf:truncate">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </span>
                  </div>
                )
              })}
            </div>

            {/* 骨架 / 错误 / 空态 / 数据行 */}
            {showSkeleton ? (
              <div>
                {Array.from({ length: skeletonRowCount }).map((_, idx) => (
                  <div
                    key={`sk-${idx}`}
                    style={{ gridTemplateColumns, minHeight: 'var(--dx-form-row-height)' }}
                    className="dxf:grid dxf:items-center dxf:border-b dxf:border-border"
                  >
                    {mergedColumns.map((col) => (
                      <div key={col.id} className="dxf:px-3">
                        <Skeleton className="dxf:h-4 dxf:w-3/4" />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="dxf:sticky dxf:left-0">
                <FormErrorState
                  message={error.message}
                  code={error.code}
                  traceId={error.traceId}
                  onRetry={onRetry}
                />
              </div>
            ) : rows.length === 0 ? (
              <div className="dxf:sticky dxf:left-0">
                {filtered ? (
                  <FormEmptyState filtered onClearFilters={onClearFilters} />
                ) : (
                  (empty ?? <FormEmptyState />)
                )}
              </div>
            ) : enableVirtual ? (
              <div
                data-slot="data-grid-virtual-body"
                style={{ height: `${virtualizer.getTotalSize()}px`, position: 'relative' }}
              >
                {virtualizer.getVirtualItems().map((virtualRow) => (
                  <div
                    key={virtualRow.key}
                    data-index={virtualRow.index}
                    ref={virtualizer.measureElement}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    {renderRow(virtualRow.index)}
                  </div>
                ))}
              </div>
            ) : (
              <div>{rows.map((_row, rowIndex) => renderRow(rowIndex))}</div>
            )}

            {/* 吸底合计行 */}
            {summaryRow && rows.length > 0 && !showSkeleton && !error ? (
              <div
                role="row"
                data-slot="data-grid-summary"
                style={{ gridTemplateColumns }}
                className="dxf:sticky dxf:bottom-0 dxf:z-[3] dxf:grid dxf:min-h-10 dxf:items-center dxf:border-t dxf:border-border dxf:bg-inset dxf:text-body dxf:font-semibold dxf:text-foreground"
              >
                {mergedColumns.map((colSpec) => {
                  const isStart = colSpec.pin === 'start'
                  const isEnd = colSpec.pin === 'end'
                  return (
                    <div
                      key={`summary-${colSpec.id}`}
                      role="gridcell"
                      style={{
                        insetInlineStart: isStart
                          ? pinOffsets.startOffsets.get(colSpec.id)
                          : undefined,
                        insetInlineEnd: isEnd ? pinOffsets.endOffsets.get(colSpec.id) : undefined,
                      }}
                      className={cn(
                        'dxf:flex dxf:min-w-0 dxf:items-center dxf:px-3 dxf:py-2 dxf:tabular-nums',
                        colSpec.align === 'right' && 'dxf:justify-end dxf:text-right',
                        colSpec.align === 'center' && 'dxf:justify-center dxf:text-center',
                        (isStart || isEnd) && 'dxf:sticky dxf:z-[4] dxf:bg-inset',
                        colSpec.id === pinOffsets.lastStartId && 'dxf:border-r dxf:border-border',
                        colSpec.id === pinOffsets.firstEndId && 'dxf:border-l dxf:border-border',
                      )}
                    >
                      <span className="dxf:truncate">{summaryRow[colSpec.id] ?? ''}</span>
                    </div>
                  )
                })}
              </div>
            ) : null}
          </div>

          {batchBar}
        </div>

        {/* 悬浮覆盖滚动条：不占用表格右侧与底部空间，不产生白边留白 */}
        <div
          ref={vTrackRef}
          aria-hidden="true"
          style={{ visibility: 'hidden' }}
          className="dxf:pointer-events-none dxf:absolute dxf:top-1 dxf:right-0.5 dxf:bottom-1 dxf:z-20 dxf:flex dxf:w-2 dxf:justify-end dxf:opacity-0 dxf:transition-opacity dxf:duration-150 dxf:group-hover/gridframe:opacity-100 dxf:group-data-[scrolling=true]/gridframe:opacity-100"
        >
          <div
            ref={vThumbRef}
            onPointerDown={(event) => startThumbDrag('y', event)}
            className="dxf:pointer-events-auto dxf:w-1.5 dxf:cursor-pointer dxf:rounded-full dxf:bg-foreground/25 dxf:transition-colors dxf:hover:bg-foreground/45"
          />
        </div>
        <div
          ref={hTrackRef}
          aria-hidden="true"
          style={{ visibility: 'hidden' }}
          className="dxf:pointer-events-none dxf:absolute dxf:right-2 dxf:bottom-0.5 dxf:left-1 dxf:z-20 dxf:flex dxf:h-2 dxf:items-end dxf:opacity-0 dxf:transition-opacity dxf:duration-150 dxf:group-hover/gridframe:opacity-100 dxf:group-data-[scrolling=true]/gridframe:opacity-100"
        >
          <div
            ref={hThumbRef}
            onPointerDown={(event) => startThumbDrag('x', event)}
            className="dxf:pointer-events-auto dxf:h-1.5 dxf:cursor-pointer dxf:rounded-full dxf:bg-foreground/25 dxf:transition-colors dxf:hover:bg-foreground/45"
          />
        </div>
      </div>

      {/* 分页栏（遵循 UI-23） */}
      {showPagination && pagination ? (
        <div
          data-slot="data-grid-pagination"
          className="dxf:flex dxf:flex-wrap dxf:items-center dxf:justify-between dxf:gap-2 dxf:border-t dxf:border-border dxf:bg-background dxf:px-3 dxf:py-2 dxf:text-caption dxf:text-muted-foreground"
        >
          <span>{formatFormMessage(messages.totalRows, { count: pagination.total })}</span>
          <div className="dxf:flex dxf:items-center dxf:gap-2">
            <Select
              value={String(pagination.pageSize)}
              onValueChange={(nextSize) => pagination.onChange(1, Number(nextSize))}
            >
              <SelectTrigger className="dxf:h-7 dxf:w-24 dxf:text-caption">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {(pagination.pageSizeOptions ?? DEFAULT_PAGE_SIZES).map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size} {messages.pageSizeSuffix}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button
              size="icon-sm"
              variant="outline"
              disabled={pagination.page <= 1}
              aria-label={messages.prevPage}
              onClick={() => pagination.onChange(pagination.page - 1, pagination.pageSize)}
            >
              <FormIcon icon="ri:arrow-left-s-line" />
            </Button>
            <span className="dxf:min-w-12 dxf:text-center dxf:text-foreground">
              {pagination.page} / {pageCount}
            </span>
            <Button
              size="icon-sm"
              variant="outline"
              disabled={pagination.page >= pageCount}
              aria-label={messages.nextPage}
              onClick={() => pagination.onChange(pagination.page + 1, pagination.pageSize)}
            >
              <FormIcon icon="ri:arrow-right-s-line" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
