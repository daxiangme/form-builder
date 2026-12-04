import { useMemo, useState, type ReactNode } from 'react'
import {
  DESIGNER_MOBILE_SPAN_PRESETS,
  DESIGNER_PC_SPAN_PRESETS,
  designerRadiusEditorOptions,
  findDesignerComponent,
  parseDesignerRadiusInput,
  serializeDesignerDocument,
  type DesignerContainerNode,
  type DesignerDocument,
  type DesignerField,
  type DesignerLayoutNode,
  type DesignerOption,
  type DesignerPropertyDefinition,
  type DesignerValidationRule,
} from '@daxiangme/form-core'
import { FormIcon } from '../components/FormIcon'
import { useFormReactContext } from '../context/FormReactContext'
import { formatFormMessage } from '../lib/messages'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Input, Textarea } from '../ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import { Switch } from '../ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'

/** 右侧属性检查器属性。 */
export interface DesignerInspectorProps {
  /** 当前设计文档。 */
  document: DesignerDocument
  /** 当前选中节点 ID。 */
  selectedNodeId: string
  /** 原子文档修改函数。 */
  onMutate: (mutation: (draft: DesignerDocument) => void) => void
}

/**
 * 表单设计器右侧属性检查器。
 *
 * 支持节点属性（字段基础、栅格、组件动态属性、选项排序、校验规则）与表单全局配置（外观、圆角、Schema JSON）。
 */
export function DesignerInspector({ document, selectedNodeId, onMutate }: DesignerInspectorProps) {
  const { messages } = useFormReactContext()
  const selectedNode = useMemo(
    () => findNodeInDocument(document, selectedNodeId),
    [document, selectedNodeId],
  )
  const selectedField = useMemo(
    () =>
      selectedNode?.nodeType === 'FIELD'
        ? document.dataSchema.fields.find((item) => item.id === selectedNode.fieldId)
        : undefined,
    [document.dataSchema.fields, selectedNode],
  )
  const insideRowSubtable = useMemo(
    () => (selectedNode ? isNodeInsideRowSubtable(document, selectedNode.id) : false),
    [document, selectedNode],
  )

  return (
    <div
      data-slot="designer-inspector"
      className="dxf:flex dxf:h-full dxf:flex-col dxf:overflow-hidden"
    >
      <Tabs defaultValue="node" className="dxf:flex dxf:h-full dxf:flex-col dxf:gap-0">
        <div className="dxf:border-b dxf:border-border dxf:px-3 dxf:py-2">
          <TabsList className="dxf:w-full">
            <TabsTrigger value="node" className="dxf:flex-1">
              {messages.inspectorTitle}
            </TabsTrigger>
            <TabsTrigger value="form" className="dxf:flex-1">
              {messages.inspectorFormTab}
            </TabsTrigger>
            <TabsTrigger value="schema" className="dxf:flex-1">
              JSON
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="node" className="dxf:min-h-0 dxf:flex-1 dxf:overflow-y-auto dxf:p-3">
          {!selectedNode ? (
            <div className="dxf:flex dxf:flex-col dxf:items-center dxf:justify-center dxf:gap-2 dxf:py-12 dxf:text-center dxf:text-caption dxf:text-muted-foreground">
              <FormIcon icon="ri:equalizer-line" className="dxf:size-7 dxf:opacity-50" />
              <span>{messages.inspectorEmpty}</span>
            </div>
          ) : selectedNode.nodeType === 'FIELD' && selectedField ? (
            <FieldNodeInspector
              node={selectedNode}
              field={selectedField}
              insideRowSubtable={insideRowSubtable}
              onMutate={onMutate}
            />
          ) : selectedNode.nodeType === 'CONTAINER' ? (
            <ContainerNodeInspector container={selectedNode} onMutate={onMutate} />
          ) : null}
        </TabsContent>

        <TabsContent value="form" className="dxf:min-h-0 dxf:flex-1 dxf:overflow-y-auto dxf:p-3">
          <FormGlobalInspector document={document} onMutate={onMutate} />
        </TabsContent>

        <TabsContent
          value="schema"
          className="dxf:min-h-0 dxf:flex-1 dxf:overflow-hidden dxf:p-3 dxf:data-[state=active]:flex dxf:data-[state=active]:flex-col"
        >
          <SchemaJsonViewer document={document} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function SchemaJsonViewer({ document }: { document: DesignerDocument }) {
  const [copied, setCopied] = useState(false)
  const formattedJson = useMemo(() => {
    const raw = serializeDesignerDocument(document)
    try {
      return JSON.stringify(JSON.parse(raw) as unknown, null, 2)
    } catch {
      return raw
    }
  }, [document])
  const lineCount = useMemo(() => formattedJson.split('\n').length, [formattedJson])
  const highlighted = useMemo(() => highlightJsonTokens(formattedJson), [formattedJson])

  const handleCopy = () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    void navigator.clipboard.writeText(formattedJson).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    })
  }

  return (
    <div
      data-slot="schema-json-viewer"
      className="dxf:flex dxf:max-h-full dxf:min-h-0 dxf:flex-col dxf:overflow-hidden dxf:rounded-control dxf:border dxf:border-border dxf:bg-inset"
    >
      <div className="dxf:flex dxf:shrink-0 dxf:items-center dxf:justify-between dxf:gap-2 dxf:border-b dxf:border-border dxf:bg-background/80 dxf:px-2.5 dxf:py-1.5">
        <span className="dxf:font-mono dxf:text-[11px] dxf:text-muted-foreground">
          Schema JSON · {lineCount} 行
        </span>
        <Button size="xs" variant="ghost" onClick={handleCopy} className="dxf:h-6 dxf:px-2">
          <FormIcon
            icon={copied ? 'ri:check-line' : 'ri:file-copy-line'}
            slot="inline-start"
            className={copied ? 'dxf:text-success' : undefined}
          />
          {copied ? '已复制' : '复制'}
        </Button>
      </div>
      <pre className="dxf:m-0 dxf:min-h-0 dxf:flex-1 dxf:overflow-auto dxf:p-3 dxf:font-mono dxf:text-[11px] dxf:leading-5 dxf:text-foreground">
        <code>{highlighted}</code>
      </pre>
    </div>
  )
}

const JSON_TOKEN_PATTERN =
  /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g

function highlightJsonTokens(source: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  JSON_TOKEN_PATTERN.lastIndex = 0
  while ((match = JSON_TOKEN_PATTERN.exec(source)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(source.slice(lastIndex, match.index))
    }
    const token = match[0]
    let className = 'dxf:text-warning'
    if (token.startsWith('"')) {
      className = token.endsWith(':') ? 'dxf:text-primary' : 'dxf:text-success'
    } else if (token === 'true' || token === 'false' || token === 'null') {
      className = 'dxf:text-danger'
    }
    nodes.push(
      <span key={match.index} className={className}>
        {token}
      </span>,
    )
    lastIndex = match.index + token.length
  }
  if (lastIndex < source.length) {
    nodes.push(source.slice(lastIndex))
  }
  return nodes
}

function FieldNodeInspector({
  node,
  field,
  insideRowSubtable = false,
  onMutate,
}: {
  node: Extract<DesignerLayoutNode, { nodeType: 'FIELD' }>
  field: DesignerField
  insideRowSubtable?: boolean
  onMutate: (mutation: (draft: DesignerDocument) => void) => void
}) {
  const { messages } = useFormReactContext()
  const registration = findDesignerComponent(field.componentType)

  const updateField = (updater: (draftField: DesignerField) => void) => {
    onMutate((draft) => {
      const target = draft.dataSchema.fields.find((item) => item.id === field.id)
      if (target) updater(target)
    })
  }

  const updateNode = (updater: (draftNode: DesignerLayoutNode) => void) => {
    onMutate((draft) => {
      const target = findNodeInDocument(draft, node.id)
      if (target) updater(target)
    })
  }

  return (
    <div className="dxf:flex dxf:flex-col dxf:gap-4">
      <div className="dxf:flex dxf:items-center dxf:justify-between">
        <span className="dxf:text-body dxf:font-semibold">
          {registration?.name ?? field.componentType}
        </span>
        <Badge variant="outline" className="dxf:font-mono dxf:text-[11px]">
          {field.componentType}
        </Badge>
      </div>

      <InspectorRow label={messages.inspectorFieldLabel}>
        <Input
          value={field.label}
          onChange={(event) =>
            updateField((f) => {
              f.label = event.target.value
            })
          }
        />
      </InspectorRow>

      <InspectorRow label={messages.inspectorFieldKey}>
        <Input
          value={field.key}
          className="dxf:font-mono"
          onChange={(event) =>
            updateField((f) => {
              f.key = event.target.value
            })
          }
        />
      </InspectorRow>

      <InspectorRow label={messages.inspectorHelpText}>
        <Input
          value={field.helpText}
          placeholder={messages.inspectorHelpTextPlaceholder}
          onChange={(event) =>
            updateField((f) => {
              f.helpText = event.target.value
            })
          }
        />
      </InspectorRow>

      {insideRowSubtable ? (
        <InspectorRow label="表格列宽 (px)">
          <Input
            type="number"
            min={80}
            max={800}
            step={10}
            placeholder="自动"
            value={
              typeof field.configuration.columnWidth === 'number'
                ? String(field.configuration.columnWidth)
                : ''
            }
            onChange={(event) =>
              updateField((f) => {
                const raw = event.target.value.trim()
                if (!raw) {
                  delete f.configuration.columnWidth
                } else {
                  const parsed = Number(raw)
                  if (Number.isFinite(parsed)) f.configuration.columnWidth = parsed
                }
              })
            }
          />
        </InspectorRow>
      ) : (
        <div className="dxf:grid dxf:grid-cols-2 dxf:gap-2">
          <InspectorRow label={messages.inspectorPcSpan}>
            <Select
              value={String(node.layout.pc.span)}
              onValueChange={(next) =>
                updateNode((n) => {
                  n.layout.pc.span = Number(next)
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {DESIGNER_PC_SPAN_PRESETS.map((opt) => (
                    <SelectItem key={String(opt.value)} value={String(opt.value)}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </InspectorRow>

          <InspectorRow label={messages.inspectorMobileSpan}>
            <Select
              value={String(node.layout.mobile.span)}
              onValueChange={(next) =>
                updateNode((n) => {
                  n.layout.mobile.span = Number(next)
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {DESIGNER_MOBILE_SPAN_PRESETS.map((opt) => (
                    <SelectItem key={String(opt.value)} value={String(opt.value)}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </InspectorRow>
        </div>
      )}

      <div className="dxf:flex dxf:flex-col dxf:gap-2 dxf:rounded-control dxf:bg-inset dxf:p-2.5">
        <InspectorSwitchRow
          label={messages.inspectorRequired}
          checked={field.required}
          onChange={(checked) =>
            updateField((f) => {
              f.required = checked
            })
          }
        />
        <InspectorSwitchRow
          label={messages.inspectorReadonly}
          checked={field.display.readonly}
          onChange={(checked) =>
            updateField((f) => {
              f.display.readonly = checked
            })
          }
        />
        <InspectorSwitchRow
          label={messages.inspectorHidden}
          checked={field.display.hidden}
          onChange={(checked) =>
            updateField((f) => {
              f.display.hidden = checked
            })
          }
        />
      </div>

      {/* 组件专属属性 */}
      {registration?.properties.length ? (
        <div className="dxf:flex dxf:flex-col dxf:gap-3 dxf:border-t dxf:border-border dxf:pt-3">
          <span className="dxf:text-caption dxf:font-medium dxf:text-muted-foreground">
            {messages.inspectorComponentProps}
          </span>
          {registration.properties.map((prop) => {
            if (isPropertyHidden(prop, field.configuration)) return null
            return (
              <PropertyDefinitionEditor
                key={prop.key}
                definition={prop}
                value={field.configuration[prop.key]}
                onChange={(nextVal) =>
                  updateField((f) => {
                    f.configuration[prop.key] = nextVal
                  })
                }
              />
            )
          })}
        </div>
      ) : null}

      {/* 校验规则列表 */}
      <ValidationRulesSection
        rules={field.behavior.validationRules}
        onChange={(nextRules) =>
          updateField((f) => {
            f.behavior.validationRules = nextRules
          })
        }
      />
    </div>
  )
}

function ContainerNodeInspector({
  container,
  onMutate,
}: {
  container: DesignerContainerNode
  onMutate: (mutation: (draft: DesignerDocument) => void) => void
}) {
  const { messages } = useFormReactContext()
  const registration = findDesignerComponent(container.componentType)
  const updateContainer = (updater: (draftNode: DesignerContainerNode) => void) => {
    onMutate((draft) => {
      const target = findNodeInDocument(draft, container.id)
      if (target && target.nodeType === 'CONTAINER') updater(target)
    })
  }

  return (
    <div className="dxf:flex dxf:flex-col dxf:gap-4">
      <div className="dxf:flex dxf:items-center dxf:justify-between">
        <span className="dxf:text-body dxf:font-semibold">
          {registration?.name ?? container.componentType}
        </span>
        <Badge variant="outline" className="dxf:font-mono dxf:text-[11px]">
          {container.componentType}
        </Badge>
      </div>

      <InspectorRow label={messages.inspectorPcSpan}>
        <Select
          value={String(container.layout.pc.span)}
          onValueChange={(next) =>
            updateContainer((c) => {
              c.layout.pc.span = Number(next)
            })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {DESIGNER_PC_SPAN_PRESETS.map((opt) => (
                <SelectItem key={String(opt.value)} value={String(opt.value)}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </InspectorRow>

      {registration?.properties.map((prop) => {
        if (isPropertyHidden(prop, container.configuration)) return null
        return (
          <PropertyDefinitionEditor
            key={prop.key}
            definition={prop}
            value={container.configuration[prop.key]}
            onChange={(nextVal) =>
              updateContainer((c) => {
                c.configuration[prop.key] = nextVal
              })
            }
          />
        )
      })}
    </div>
  )
}

function FormGlobalInspector({
  document,
  onMutate,
}: {
  document: DesignerDocument
  onMutate: (mutation: (draft: DesignerDocument) => void) => void
}) {
  const { messages } = useFormReactContext()
  const radiusOptions = designerRadiusEditorOptions(false)
  return (
    <div className="dxf:flex dxf:flex-col dxf:gap-4">
      <InspectorRow label={messages.inspectorFormName}>
        <Input
          value={document.name}
          onChange={(event) =>
            onMutate((draft) => {
              draft.name = event.target.value
            })
          }
        />
      </InspectorRow>
      <InspectorRow label={messages.inspectorFormDescription}>
        <Textarea
          rows={2}
          value={document.description}
          onChange={(event) =>
            onMutate((draft) => {
              draft.description = event.target.value
            })
          }
        />
      </InspectorRow>
      <InspectorRow label={messages.inspectorLabelPosition}>
        <Select
          value={document.appearance.labelPosition}
          onValueChange={(next) =>
            onMutate((draft) => {
              draft.appearance.labelPosition =
                next as DesignerDocument['appearance']['labelPosition']
            })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="TOP">{messages.labelPositionTop}</SelectItem>
              <SelectItem value="LEFT">{messages.labelPositionLeft}</SelectItem>
              <SelectItem value="RIGHT">{messages.labelPositionRight}</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </InspectorRow>
      <InspectorRow label={messages.inspectorContainerStyle}>
        <Select
          value={document.appearance.containerStyle}
          onValueChange={(next) =>
            onMutate((draft) => {
              draft.appearance.containerStyle =
                next as DesignerDocument['appearance']['containerStyle']
            })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="BORDERED">{messages.surfaceBordered}</SelectItem>
              <SelectItem value="SHADOW">{messages.surfaceShadow}</SelectItem>
              <SelectItem value="NONE">{messages.surfaceNone}</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </InspectorRow>
      <InspectorRow label={messages.inspectorGlobalRadius}>
        <Select
          value={String(document.appearance.controlRadius)}
          onValueChange={(next) => {
            const parsed = parseDesignerRadiusInput(next)
            if (parsed !== undefined) {
              onMutate((draft) => {
                draft.appearance.controlRadius = parsed
              })
            }
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {radiusOptions.map((opt) => (
                <SelectItem key={String(opt.value)} value={String(opt.value)}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </InspectorRow>
    </div>
  )
}

function PropertyDefinitionEditor({
  definition,
  value,
  onChange,
}: {
  definition: DesignerPropertyDefinition
  value: unknown
  onChange: (next: unknown) => void
}) {
  const { messages } = useFormReactContext()
  const editor = definition.editor
  const editorType = typeof editor === 'string' ? editor : editor.type

  if (editorType === 'BOOLEAN') {
    return (
      <InspectorSwitchRow
        label={definition.label}
        checked={value === true}
        onChange={(checked) => onChange(checked)}
      />
    )
  }

  if (editorType === 'TEXTAREA') {
    return (
      <InspectorRow label={definition.label}>
        <Textarea
          rows={2}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onChange(event.target.value)}
        />
      </InspectorRow>
    )
  }

  if (editorType === 'NUMBER') {
    return (
      <InspectorRow label={definition.label}>
        <Input
          type="number"
          value={typeof value === 'number' ? String(value) : ''}
          onChange={(event) => {
            const raw = event.target.value
            onChange(raw === '' ? undefined : Number(raw))
          }}
        />
      </InspectorRow>
    )
  }

  if (
    (editorType === 'SELECT' || editorType === 'SEGMENTED') &&
    typeof editor === 'object' &&
    'options' in editor
  ) {
    const strVal = value === null || value === undefined ? '' : String(value)
    return (
      <InspectorRow label={definition.label}>
        <Select
          value={strVal}
          onValueChange={(next) => {
            const matched = editor.options.find((opt) => String(opt.value) === next)
            onChange(matched ? matched.value : next)
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder={messages.pleaseSelect} />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {editor.options.map((opt) => (
                <SelectItem
                  key={String(opt.value)}
                  value={String(opt.value)}
                  disabled={opt.disabled}
                >
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </InspectorRow>
    )
  }

  if (editorType === 'RADIUS') {
    const includeInherit =
      typeof editor === 'object' && 'includeInherit' in editor && editor.includeInherit === true
    const options = designerRadiusEditorOptions(includeInherit)
    return (
      <InspectorRow label={definition.label}>
        <Select
          value={String(value ?? (includeInherit ? 'INHERIT' : 'THEME'))}
          onValueChange={(next) => {
            if (next === 'INHERIT') {
              onChange('INHERIT')
              return
            }
            const parsed = parseDesignerRadiusInput(next)
            if (parsed !== undefined) onChange(parsed)
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {options.map((opt) => (
                <SelectItem key={String(opt.value)} value={String(opt.value)}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </InspectorRow>
    )
  }

  if (editorType === 'OPTIONS') {
    const list: DesignerOption[] = Array.isArray(value)
      ? value.filter(
          (item): item is DesignerOption =>
            typeof item === 'object' && item !== null && 'label' in item && 'value' in item,
        )
      : []
    return (
      <OptionsListEditor
        label={definition.label}
        options={list}
        onChange={(next) => onChange(next)}
      />
    )
  }

  if (editorType === 'COLOR') {
    const currentHex = typeof value === 'string' && value.startsWith('#') ? value : '#18181b'
    return (
      <InspectorRow label={definition.label}>
        <div className="dxf:flex dxf:items-center dxf:gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={definition.label}
                className="dxf:inline-flex dxf:size-8 dxf:shrink-0 dxf:items-center dxf:justify-center dxf:rounded-control dxf:border dxf:border-input dxf:bg-background dxf:p-1 dxf:transition-colors dxf:hover:border-primary/50"
              >
                <span
                  style={{ backgroundColor: currentHex }}
                  className="dxf:size-full dxf:rounded-[6px] dxf:border dxf:border-border/60"
                />
              </button>
            </PopoverTrigger>
            <PopoverContent className="dxf:w-52 dxf:p-2.5">
              <div className="dxf:grid dxf:grid-cols-6 dxf:gap-1.5">
                {COLOR_SWATCHES.map((hex) => {
                  const selectedColor = currentHex.toLowerCase() === hex.toLowerCase()
                  return (
                    <button
                      key={hex}
                      type="button"
                      aria-label={hex}
                      onClick={() => onChange(hex)}
                      style={{ backgroundColor: hex }}
                      className={
                        selectedColor
                          ? 'dxf:size-6 dxf:rounded-[6px] dxf:ring-2 dxf:ring-primary dxf:ring-offset-2 dxf:ring-offset-popover'
                          : 'dxf:size-6 dxf:rounded-[6px] dxf:border dxf:border-border/60 dxf:transition-transform dxf:hover:scale-110'
                      }
                    />
                  )
                })}
              </div>
            </PopoverContent>
          </Popover>
          <Input
            value={typeof value === 'string' ? value : ''}
            placeholder="#18181b"
            className="dxf:font-mono"
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      </InspectorRow>
    )
  }

  return (
    <InspectorRow label={definition.label}>
      <Input
        value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
        onChange={(event) => onChange(event.target.value)}
      />
    </InspectorRow>
  )
}

const COLOR_SWATCHES = [
  '#18181b',
  '#52525b',
  '#71717a',
  '#3e63dd',
  '#2563eb',
  '#0284c7',
  '#0d9488',
  '#16a34a',
  '#65a30d',
  '#ca8a04',
  '#d97706',
  '#ea580c',
  '#dc2626',
  '#e11d48',
  '#db2777',
  '#9333ea',
  '#7c3aed',
  '#ffffff',
] as const

/** 选项列表编辑器，支持 Alt+↑ / Alt+↓ 键盘重排（遵循 UI-54）。 */
function OptionsListEditor({
  label,
  options,
  onChange,
}: {
  label: string
  options: DesignerOption[]
  onChange: (next: DesignerOption[]) => void
}) {
  const { messages } = useFormReactContext()
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= options.length) return
    const next = [...options]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item!)
    onChange(next)
  }

  return (
    <div className="dxf:flex dxf:flex-col dxf:gap-1.5">
      <div className="dxf:flex dxf:items-center dxf:justify-between">
        <span className="dxf:text-caption dxf:font-medium dxf:text-muted-foreground">{label}</span>
        <Button
          size="xs"
          variant="ghost"
          onClick={() =>
            onChange([
              ...options,
              {
                label: formatFormMessage(messages.defaultOptionLabel, {
                  index: options.length + 1,
                }),
                value: `option_${options.length + 1}`,
              },
            ])
          }
        >
          <FormIcon icon="ri:add-line" slot="inline-start" />
          {messages.addOption}
        </Button>
      </div>
      <div className="dxf:flex dxf:flex-col dxf:gap-1.5">
        {options.map((opt, idx) => (
          <div key={idx} className="dxf:flex dxf:items-center dxf:gap-1">
            <button
              type="button"
              aria-label={formatFormMessage(messages.reorderOptionLabel, { label: opt.label })}
              onKeyDown={(event) => {
                if (event.altKey && event.key === 'ArrowUp') {
                  event.preventDefault()
                  move(idx, -1)
                } else if (event.altKey && event.key === 'ArrowDown') {
                  event.preventDefault()
                  move(idx, 1)
                }
              }}
              className="dxf:inline-flex dxf:size-7 dxf:shrink-0 dxf:items-center dxf:justify-center dxf:rounded dxf:text-muted-foreground dxf:hover:bg-hover"
            >
              <FormIcon icon="ri:draggable" className="dxf:size-3.5" />
            </button>
            <Input
              value={opt.label}
              placeholder={messages.optionLabelPlaceholder}
              onChange={(event) => {
                const next = [...options]
                next[idx] = { ...opt, label: event.target.value }
                onChange(next)
              }}
            />
            <Input
              value={String(opt.value)}
              placeholder={messages.optionValuePlaceholder}
              className="dxf:font-mono"
              onChange={(event) => {
                const next = [...options]
                next[idx] = { ...opt, value: event.target.value }
                onChange(next)
              }}
            />
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={formatFormMessage(messages.deleteLabel, { name: opt.label })}
              onClick={() => onChange(options.filter((_, i) => i !== idx))}
            >
              <FormIcon icon="ri:close-line" className="dxf:size-3.5" />
            </Button>
          </div>
        ))}
      </div>
      <span className="dxf:text-[11px] dxf:text-muted-foreground">
        {messages.optionReorderHint}
      </span>
    </div>
  )
}

function ValidationRulesSection({
  rules,
  onChange,
}: {
  rules: DesignerValidationRule[]
  onChange: (next: DesignerValidationRule[]) => void
}) {
  const { messages } = useFormReactContext()
  const addRule = () => {
    const next: DesignerValidationRule = {
      id: `rule-${Date.now().toString(36)}`,
      name: formatFormMessage(messages.defaultRuleName, { index: rules.length + 1 }),
      enabled: true,
      type: 'LENGTH',
      trigger: 'BLUR',
      severity: 'ERROR',
      message: '',
      configuration: { minimum: 1, maximum: 200 },
    }
    onChange([...rules, next])
  }

  return (
    <div className="dxf:flex dxf:flex-col dxf:gap-2 dxf:border-t dxf:border-border dxf:pt-3">
      <div className="dxf:flex dxf:items-center dxf:justify-between">
        <span className="dxf:text-caption dxf:font-medium dxf:text-muted-foreground">
          {messages.validationRulesTitle}
        </span>
        <Button size="xs" variant="ghost" onClick={addRule}>
          <FormIcon icon="ri:add-line" slot="inline-start" />
          {messages.addRule}
        </Button>
      </div>
      {rules.length === 0 ? (
        <span className="dxf:text-caption dxf:text-muted-foreground">
          {messages.noValidationRules}
        </span>
      ) : (
        rules.map((rule, idx) => (
          <div
            key={rule.id}
            className="dxf:flex dxf:flex-col dxf:gap-2 dxf:rounded-control dxf:border dxf:border-border dxf:bg-inset dxf:p-2"
          >
            <div className="dxf:flex dxf:items-center dxf:justify-between dxf:gap-2">
              <Select
                value={rule.type}
                onValueChange={(nextType) => {
                  const next = [...rules]
                  next[idx] = rebuildValidationRuleType(rule, nextType)
                  onChange(next)
                }}
              >
                <SelectTrigger className="dxf:h-7 dxf:flex-1 dxf:text-caption">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="LENGTH">{messages.ruleTypeLength}</SelectItem>
                    <SelectItem value="RANGE">{messages.ruleTypeRange}</SelectItem>
                    <SelectItem value="FORMAT">{messages.ruleTypeFormat}</SelectItem>
                    <SelectItem value="REGEX">{messages.ruleTypeRegex}</SelectItem>
                    <SelectItem value="DATE">{messages.ruleTypeDate}</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={messages.deleteRule}
                onClick={() => onChange(rules.filter((_, i) => i !== idx))}
              >
                <FormIcon icon="ri:delete-bin-line" className="dxf:size-3.5 dxf:text-danger" />
              </Button>
            </div>
            <Input
              value={rule.message}
              placeholder={messages.ruleMessagePlaceholder}
              onChange={(event) => {
                const next = [...rules]
                next[idx] = { ...rule, message: event.target.value }
                onChange(next)
              }}
            />
          </div>
        ))
      )}
    </div>
  )
}

function InspectorRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="dxf:flex dxf:flex-col dxf:gap-1">
      <label className="dxf:text-caption dxf:font-medium dxf:text-muted-foreground">{label}</label>
      {children}
    </div>
  )
}

function InspectorSwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="dxf:flex dxf:items-center dxf:justify-between dxf:gap-2">
      <span className="dxf:text-body dxf:text-foreground">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

function isPropertyHidden(
  definition: DesignerPropertyDefinition,
  configuration: Record<string, unknown>,
): boolean {
  const editor = definition.editor
  if (
    typeof editor === 'object' &&
    'visibleWhen' in editor &&
    typeof editor.visibleWhen === 'function'
  ) {
    return !editor.visibleWhen(configuration)
  }
  return false
}

function rebuildValidationRuleType(
  rule: DesignerValidationRule,
  nextType: string,
): DesignerValidationRule {
  const base = {
    id: rule.id,
    name: rule.name,
    enabled: rule.enabled,
    trigger: rule.trigger,
    severity: rule.severity,
    message: rule.message,
    condition: rule.condition,
  }
  if (nextType === 'RANGE') return { ...base, type: 'RANGE', configuration: {} }
  if (nextType === 'FORMAT') return { ...base, type: 'FORMAT', configuration: { format: 'EMAIL' } }
  if (nextType === 'REGEX') return { ...base, type: 'REGEX', configuration: { pattern: '' } }
  if (nextType === 'DATE') return { ...base, type: 'DATE', configuration: {} }
  return { ...base, type: 'LENGTH', configuration: { minimum: 1, maximum: 200 } }
}

function findNodeInDocument(
  document: DesignerDocument,
  nodeId: string,
): DesignerLayoutNode | undefined {
  if (!nodeId) return undefined
  const visit = (nodes: readonly DesignerLayoutNode[]): DesignerLayoutNode | undefined => {
    for (const node of nodes) {
      if (node.id === nodeId) return node
      if (node.nodeType === 'CONTAINER') {
        for (const slot of node.slots) {
          const nested = visit(slot.children)
          if (nested) return nested
        }
      }
    }
    return undefined
  }
  return (
    visit(document.uiSchema.root) ??
    document.uiSchema.overlays.map((overlay) => visit(overlay.root)).find(Boolean)
  )
}

function isNodeInsideRowSubtable(document: DesignerDocument, nodeId: string): boolean {
  const visit = (nodes: readonly DesignerLayoutNode[], parentIsRowSubtable: boolean): boolean => {
    for (const node of nodes) {
      if (node.id === nodeId) return parentIsRowSubtable
      if (node.nodeType === 'CONTAINER') {
        const nextFlag = node.componentType === 'row-subtable'
        for (const slot of node.slots) {
          if (visit(slot.children, nextFlag)) return true
        }
      }
    }
    return false
  }
  return (
    visit(document.uiSchema.root, false) ||
    document.uiSchema.overlays.some((overlay) => visit(overlay.root, false))
  )
}
