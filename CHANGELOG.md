# 版本日志

四个发布包 `@daxiangme/form-core`、`@daxiangme/form-adapter`、`el-form-gen`、`@daxiangme/form-react` 主次版本保持一致；仅影响单一 React 包的补丁可单独发布 `@daxiangme/form-react` 修订版。Vue 应用升级 `el-form-gen` 即可，React 19 应用安装 `@daxiangme/form-react`，core 会作为传递依赖同步跟进。

## 0.7.1

发布日期：2026-12-04（仅 `@daxiangme/form-react` 补丁发布；`@daxiangme/form-core`、`@daxiangme/form-adapter`、`el-form-gen` 保持 `0.7.0`）

### 如何升级 / 安装

```bash
pnpm add @daxiangme/form-react@0.7.1
```

### 修复

- **修复传入 `portalContainer` 时弹层丢失样式作用域**：为 `Select`、`Popover`、`Dialog`、`Sheet`、`AlertDialog`、`DropdownMenu`、`Tooltip` 全部 7 个 Radix Portal 组件的 `*Content` 与 `*Overlay` 显式添加 `dx-form-portal` 类，确保宿主传入自定义弹层挂载容器时仍完整继承 `--dx-form-*` 变量、明暗主题、圆角与阴影。
- **修复设计器顶栏 `headerLeading` 插槽宿主组件边框污染**：在 `FormDesigner` 渲染 `headerLeading` 插槽时外层包裹 `data-dxf-host-slot=""`，并在 `styles/theme.css` 中将 `.dx-form *` 边框重置与按钮指针规则排除 `[data-dxf-host-slot]` 及其后代，避免 `@layer dx-form` 覆盖宿主插槽按钮的 `border-color`。
- **修复设计器画布节点卡片键盘选中与拖拽冲突**：`DesignerCanvas` 中 `SortableCanvasNode` 与 `SortableSubtableColumn` 卡片保留 `tabIndex={0}`、`aria-selected`、鼠标全卡片拖拽与直接按 `Enter`/`Space` 选中（并经 `group-focus-within` 显示焦点环与操作条），将 `@dnd-kit` 拖拽 `listeners`/`attributes` 独立绑定至拖拽手柄按钮，实现键盘选中编辑与键盘拖拽排序互不冲突。

## 0.7.0

发布日期：2026-12-04

### 如何升级 / 安装

React 19 工程（新增）：

```bash
pnpm add @daxiangme/form-react@0.7.0
```

已有 Vue 3 工程：

```bash
pnpm add el-form-gen@0.7.0
```

如果业务工程还单独安装了 `@daxiangme/form-core` 或 `@daxiangme/form-adapter`，请一并升到 `0.7.0`。

### 新增

- **全新 React 19 + shadcn/ui (`radix-nova`) 包 `@daxiangme/form-react`**：
  - 与 `el-form-gen` 100% 共享 `@daxiangme/form-core` 文档协议、46 类组件注册表、规则校验、关系会话与 Adapter/Picker Provider 端口。
  - 提供独立拆包入口：`.`（核心门面与类型）、`./renderer`（不含 `@dnd-kit` 与设计器代码）、`./designer`（全屏三栏可视化设计器）、`./style.css`（`@layer dx-form` 作用域隔离、`dxf:` 前缀、无 `:root`/`!important`、离线内联 99 个 Remix Icon 子集，支持明暗主题与标准/紧凑密度）。
  - 兼容 React 19 `StrictMode`、React Compiler（`eslint-plugin-react-hooks` 7 零告警）与 `<Activity>` 隐藏保活；提供 `validate`、`focusFirstError`、`setServerErrors`、`clearServerErrors` 命令式句柄。
  - 全部交互控件均采用自定义组件（无原生 `<select>` / `time` / `color` / `checkbox` 弹窗），含三列自定义时间面板、色板弹层、纯图标 Tooltip 提示、2 空格着色 Schema JSON 查看器，以及 `DragOverlay` + 上下半区与画布尾部吸附的平滑拖拽体验。
- **数据表格 / 子表大数据能力与所见即所得设计**：
  - `@daxiangme/form-core` 行子表新增 `showSummary`（吸底合计行）、`summaryMethod`（`SUM` / `AVG`）、`maxHeight` 与字段级 `columnWidth`（80–800 px）配置校验及列投影；修复 `moveDesignerNode` 同列表移至末尾时的索引偏移问题。
  - `@daxiangme/form-react` 的 `FormDataGrid` 支持 `@tanstack/react-virtual` 动态行高虚拟滚动（编辑态超过 30 行、只读态超过 60 行自动启用，支持跨行错误自动滚动定位）、零占位悬浮覆盖滚动条（纵/横双向，无右侧/底部白边留白）、多列横向滚动与固定首尾列、全量数据实时吸底合计行；设计画布中的行子表升级为横向多列表格视图，支持直拖组件入表自动绑定子实体。
- **`@daxiangme/form-core` 核心能力增强**：
  - 新增第 46 类组件 `time`（一天中时刻 `HH:mm:ss`）与 `temporal-value` 时区/日期时间规范化工具（`yyyy-MM-dd`、`HH:mm:ss`、UTC 毫秒 + IANA `timeZone`），同步对齐 Vue 端 `el-form-gen`。
  - 会话新增 `applyServerIssues`、`clearServerIssues`、`validate` 及不可变缓存 `getSnapshot()`，支持宿主提交失败后按路径精确回填字段/子表行服务端错误并聚焦。
  - 下沉无框架的 `designer-engine`、`legacy-runtime-bridge`、`runtime-grid`、`workbench-preferences`（含 `FormPreferenceStorageAdapter` 端口），供 Vue 与 React 端共同复用。

## 0.6.0

发布日期：2026-09-15

### 如何升级

已有 Vue 工程：

```bash
pnpm add el-form-gen@0.6.0
```

如果业务工程还单独安装了 `@daxiangme/form-core` 或 `@daxiangme/form-adapter`，把它们也升到 `0.6.0`，不要继续钉在 `0.5.0`。

组件只交付公开协议、设计器、Renderer 与 Adapter 端口。宿主负责注入目录和端口，不要再自造第二套 `formJson`，也不要在组件里解释 BPM AO/VO。

### 破坏性变更

- **数据选择类控件改用 Picker Provider 注入**。数据对话框、自定义数据、人员 / 角色 / 组织 / 岗位、表单引用与流程引用共用一套规范：宿主按编码注册 `pickerProviders`，用 `shape` 标明形态（`LIST` / `PAGED_LIST` / `TREE` / `REFERENCE`），声明列（含列宽、对齐、格式）、`data` 或 `search`、树形与返回处理；表单文档只保存 Provider 编码、联动过滤条件与回填映射。`pickerProviders` 与 `adapters` 平级，可传给 `ElFormDesigner`、`ElFormRenderer` 或 `createDesignerRuntimeSession`。未发布的 `mode` 已替换为 `shape`；`PAGED_LIST` 的 `search` 必须返回 `totalCount`，不再用有没有总数推断分页。`REFERENCE` 不再需要空 `columns`。
- **`adapters.directory` 降级为兼容端口**。人员、角色、组织、岗位未注册同名 Provider 时，组件用 `directory` 合成「名称 + 说明」两列的选择器，0.5.0 起的接入不改代码即可继续工作；`scope`、`cascade` 等组件配置通过 `query.parameters` 透传。
- **iframe** 正式字段是 `resourceCode`。历史 `url` 解码不炸，设计器诊断 `IFRAME_LEGACY_URL`，运行态绝不加载该地址。
- **打印**：事件流和动作栏 `PRINT` 把 `templateCode` 交给创建会话时注入的 `print`。未注入时失败关闭，动作栏不再静默调用浏览器打印。

### 新增

- Picker Provider 规范与工具：`FormPickerProvider` 是可辨识联合，`search` 入参与结果按形态分型（`FormPickerListQuery` / `FormPickerPagedQuery` / `FormPickerTreeQuery`）。提供 `resolveFormPickerRuntimeSpec`、`readFormPickerColumns`、`runFormPickerQuery`、`normalizeFormPickerRows`、`createDirectoryPickerProvider`、`diagnoseFormPickerProviderBinding`。原始接口数组可直接返回，按 `rowKey` / `labelKey` / 列编码归一化，也可用 `transform` 自定义。
- 统一选择弹窗：一处实现覆盖不分页列表、分页列表、树形（含 `leafOnly`、扁平数组自动组树、懒加载）与两段引用；左树是正交修饰，三种记录形态都能叠。弹窗内容撑满 `--daxiang-form-picker-dialog-width`，搜索框限宽，与「查询」「重置」同行。`PAGED_LIST` 分页条在底栏左侧，与取消 / 确认选择同一行，可改每页条数。重置清空关键字、左树选中、每页条数和弹窗内已选行，再按第 1 页重新取数。控件外观是输入框与选择按钮同一行。
- Element Plus 语言由宿主配置：把项目已在用的语言包原样传给 `locale` 或插件，与 `app.use(ElementPlus, { locale })` 相同。分页等控件文案走语言包本身；查询、重置、确认选择等组件文案按语言包 `name` 切换。未传时跟随宿主已有的 `ElConfigProvider`。接法与覆盖见[语言](docs/guide/locale.md)。
- 表单/流程引用支持「设计态已绑定则直接选记录、未绑定则先选已发布定义」，两段共用同一套 Provider 规范；仍保留基于目录 `referencedCodes` 的循环引用诊断。
- 公开 `applyLayoutTemplate`：只替换当前视图布局，可撤销；内置「双列 / 分组 / 能力示例」仍是新建字段的快速开始。
- 单个标签页可配置条件显隐；隐藏页签内字段不渲染、不校验、不提交。
- 受控 iframe、打印模板目录、宿主动作目录点选。
- `createLocalPreviewPickerProviders()` 按形态提供内存示例：`LIST`、`LIST` + 左树、纯 `PAGED_LIST`、`PAGED_LIST` + 左树、`TREE`、`TREE` + 左树、懒加载树、单段记录与 `REFERENCE` 两段引用，可直接注入 `pickerProviders`。
- 专题文档[数据选择器](docs/guide/pickers.md)：四种形态决策图、每态类型与可抄示例、左树叠加、单选多选与回填、`adapters.directory` 兼容迁移与设计器配置步骤。语言包专题见[语言](docs/guide/locale.md)。

## 0.5.0

发布日期：2026-09-11

### 如何升级

已有 Vue 工程：

```bash
pnpm add el-form-gen@0.5.0
```

如果业务工程还单独安装了 `@daxiangme/form-core` 或 `@daxiangme/form-adapter`，把它们也升到 `0.5.0`，不要继续钉在 `0.4.0`。

采集字段（OCR、定位、扫码、签名）的配置、Adapter 注入和提交值见[采集组件](docs/guide/capture.md)。权限投影见[关系接入](docs/relations.md#权限投影)。

### 破坏性变更

- **定位字段值**固定为 `FormLocationValue`，坐标系固定 `GCJ02`。原先把经纬度、地址拆成任意对象或字符串保存的数据，需要迁成该结构后再提交。Adapter 必须返回完整 VO，不要再写自己的坐标形状。
- **设计器目录**以 `catalogs.components` 三态为组件可用性唯一真源。不要再把 `CONDITIONAL` 猜成 `catalogs.capabilities` 布尔值，也不要维护 `scan` → `scan-code` 这类对照表。`capabilities` 仅兼容收紧：`false` 仍会把对应组件收成 `CONDITIONAL`；`remoteValidation` / `dataSource` / `dateRange` 不再影响组件目录，请改用 `adapters`。
- **设计器顶栏**不再内置文档标题。需要标题、返回按钮时，使用唯一公共插槽 `header-leading`（作用域 `documentName`、`dirty`）。不传则左侧空白。
- **栅格换行**：当前行放不下「偏移 + 跨度」时，节点换到下一行顶格，不再把偏移带到新行左侧。原先「半行后再偏移半行、指望出现在下一行右侧」的表单会改到下一行左侧，需要重排布局。
- **只读呈现**：整表 `READ_ONLY` 仍保留表单骨架，但去掉上传、扫码、签名、选点等操作按钮。新增/编辑下某个字段宿主权限为 `READ_ONLY` 时，该字段按详情内容展示，不再是灰输入框，也不受「只读展示」控制。整表 `DETAIL` 仍是详情页。

### 新增

- OCR、定位、扫码、签名的运行采集能力。Schema 只保存声明与映射；接口、Key 和设备外壳由宿主 Adapter 注入。主包导出 `createAmapLocationAdapter({ key })` 与增强后的 `createLocalPreviewFormAdapter`。
- 签名默认仍为内联图片；`storageMode: 'ASSET'` 时保存 `assetId`。
- 表达式可按 `valueKey` 读取对象字段；宿主 `required: true` 只能加严必填。
- 运行表单铺满宿主高度：字段区内部滚动，顶栏与底栏固定。
- 设计器按实际宽度收纳顶栏次要操作，窄宽下侧栏可自动收起。
- 动作栏按钮按文档对齐配置排布。

## 0.4.0

发布日期：2026-09-09

容器可配置条件显隐；字段运行权限收敛为 `HIDDEN` / `READ_ONLY` / `EDITABLE`。未传 `fieldRuntimePolicy` 时按独立 Schema 工作；传入后键缺失默认 `HIDDEN`。
