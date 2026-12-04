# 版本日志

`el-form-gen` 与内部依赖 `@daxiangme/form-core`、`@daxiangme/form-adapter` 及同仓库 React 包 `@daxiangme/form-react` 使用同一版本号。普通 Vue 应用只升级本包即可。

完整仓库说明见 [GitHub CHANGELOG](https://github.com/daxiangme/form-builder/blob/main/CHANGELOG.md)。

## 0.7.0

发布日期：2026-12-04

### 如何升级

```bash
pnpm add el-form-gen@0.7.0
```

如果业务工程还单独安装了 `@daxiangme/form-core` 或 `@daxiangme/form-adapter`，请一并升到 `0.7.0`。

### 新增与修复

- 同步升级 `@daxiangme/form-core@0.7.0`：新增第 46 类组件 `time`（`HH:mm:ss`）、时区日期值规范化工具、服务端错误回填（`applyServerIssues` / `clearServerIssues` / `validate`）、行子表合计行/最大高度/自定义列宽 Schema 支持。
- 复用 `@daxiangme/form-core` 下沉的无框架命令引擎、运行栅格、旧态桥接与工作区偏好存储端口。
- 修复 `moveDesignerNode` 同列表移至末尾时的索引偏移问题，对齐 React 端 `@daxiangme/form-react@0.7.0` 共享协议。

## 0.6.0

发布日期：2026-09-15

### 如何升级

```bash
pnpm add el-form-gen@0.6.0
```

如果业务工程还单独安装了 `@daxiangme/form-core` 或 `@daxiangme/form-adapter`，把它们也升到 `0.6.0`。

宿主升级 npm 后注入 Adapter 与目录即可接入；不要在业务工程再实现一套 `formJson`。组件不解释 BPM AO/VO。

### 破坏性变更

- `data-dialog` / `custom-data` / `user` / `role` / `organization` / `post` / `form-reference` / `process-reference` 统一改由 `pickerProviders` 注入：宿主按编码注册一个对象，用 `shape` 标明 `LIST` / `PAGED_LIST` / `TREE` / `REFERENCE`，再声明列、`data` 或 `search`。表单文档只保存编码、过滤条件与回填映射。未发布的 `mode` 已替换为 `shape`；`PAGED_LIST` 的 `totalCount` 必填；`REFERENCE` 不再需要空 `columns`。
- `adapters.directory` 降级为兼容端口：目录类控件未注册同名 Provider 时回退到「名称 + 说明」两列，旧接入不改代码即可继续用。
- iframe 推荐字段改为 `resourceCode`；历史 `url` 运行不加载。
- 动作栏与事件流 `PRINT` 需要会话 `print({ templateCode })`，缺端口失败关闭。

### 新增

- Picker Provider 规范与工具函数，`ElFormDesigner` / `ElFormRenderer` / `createDesignerRuntimeSession` 均接受 `pickerProviders`。形态是可辨识联合，查询入参与结果按 `shape` 分型。
- 统一选择弹窗：不分页列表、分页列表、树形（`leafOnly`、扁平自动组树、懒加载）与两段引用；左树可叠在三种记录形态上。弹窗内容撑满 `--daxiang-form-picker-dialog-width`，搜索框限宽，与「查询」「重置」同行。`PAGED_LIST` 分页条在底栏左侧，与取消 / 确认选择同一行，可改每页条数。重置清空关键字、左树选中、每页条数和弹窗内已选行，再按第 1 页重新取数。控件外观是输入框与选择按钮同一行。
- Element Plus 语言由宿主配置：组件 `locale` 或插件传入项目已在用的语言包。分页等控件文案走语言包本身；查询、重置、确认选择等组件文案按语言包 `name` 切换。接法与覆盖见[语言](../../docs/guide/locale.md)。
- 套用 `catalogs.layoutTemplates`、标签页条件显隐、受控 iframe、打印模板与宿主动作点选。
- 导出 `applyLayoutTemplate`、`createLocalPreviewPickerProviders` 与选择器规范类型。本地示例覆盖不分页、分页、树形、左树叠加、懒加载与两段引用。接入说明见[数据选择器](../../docs/guide/pickers.md)，语言包见[语言](../../docs/guide/locale.md)。

## 0.5.0

发布日期：2026-09-11

### 如何升级

```bash
pnpm add el-form-gen@0.5.0
```

如果业务工程还单独安装了 `@daxiangme/form-core` 或 `@daxiangme/form-adapter`，把它们也升到 `0.5.0`。

采集字段见 [采集组件](https://github.com/daxiangme/form-builder/blob/main/docs/guide/capture.md)。权限投影见 [关系接入](https://github.com/daxiangme/form-builder/blob/main/docs/relations.md#权限投影)。

### 破坏性变更

- **定位字段值**固定为 `FormLocationValue`，坐标系固定 `GCJ02`。原先把经纬度、地址拆成任意对象或字符串保存的数据，需要迁成该结构后再提交。Adapter 必须返回完整 VO。
- **设计器目录**以 `catalogs.components` 三态为组件可用性唯一真源。不要再把 `CONDITIONAL` 猜成 `catalogs.capabilities` 布尔值。`capabilities` 仅兼容收紧；`remoteValidation` / `dataSource` / `dateRange` 请改用 `adapters`。
- **设计器顶栏**不再内置文档标题。需要标题或返回按钮时使用插槽 `header-leading`（`documentName`、`dirty`）。
- **栅格换行**：当前行放不下「偏移 + 跨度」时换到下一行顶格，不再把偏移带到新行左侧。
- **只读呈现**：整表 `READ_ONLY` 保留表单骨架并去掉采集类操作按钮。新增/编辑下字段权限 `READ_ONLY` 按详情内容展示。整表 `DETAIL` 仍是详情页。

### 新增

- OCR、定位、扫码、签名运行采集。Schema 只保存声明与映射；接口与凭据由宿主 Adapter 注入。导出 `createAmapLocationAdapter({ key })`。
- 签名默认内联图片；`storageMode: 'ASSET'` 时保存 `assetId`。
- 表达式可按 `valueKey` 读取对象字段；宿主 `required: true` 只能加严必填。
- 运行表单铺满宿主高度；设计器窄宽收纳顶栏；动作栏跟随文档对齐。

## 0.4.0

发布日期：2026-09-09

容器可配置条件显隐；字段运行权限收敛为 `HIDDEN` / `READ_ONLY` / `EDITABLE`。未传 `fieldRuntimePolicy` 时按独立 Schema 工作；传入后键缺失默认 `HIDDEN`。
