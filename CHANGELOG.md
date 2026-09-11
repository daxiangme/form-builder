# 版本日志

三个发布包 `@daxiangme/form-core`、`@daxiangme/form-adapter`、`el-form-gen` 使用同一版本号。普通 Vue 应用只升级主包即可，core 与 adapter 会作为传递依赖跟上。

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
