# 版本日志

`el-form-gen` 与内部依赖 `@daxiangme/form-core`、`@daxiangme/form-adapter` 使用同一版本号。普通 Vue 应用只升级本包即可。

完整仓库说明见 [GitHub CHANGELOG](https://github.com/daxiangme/form-builder/blob/main/CHANGELOG.md)。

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
