import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  createDesignerRuntimeFeedbackKey,
  designerFieldLabelI18nKey,
  isDesignerFieldDetailPresentation,
  projectDesignerSubtableColumns,
  resolveDesignerLocalizedText,
  type DesignerCollectionScope,
  type DesignerContainerNode,
  type DesignerDocument,
  type DesignerRelationCandidate,
  type DesignerRuntimeAdapters,
  type DesignerRuntimeRow,
  type DesignerRuntimeSession,
  type DesignerRuntimeSnapshot,
  type FormPickerProviderMap,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { useRuntimeSessionSnapshot } from '../hooks/use-runtime-session'
import { formatFormMessage } from '../lib/messages'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { ConfirmAlertDialog } from '../ui/alert-dialog'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { Input } from '../ui/input'
import { FormBatchBar } from '../primitives/BatchBar'
import { FormDataGrid, type FormDataGridColumn } from '../primitives/DataGrid'
import { FormRowActions } from '../primitives/RowActions'
import { FormEmptyState } from '../primitives/StateViews'
import { DetailFieldView } from '../controls/DetailFieldView'
import { FieldControl } from '../controls/FieldControl'

/** 子表容器渲染属性。 */
export interface SubtableContainerProps {
  /** 子表容器布局节点（`row-subtable` 或 `block-subtable`）。 */
  container: DesignerContainerNode
  /** 当前文档。 */
  document: DesignerDocument
  /** 当前运行会话。 */
  session: DesignerRuntimeSession
  /** 当前会话快照。 */
  snapshot: DesignerRuntimeSnapshot
  /** 父行客户端身份。 */
  parentRowKey: string
  /** 宿主能力端口覆写，缺省时读取 `session.adapters`。 */
  adapters?: DesignerRuntimeAdapters
  /** 宿主选择器注册表覆写，缺省时读取 `session.pickerProviders`。 */
  pickerProviders?: FormPickerProviderMap
  /** 触发跨页错误定位的递增信号（R-33）。 */
  errorFocusTick?: number
  /** 运行警告回调。 */
  onWarning?: (message: string) => void
  /** 可选自定义嵌套子节点渲染器（用于块子表草稿弹窗内字段渲染）。 */
  renderRowForm?: (draftSession: DesignerRuntimeSession, rowKey: string) => React.ReactNode
}

/**
 * 行子表与块子表统一容器（严格遵循 UI 规范 §5.2 与 §5.3）。
 *
 * - `row-subtable`：采用 `FormDataGrid` + 粘性操作列 `FormRowActions` + 批量条胶囊 `FormBatchBar` + 客户端分页 + 删前确认。
 * - `block-subtable`：每行渲染为内嵌块（`bg-inset rounded-card`，不嵌套卡片），右上角 `FormRowActions`，支持草稿弹窗编辑。
 */
export function SubtableContainer({
  container,
  document,
  session,
  snapshot,
  parentRowKey,
  adapters,
  pickerProviders,
  errorFocusTick = 0,
  onWarning,
}: SubtableContainerProps) {
  const { messages, locale } = useFormReactContext()
  const effectiveAdapters = adapters ?? session.adapters
  const effectivePickers = pickerProviders ?? session.pickerProviders
  const scope = session.scopeFor(container.id, parentRowKey)
  const collection = session.readCollection(scope)
  const policy = session.readPolicy(scope)
  const isReadOnly = session.mode === 'READ_ONLY' || session.mode === 'DETAIL' || !policy.editable
  const isBlock = container.componentType === 'block-subtable'

  const relation = document.dataSchema.relations.find(
    (item) => item.code === container.configuration.relationCode,
  )
  const isManyToMany = relation?.kind === 'MANY_TO_MANY'
  const columns = useMemo(
    () => projectDesignerSubtableColumns(container, document.dataSchema.fields),
    [container, document.dataSchema.fields],
  )
  const fieldById = useMemo(
    () => new Map(document.dataSchema.fields.map((field) => [field.id, field])),
    [document.dataSchema.fields],
  )

  const allowCreate = container.configuration.allowCreate !== false
  const allowDelete = container.configuration.allowDelete !== false
  const allowCopy = container.configuration.allowCopy !== false
  const showIndex = container.configuration.showIndex !== false
  const paginationEnabled = container.configuration.pagination === true
  const showSummary = !isBlock && container.configuration.showSummary === true
  const summaryMethod = container.configuration.summaryMethod === 'AVG' ? 'AVG' : 'SUM'
  const blockDialogOnly = isBlock && container.configuration.deepEditMode === 'DIALOG'
  const tableMaxHeight =
    typeof container.configuration.maxHeight === 'number' &&
    Number.isFinite(container.configuration.maxHeight) &&
    container.configuration.maxHeight >= 180
      ? container.configuration.maxHeight
      : 420

  const defaultPageSize =
    typeof container.configuration.pageSize === 'number' && container.configuration.pageSize > 0
      ? container.configuration.pageSize
      : 10
  const [pageSize, setPageSize] = useState(defaultPageSize)
  const [pageSelection, setPageSelection] = useState({ page: 1, forErrorSig: '', forTick: 0 })
  const [scrollToAdded, setScrollToAdded] = useState({ index: -1, tick: 0 })
  const [selectedRowKeys, setSelectedRowKeys] = useState<Set<string>>(() => new Set())
  const [pendingDeleteRow, setPendingDeleteRow] = useState<{
    rowKey: string
    unlink: boolean
  } | null>(null)
  const [linkDialogOpen, setLinkDialogOpen] = useState(false)

  // 计算当前子表存在校验错误的首个行下标与错误签名，用于纯推导自动翻页/虚拟滚动定位（R-33，无 Effect setState）
  const { firstErrorRowIndex, errorSig } = useMemo(() => {
    const errorKeys: string[] = []
    let firstIdx = -1
    collection.rows.forEach((row, idx) => {
      for (const col of columns) {
        const key = createDesignerRuntimeFeedbackKey(row.clientRowKey, col.fieldId)
        if (snapshot.feedbacks[key]?.error) {
          if (firstIdx === -1) firstIdx = idx
          errorKeys.push(key)
        }
      }
    })
    return { firstErrorRowIndex: firstIdx, errorSig: errorKeys.join('|') }
  }, [collection.rows, columns, snapshot.feedbacks])

  const totalRows = collection.rows.length
  const totalPages = Math.max(1, Math.ceil(totalRows / Math.max(1, pageSize)))
  const shouldAutoFlipToError =
    paginationEnabled &&
    firstErrorRowIndex >= 0 &&
    (pageSelection.forErrorSig !== errorSig || pageSelection.forTick !== errorFocusTick)
  const targetPage = shouldAutoFlipToError
    ? Math.floor(firstErrorRowIndex / Math.max(1, pageSize)) + 1
    : pageSelection.page
  const safePage = Math.max(1, Math.min(targetPage, totalPages))
  const visibleRows = useMemo(
    () =>
      paginationEnabled
        ? collection.rows.slice((safePage - 1) * pageSize, safePage * pageSize)
        : collection.rows,
    [collection.rows, paginationEnabled, safePage, pageSize],
  )

  const canCreate = !isReadOnly && allowCreate && policy.operations.CREATE === true && !isManyToMany
  const canLink = !isReadOnly && policy.operations.LINK === true && isManyToMany
  const canLoad = collection.loadState === 'UNLOADED' || collection.loadState === 'FAILED'
  const canSelectRows = !isReadOnly && allowDelete

  const handleAddRow = async () => {
    const res = await session.dispatch({ type: 'CREATE_ROW', scope })
    if (!res.ok && res.issues[0]) {
      onWarning?.(res.issues[0].message)
      return
    }
    const nextTotal = totalRows + 1
    if (paginationEnabled) {
      setPageSelection({
        page: Math.max(1, Math.ceil(nextTotal / Math.max(1, pageSize))),
        forErrorSig: errorSig,
        forTick: errorFocusTick,
      })
    } else {
      setScrollToAdded((prev) => ({ index: nextTotal - 1, tick: prev.tick + 1 }))
    }
  }

  const handleDeleteRow = useCallback(
    async (row: DesignerRuntimeRow, unlink: boolean) => {
      const hasValues = Object.values(row.values).some(
        (val) => val !== null && val !== undefined && val !== '',
      )
      if (hasValues) {
        setPendingDeleteRow({ rowKey: row.clientRowKey, unlink })
        return
      }
      const res = await session.dispatch({
        type: unlink ? 'UNLINK' : 'DELETE_ROW',
        rowKey: row.clientRowKey,
      })
      if (!res.ok && res.issues[0]) onWarning?.(res.issues[0].message)
    },
    [onWarning, session],
  )

  const confirmDelete = async () => {
    if (!pendingDeleteRow) return
    const { rowKey, unlink } = pendingDeleteRow
    setPendingDeleteRow(null)
    const res = await session.dispatch({ type: unlink ? 'UNLINK' : 'DELETE_ROW', rowKey })
    if (!res.ok && res.issues[0]) onWarning?.(res.issues[0].message)
    setSelectedRowKeys((prev) => {
      const next = new Set(prev)
      next.delete(rowKey)
      return next
    })
  }

  const handleBatchDelete = async () => {
    for (const rowKey of [...selectedRowKeys]) {
      const res = await session.dispatch({
        type: isManyToMany ? 'UNLINK' : 'DELETE_ROW',
        rowKey,
      })
      if (!res.ok && res.issues[0]) onWarning?.(res.issues[0].message)
    }
    setSelectedRowKeys(new Set())
  }

  const handleLoadCollection = async (more = false) => {
    const res = await session.dispatch({ type: 'LOAD_COLLECTION', scope, more })
    if (!res.ok && res.issues[0]) onWarning?.(res.issues[0].message)
  }

  const subtableTitle =
    typeof container.configuration.title === 'string' && container.configuration.title
      ? container.configuration.title
      : isBlock
        ? messages.defaultBlockSubtableTitle
        : messages.defaultRowSubtableTitle

  const gridColumns = useMemo<FormDataGridColumn<DesignerRuntimeRow>[]>(() => {
    const indexCol: FormDataGridColumn<DesignerRuntimeRow> = {
      id: '__index__',
      header: '#',
      width: 56,
      pin: 'start',
      align: 'center',
      cell: (_row, idx) => (
        <span className="dxf:text-caption dxf:text-muted-foreground">
          {(paginationEnabled ? (safePage - 1) * pageSize : 0) + idx + 1}
        </span>
      ),
    }
    const dataCols: FormDataGridColumn<DesignerRuntimeRow>[] = columns.map((col, idx) => {
      const field = fieldById.get(col.fieldId)
      const colLabel = field
        ? resolveDesignerLocalizedText(
            document.i18n,
            designerFieldLabelI18nKey(field.key),
            locale,
            col.label,
          )
        : col.label
      return {
        id: col.columnId,
        header: (
          <span className="dxf:inline-flex dxf:items-center dxf:gap-1">
            {field?.required && !isReadOnly ? <span className="dxf:text-danger">*</span> : null}
            <span>{colLabel}</span>
          </span>
        ),
        width: col.width,
        minWidth: col.minWidth ?? 160,
        grow: !col.width && idx === 0,
        align: col.componentType === 'number' || col.semanticType === 'NUMBER' ? 'right' : 'left',
        cell: (row) => {
          if (!field) return messages.emptyValue
          const fieldState = session.readFieldState(row.clientRowKey, field.id)
          if (!fieldState.visible) return messages.emptyValue
          const feedbackKey = createDesignerRuntimeFeedbackKey(row.clientRowKey, field.id)
          const feedback = snapshot.feedbacks[feedbackKey]
          const val = row.values[field.id]
          const isFieldDetail = isDesignerFieldDetailPresentation({
            mode: session.mode,
            accessLevel: fieldState.accessLevel,
          })
          if (isFieldDetail) {
            return (
              <div data-dxf-field-key={feedbackKey}>
                <DetailFieldView
                  field={field}
                  value={val}
                  assetAdapter={effectiveAdapters.asset}
                  adapterContext={session.adapterContext}
                  onWarning={onWarning}
                />
              </div>
            )
          }
          return (
            <div
              data-dxf-field-key={feedbackKey}
              data-dxf-field-error={feedback?.error ? 'true' : undefined}
              className="dxf:flex dxf:w-full dxf:flex-col dxf:gap-1"
            >
              <FieldControl
                field={field}
                value={val}
                mode={session.mode}
                disabled={fieldState.disabled}
                invalid={Boolean(feedback?.error)}
                adapters={effectiveAdapters}
                pickerProviders={effectivePickers}
                adapterContext={session.adapterContext}
                onWarning={onWarning}
                onChange={(nextVal, assignedSource) => {
                  void session.dispatch({
                    type: 'SET_FIELD',
                    rowKey: row.clientRowKey,
                    fieldId: field.id,
                    value: nextVal,
                  })
                  if (assignedSource) {
                    void session.dispatch({
                      type: 'APPLY_FIELD_ASSIGNMENTS',
                      rowKey: row.clientRowKey,
                      sourceFieldId: field.id,
                      source: assignedSource,
                    })
                  }
                }}
                onBlur={() => {
                  void session.validate({
                    rowKey: row.clientRowKey,
                    fieldId: field.id,
                    trigger: 'BLUR',
                  })
                }}
              />
              {feedback?.error ? (
                <span role="alert" aria-live="polite" className="dxf:text-caption dxf:text-danger">
                  {feedback.error}
                </span>
              ) : null}
            </div>
          )
        },
      }
    })

    const leadingCols = showIndex ? [indexCol] : []
    if (isReadOnly) return [...leadingCols, ...dataCols]

    const actionCol: FormDataGridColumn<DesignerRuntimeRow> = {
      id: '__actions__',
      header: messages.actionsColumn,
      width: 184,
      pin: 'end',
      align: 'right',
      cell: (row) => {
        const rowPolicy = session.readPolicy(scope, row.clientRowKey)
        return (
          <FormRowActions
            items={[
              {
                key: 'draft',
                label: messages.dialogEdit,
                hidden: !rowPolicy.editable,
                onClick: () => {
                  void session.dispatch({ type: 'BEGIN_DRAFT', rowKey: row.clientRowKey })
                },
              },
              {
                key: 'copy',
                label: messages.copy,
                hidden: !allowCopy || isManyToMany || rowPolicy.operations.CREATE !== true,
                onClick: () => {
                  void session.dispatch({ type: 'COPY_ROW', rowKey: row.clientRowKey })
                },
              },
              {
                key: 'remove',
                label: isManyToMany ? messages.unlink : messages.delete,
                icon: isManyToMany ? 'ri:link' : 'ri:delete-bin-line',
                danger: true,
                hidden:
                  !allowDelete ||
                  (isManyToMany
                    ? rowPolicy.operations.UNLINK !== true
                    : rowPolicy.operations.DELETE !== true),
                onClick: () => void handleDeleteRow(row, isManyToMany),
              },
            ]}
          />
        )
      },
    }
    return [...leadingCols, ...dataCols, actionCol]
  }, [
    allowCopy,
    allowDelete,
    columns,
    document.i18n,
    effectiveAdapters,
    effectivePickers,
    fieldById,
    handleDeleteRow,
    isManyToMany,
    isReadOnly,
    locale,
    messages.actionsColumn,
    messages.copy,
    messages.delete,
    messages.dialogEdit,
    messages.emptyValue,
    messages.unlink,
    onWarning,
    pageSize,
    paginationEnabled,
    safePage,
    scope,
    session,
    showIndex,
    snapshot.feedbacks,
  ])

  const summaryRow = useMemo<Record<string, React.ReactNode> | undefined>(() => {
    if (!showSummary || collection.rows.length === 0) return undefined
    const labelText = summaryMethod === 'AVG' ? '平均' : '合计'
    const result: Record<string, React.ReactNode> = {}
    const labelKey = showIndex ? '__index__' : canSelectRows ? '__select__' : columns[0]?.columnId
    if (labelKey) {
      result[labelKey] = <span className="dxf:text-caption dxf:font-semibold">{labelText}</span>
    }
    for (const col of columns) {
      const isNumeric = col.componentType === 'number' || col.semanticType === 'NUMBER'
      if (!isNumeric) continue
      let sum = 0
      let count = 0
      for (const row of collection.rows) {
        const raw = row.values[col.fieldId]
        if (raw === null || raw === undefined || raw === '') continue
        const num = typeof raw === 'number' ? raw : Number(raw)
        if (Number.isFinite(num)) {
          sum += num
          count += 1
        }
      }
      const value = summaryMethod === 'AVG' ? (count > 0 ? sum / count : 0) : sum
      const field = fieldById.get(col.fieldId)
      const precision =
        typeof field?.configuration.precision === 'number' && field.configuration.precision >= 0
          ? field.configuration.precision
          : undefined
      const prefix =
        typeof field?.configuration.currencyPrefix === 'string'
          ? field.configuration.currencyPrefix
          : ''
      const useThousands = field?.configuration.thousandsSeparator === true
      const formatted = formatSummaryNumber(value, precision, useThousands)
      result[col.columnId] = `${prefix}${formatted}`
    }
    return result
  }, [canSelectRows, collection.rows, columns, fieldById, showIndex, showSummary, summaryMethod])

  const activeDraft =
    snapshot.activeDraft &&
    collection.rows.some((row) => row.clientRowKey === snapshot.activeDraft?.rowKey)
      ? snapshot.activeDraft
      : undefined
  const draftSession = activeDraft ? session.getDraft(activeDraft.draftId) : undefined

  return (
    <section data-slot="subtable" className="dxf:flex dxf:flex-col dxf:gap-2">
      {/* 顶部一行工具栏（遵循 UI 规范 §5.2） */}
      <div className="dxf:flex dxf:flex-wrap dxf:items-center dxf:justify-between dxf:gap-2">
        <div className="dxf:flex dxf:items-center dxf:gap-2">
          <h4 className="dxf:m-0 dxf:text-body dxf:font-semibold dxf:text-foreground">
            {subtableTitle}
          </h4>
          <span className="dxf:text-caption dxf:text-muted-foreground">
            {formatFormMessage(messages.totalRows, { count: collection.totalCount ?? totalRows })}
          </span>
        </div>
        <div className="dxf:flex dxf:shrink-0 dxf:items-center dxf:gap-2">
          {canLoad ? (
            <Button
              variant="outline"
              loading={collection.loadState === 'LOADING'}
              onClick={() => void handleLoadCollection(false)}
            >
              <FormIcon icon="ri:refresh-line" slot="inline-start" />
              {collection.loadState === 'FAILED' ? messages.retry : messages.loadData}
            </Button>
          ) : null}
          {canLink ? (
            <Button variant="outline" onClick={() => setLinkDialogOpen(true)}>
              <FormIcon icon="ri:link" slot="inline-start" />
              {messages.linkExisting}
            </Button>
          ) : null}
          {canCreate ? (
            <Button onClick={() => void handleAddRow()}>
              <FormIcon icon="ri:add-line" slot="inline-start" />
              {messages.add}
            </Button>
          ) : null}
        </div>
      </div>

      {/* 块子表（UI 规范 §5.3：每行内嵌块，不嵌套卡片） */}
      {isBlock ? (
        <div className="dxf:flex dxf:flex-col dxf:gap-3">
          {collection.rows.length === 0 ? (
            <FormEmptyState
              action={
                canCreate ? (
                  <Button variant="outline" size="sm" onClick={() => void handleAddRow()}>
                    <FormIcon icon="ri:add-line" slot="inline-start" />
                    {messages.addBlockItem}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            visibleRows.map((row, idx) => {
              const rowPolicy = session.readPolicy(scope, row.clientRowKey)
              const displayIndex = (paginationEnabled ? (safePage - 1) * pageSize : 0) + idx + 1
              return (
                <div
                  key={row.clientRowKey}
                  className="dxf:flex dxf:flex-col dxf:gap-3 dxf:rounded-card dxf:bg-inset dxf:p-(--dx-form-group-padding)"
                >
                  <div className="dxf:flex dxf:items-center dxf:justify-between dxf:gap-2">
                    <span className="dxf:text-body dxf:font-medium dxf:text-foreground">
                      {formatFormMessage(messages.blockItemTitle, { index: displayIndex })}
                    </span>
                    {!isReadOnly ? (
                      <FormRowActions
                        items={[
                          {
                            key: 'draft',
                            label: messages.dialogEdit,
                            hidden: !rowPolicy.editable,
                            onClick: () => {
                              void session.dispatch({
                                type: 'BEGIN_DRAFT',
                                rowKey: row.clientRowKey,
                              })
                            },
                          },
                          {
                            key: 'copy',
                            label: messages.copy,
                            hidden:
                              !allowCopy || isManyToMany || rowPolicy.operations.CREATE !== true,
                            onClick: () => {
                              void session.dispatch({ type: 'COPY_ROW', rowKey: row.clientRowKey })
                            },
                          },
                          {
                            key: 'remove',
                            label: isManyToMany ? messages.unlink : messages.delete,
                            danger: true,
                            hidden:
                              !allowDelete ||
                              (isManyToMany
                                ? rowPolicy.operations.UNLINK !== true
                                : rowPolicy.operations.DELETE !== true),
                            onClick: () => void handleDeleteRow(row, isManyToMany),
                          },
                        ]}
                      />
                    ) : null}
                  </div>
                  <div className="dxf-block-subtable-grid">
                    {columns.map((col) => {
                      const field = fieldById.get(col.fieldId)
                      if (!field) return null
                      const fieldState = session.readFieldState(row.clientRowKey, field.id)
                      if (!fieldState.visible) return null
                      const feedbackKey = createDesignerRuntimeFeedbackKey(
                        row.clientRowKey,
                        field.id,
                      )
                      const feedback = snapshot.feedbacks[feedbackKey]
                      const isFieldDetail =
                        blockDialogOnly ||
                        isDesignerFieldDetailPresentation({
                          mode: session.mode,
                          accessLevel: fieldState.accessLevel,
                        })
                      const fieldLabel = resolveDesignerLocalizedText(
                        document.i18n,
                        designerFieldLabelI18nKey(field.key),
                        locale,
                        field.label,
                      )
                      return (
                        <div
                          key={field.id}
                          data-dxf-field-key={feedbackKey}
                          data-dxf-field-error={feedback?.error ? 'true' : undefined}
                          className="dxf:flex dxf:flex-col dxf:gap-1"
                        >
                          <label className="dxf:text-caption dxf:font-medium dxf:text-muted-foreground">
                            {fieldState.required && !isFieldDetail ? (
                              <span className="dxf:mr-0.5 dxf:text-danger">*</span>
                            ) : null}
                            {fieldLabel}
                          </label>
                          {isFieldDetail ? (
                            <DetailFieldView
                              field={field}
                              value={row.values[field.id]}
                              assetAdapter={effectiveAdapters.asset}
                              adapterContext={session.adapterContext}
                              onWarning={onWarning}
                            />
                          ) : (
                            <FieldControl
                              field={field}
                              value={row.values[field.id]}
                              mode={session.mode}
                              disabled={fieldState.disabled}
                              invalid={Boolean(feedback?.error)}
                              adapters={effectiveAdapters}
                              pickerProviders={effectivePickers}
                              adapterContext={session.adapterContext}
                              onWarning={onWarning}
                              onChange={(nextVal) => {
                                void session.dispatch({
                                  type: 'SET_FIELD',
                                  rowKey: row.clientRowKey,
                                  fieldId: field.id,
                                  value: nextVal,
                                })
                              }}
                              onBlur={() => {
                                void session.validate({
                                  rowKey: row.clientRowKey,
                                  fieldId: field.id,
                                  trigger: 'BLUR',
                                })
                              }}
                            />
                          )}
                          {feedback?.error ? (
                            <span
                              role="alert"
                              aria-live="polite"
                              className="dxf:text-caption dxf:text-danger"
                            >
                              {feedback.error}
                            </span>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })
          )}
        </div>
      ) : (
        <FormDataGrid
          data={visibleRows}
          columns={gridColumns}
          getRowId={(row) => row.clientRowKey}
          loading={collection.loadState === 'LOADING'}
          error={collection.error ? { message: collection.error } : null}
          onRetry={() => void handleLoadCollection(false)}
          editableCells={!isReadOnly}
          maxHeight={tableMaxHeight}
          summaryRow={summaryRow}
          scrollToRowIndex={
            !paginationEnabled
              ? errorFocusTick > 0 && firstErrorRowIndex >= 0
                ? firstErrorRowIndex
                : scrollToAdded.index
              : undefined
          }
          scrollToTick={
            !paginationEnabled
              ? errorFocusTick > 0 && firstErrorRowIndex >= 0
                ? errorFocusTick
                : scrollToAdded.tick
              : 0
          }
          selectionMode={canSelectRows ? 'multiple' : 'none'}
          selectedIds={selectedRowKeys}
          onSelectedIdsChange={setSelectedRowKeys}
          empty={
            <FormEmptyState
              action={
                canCreate ? (
                  <Button variant="outline" size="sm" onClick={() => void handleAddRow()}>
                    <FormIcon icon="ri:add-line" slot="inline-start" />
                    {messages.addTableRow}
                  </Button>
                ) : undefined
              }
            />
          }
          pagination={
            paginationEnabled
              ? {
                  page: safePage,
                  pageSize,
                  total: totalRows,
                  onChange: (nextPage, nextSize) => {
                    setPageSelection({
                      page: nextPage,
                      forErrorSig: errorSig,
                      forTick: errorFocusTick,
                    })
                    setPageSize(nextSize)
                  },
                }
              : undefined
          }
          batchBar={
            canSelectRows ? (
              <FormBatchBar
                selectedCount={selectedRowKeys.size}
                primaryAction={{
                  key: 'batch-delete',
                  label: isManyToMany ? messages.unlink : messages.delete,
                  icon: isManyToMany ? 'ri:link' : 'ri:delete-bin-line',
                  danger: true,
                  onClick: () => void handleBatchDelete(),
                }}
                onClearSelection={() => setSelectedRowKeys(new Set())}
              />
            ) : undefined
          }
          ariaLabel={subtableTitle}
        />
      )}

      {collection.hasMore ? (
        <div className="dxf:flex dxf:justify-center">
          <Button
            variant="outline"
            size="sm"
            loading={collection.loadState === 'LOADING'}
            onClick={() => void handleLoadCollection(true)}
          >
            {messages.loadMore}
          </Button>
        </div>
      ) : null}

      <ConfirmAlertDialog
        open={Boolean(pendingDeleteRow)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteRow(null)
        }}
        title={pendingDeleteRow?.unlink ? messages.confirmUnlinkTitle : messages.confirmDeleteTitle}
        description={messages.confirmDeleteDescription}
        confirmText={pendingDeleteRow?.unlink ? messages.unlink : messages.delete}
        destructive
        onConfirm={() => void confirmDelete()}
      />

      {activeDraft && draftSession ? (
        <DraftRowEditDialog
          title={formatFormMessage(messages.subtableEditTitle, { title: subtableTitle })}
          columns={columns}
          fieldById={fieldById}
          draftSession={draftSession}
          rowKey={activeDraft.rowKey}
          adapters={effectiveAdapters}
          pickerProviders={effectivePickers}
          onCancel={() => {
            void session.dispatch({ type: 'CANCEL_DRAFT', draftId: activeDraft.draftId })
          }}
          onConfirm={() => {
            void session.dispatch({ type: 'CONFIRM_DRAFT', draftId: activeDraft.draftId })
          }}
          onWarning={onWarning}
        />
      ) : null}

      {isManyToMany ? (
        <LinkCandidatesDialog
          open={linkDialogOpen}
          onOpenChange={setLinkDialogOpen}
          title={`${subtableTitle} · ${messages.linkExisting}`}
          session={session}
          scope={scope}
          existingIdentities={
            new Set(
              collection.rows
                .map((row) => row.target?.identity)
                .filter((id): id is string => Boolean(id)),
            )
          }
          onWarning={onWarning}
        />
      ) : null}
    </section>
  )
}

function DraftRowEditDialog({
  title,
  columns,
  fieldById,
  draftSession,
  rowKey,
  adapters,
  pickerProviders,
  onCancel,
  onConfirm,
  onWarning,
}: {
  title: string
  columns: ReturnType<typeof projectDesignerSubtableColumns>
  fieldById: Map<string, DesignerDocument['dataSchema']['fields'][number]>
  draftSession: DesignerRuntimeSession
  rowKey: string
  adapters: DesignerRuntimeAdapters
  pickerProviders: FormPickerProviderMap
  onCancel: () => void
  onConfirm: () => void
  onWarning?: (message: string) => void
}) {
  const { messages } = useFormReactContext()
  const snapshot = useRuntimeSessionSnapshot(draftSession)
  const row = draftSession.readRow(rowKey)
  const dialogSize = columns.length > 5 ? 'lg' : 'md'

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent size={dialogSize}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <div
            className={
              columns.length > 5
                ? 'dxf-block-subtable-grid'
                : 'dxf:flex dxf:flex-col dxf:gap-(--dx-form-field-gap)'
            }
          >
            {columns.map((col) => {
              const field = fieldById.get(col.fieldId)
              if (!field) return null
              const state = draftSession.readFieldState(rowKey, field.id)
              if (!state.visible) return null
              const feedback =
                snapshot.feedbacks[createDesignerRuntimeFeedbackKey(rowKey, field.id)]
              return (
                <div key={field.id} className="dxf:flex dxf:flex-col dxf:gap-1">
                  <label className="dxf:text-caption dxf:font-medium dxf:text-foreground">
                    {state.required ? <span className="dxf:mr-0.5 dxf:text-danger">*</span> : null}
                    {field.label}
                  </label>
                  <FieldControl
                    field={field}
                    value={row?.values[field.id]}
                    mode={draftSession.mode}
                    disabled={state.disabled}
                    invalid={Boolean(feedback?.error)}
                    adapters={adapters}
                    pickerProviders={pickerProviders}
                    adapterContext={draftSession.adapterContext}
                    onWarning={onWarning}
                    onChange={(nextVal) => {
                      void draftSession.dispatch({
                        type: 'SET_FIELD',
                        rowKey,
                        fieldId: field.id,
                        value: nextVal,
                      })
                    }}
                  />
                  {feedback?.error ? (
                    <span
                      role="alert"
                      aria-live="polite"
                      className="dxf:text-caption dxf:text-danger"
                    >
                      {feedback.error}
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            {messages.cancel}
          </Button>
          <Button onClick={onConfirm}>{messages.confirm}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function LinkCandidatesDialog({
  open,
  onOpenChange,
  title,
  session,
  scope,
  existingIdentities,
  onWarning,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  session: DesignerRuntimeSession
  scope: DesignerCollectionScope
  existingIdentities: ReadonlySet<string>
  onWarning?: (message: string) => void
}) {
  const { messages } = useFormReactContext()
  const [inputKeyword, setInputKeyword] = useState('')
  const [appliedKeyword, setAppliedKeyword] = useState('')
  const [items, setItems] = useState<DesignerRelationCandidate[]>([])
  const [cursor, setCursor] = useState<string | undefined>(undefined)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ message: string } | null>(null)
  const [selectedMap, setSelectedMap] = useState<Map<string, DesignerRelationCandidate>>(
    () => new Map(),
  )

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const run = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await session.queryCandidates(
          scope,
          appliedKeyword,
          undefined,
          controller.signal,
        )
        if (controller.signal.aborted) return
        setItems(res.items)
        setCursor(res.cursor)
      } catch (err) {
        if (controller.signal.aborted) return
        setError({ message: err instanceof Error ? err.message : messages.loadFailed })
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void run()
    return () => controller.abort()
  }, [open, session, scope, appliedKeyword, messages.loadFailed])

  const loadMore = async () => {
    if (!cursor) return
    setLoading(true)
    try {
      const res = await session.queryCandidates(scope, appliedKeyword, cursor)
      setItems((prev) => [...prev, ...res.items])
      setCursor(res.cursor)
    } catch (err) {
      setError({ message: err instanceof Error ? err.message : messages.loadFailed })
    } finally {
      setLoading(false)
    }
  }

  const selectedIds = useMemo(() => {
    const merged = new Set(existingIdentities)
    for (const key of selectedMap.keys()) merged.add(key)
    return merged
  }, [existingIdentities, selectedMap])

  const columns: FormDataGridColumn<DesignerRelationCandidate>[] = useMemo(
    () => [
      {
        id: 'label',
        header: messages.nameColumn,
        grow: true,
        cell: (row) => (
          <div className="dxf:flex dxf:items-center dxf:gap-2">
            <span className="dxf:truncate">{row.label}</span>
            {existingIdentities.has(row.identity) ? (
              <Badge variant="secondary">{messages.linkedTag}</Badge>
            ) : null}
          </div>
        ),
      },
      {
        id: 'identity',
        header: messages.idColumn,
        width: 180,
        cell: (row) => <span className="dxf:font-mono dxf:text-caption">{row.identity}</span>,
      },
    ],
    [existingIdentities, messages.idColumn, messages.linkedTag, messages.nameColumn],
  )

  const handleConfirm = async () => {
    const candidates = [...selectedMap.values()]
    if (!candidates.length) return
    const res = await session.dispatch({ type: 'LINK', scope, candidates })
    if (!res.ok && res.issues[0]) {
      onWarning?.(res.issues[0].message)
      return
    }
    setSelectedMap(new Map())
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <DialogBody className="dxf:flex dxf:flex-col dxf:gap-3">
          <div className="dxf:flex dxf:items-center dxf:gap-2">
            <Input
              value={inputKeyword}
              placeholder={messages.searchPlaceholder}
              onChange={(event) => setInputKeyword(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  setAppliedKeyword(inputKeyword.trim())
                }
              }}
              className="dxf:max-w-72"
            />
            <Button variant="outline" onClick={() => setAppliedKeyword(inputKeyword.trim())}>
              {messages.query}
            </Button>
          </div>
          <FormDataGrid
            data={items}
            columns={columns}
            getRowId={(row) => row.identity}
            loading={loading}
            error={error}
            filtered={Boolean(appliedKeyword)}
            onClearFilters={() => {
              setInputKeyword('')
              setAppliedKeyword('')
            }}
            selectionMode="multiple"
            selectedIds={selectedIds}
            isRowSelectable={(row) => !row.disabled && !existingIdentities.has(row.identity)}
            onSelectedIdsChange={(nextIds) => {
              const nextMap = new Map(selectedMap)
              for (const row of items) {
                if (existingIdentities.has(row.identity)) continue
                if (nextIds.has(row.identity)) nextMap.set(row.identity, row)
                else nextMap.delete(row.identity)
              }
              setSelectedMap(nextMap)
            }}
            maxHeight={340}
            ariaLabel={title}
          />
          {cursor ? (
            <div className="dxf:flex dxf:justify-center">
              <Button variant="outline" size="sm" loading={loading} onClick={() => void loadMore()}>
                {messages.loadMore}
              </Button>
            </div>
          ) : null}
        </DialogBody>
        <DialogFooter className="dxf:justify-between">
          <span className="dxf:text-caption dxf:text-muted-foreground">
            {formatFormMessage(messages.selectedCount, { count: selectedMap.size })}
          </span>
          <div className="dxf:flex dxf:items-center dxf:gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {messages.cancel}
            </Button>
            <Button disabled={selectedMap.size === 0} onClick={() => void handleConfirm()}>
              {messages.confirm}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function formatSummaryNumber(
  value: number,
  precision: number | undefined,
  thousandsSeparator: boolean,
): string {
  const fixed =
    precision !== undefined ? value.toFixed(precision) : String(Math.round(value * 100) / 100)
  if (!thousandsSeparator) return fixed
  const [intPart, fracPart] = fixed.split('.')
  const grouped = (intPart ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return fracPart !== undefined ? `${grouped}.${fracPart}` : grouped
}
