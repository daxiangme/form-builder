---
title: 数据选择器
description: 数据对话框、人员/角色/组织/岗位与表单/流程引用的四种形态、Provider 类型与宿主接入示例。
outline: deep
---

# 数据选择器

数据对话框、自定义数据、人员 / 角色 / 组织 / 岗位、表单引用与流程引用是同一类控件：点按钮弹出「搜索 + 表格」，单选或多选后把选中行写回表单。它们共用一套宿主接入规范，叫 **Picker Provider**。

宿主按编码注册一个 Provider，用 `shape` 标明形态。表单文档只保存 Provider 编码、联动过滤条件和回填映射。列宽、搜索方法、URL、Token 都在 Provider 里，不会写进 Schema。

本文面向接入 `el-form-gen` 的 Vue 宿主。采集类组件见[采集组件](capture.md)，语言包见[语言](locale.md)，权限投影与关系保存见[关系表单宿主接入](../relations.md)。

## 职责划分

| 谁            | 保存什么                                     | 不保存什么                   |
| ------------- | -------------------------------------------- | ---------------------------- |
| 设计文档      | Provider 编码、过滤条件、回填映射、单选/多选 | 列定义、URL、Token、搜索方法 |
| Provider      | 形态、列、取数方式、树形规格、弹窗宽度       | 表单字段结构、字段 ID        |
| 运行值 / 提交 | `{ id, label }` 或其数组                     | 候选数据全量、接口原始响应   |

缺少对应 Provider 时，控件仍显示静态外观并给出可读原因，选择动作失败关闭，不会静默打开一个空弹窗。

## 接入总览

Provider 注册表和 `adapters` 平级，通过 `pickerProviders` 注入。设计器也接同一份，属性面板才能读出列名和形态。没有真实接口时，可用本地预览工厂先接上；生产环境换成自己的 Provider。

```ts
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { createLocalPreviewPickerProviders, type FormPickerProviderMap } from 'el-form-gen'

const pickerProviders: FormPickerProviderMap = createLocalPreviewPickerProviders()
```

```vue
<ElFormDesigner
  v-model="document"
  :catalogs="catalogs"
  :picker-providers="pickerProviders"
  :locale="zhCn"
  @save-request="handleSave"
/>

<ElFormRenderer
  v-model="value"
  :document="document"
  :picker-providers="pickerProviders"
  :locale="zhCn"
  @submit="handleSubmit"
/>
```

查询、重置、确认选择与分页「共 N 条」跟当前语言包走；Provider 标题和列名仍是宿主原文。接法与覆盖见[语言](locale.md)。

控件外观与定位、扫码一致：只读输入框和选择按钮同一行。设计态同样画出该按钮，但禁用。弹窗没有左树时，搜索栏和表格占满内容区。搜索栏提供「查询」和「重置」：查询按当前关键字与左树选中重新取第 1 页；重置清空关键字、左树高亮、每页条数和弹窗内已选行，再按第 1 页重新取数。`PAGED_LIST` 的分页条固定在底栏左侧，与「取消」「确认选择」同一行，可改每页条数。取消或关闭弹窗不提示、不改当前字段值。点遮罩不会关窗，避免改每页条数时误关。

走关系会话时 `pickerProviders` 在创建会话时注入，不要再传给 `ElFormRenderer`。语言仍传给 Renderer：

```ts
const session = createDesignerRuntimeSession({
  document,
  mode: 'CREATE',
  adapters,
  pickerProviders,
  adapterContext,
})
```

```vue
<ElFormRenderer :session="session" :locale="zhCn" />
```

## 四种形态

主区形态互斥，用 `shape` 写死。左侧分类树是正交修饰，可以叠在前三种上，不是第四种主形态。

```mermaid
flowchart TD
  Start{需要先选已发布定义吗} -->|是| REFERENCE["shape: REFERENCE 两段引用"]
  Start -->|否| Hierarchy{候选数据是层级的吗}
  Hierarchy -->|是| TREE["shape: TREE 树形表格 不分页"]
  Hierarchy -->|否| Paging{数据量需要翻页吗}
  Paging -->|是| PAGED["shape: PAGED_LIST 分页列表"]
  Paging -->|否| LIST["shape: LIST 不分页列表"]
  TREE --> LeftTree["可选 leftTree 左侧分类过滤"]
  PAGED --> LeftTree
  LIST --> LeftTree
```

| `shape`      | 类型                          | 什么时候用                         | 分页条       |
| ------------ | ----------------------------- | ---------------------------------- | ------------ |
| `LIST`       | `FormPickerListProvider`      | 候选不多，一次给全量               | 不显示       |
| `PAGED_LIST` | `FormPickerPagedListProvider` | 数据量大，接口或静态数据需要翻页   | 显示         |
| `TREE`       | `FormPickerTreeProvider`      | 候选本身是层级，例如科目、组织     | 不显示       |
| `REFERENCE`  | `FormPickerReferenceProvider` | 先选已发布表单或流程，再选记录实例 | 第一段不分页 |

`leftTree` 可以加在 `LIST`、`PAGED_LIST`、`TREE` 上。`REFERENCE` 本身不带左树，左树写在 `resolveRecords` 返回的记录段 Provider 上。

## 不分页列表 `LIST`

一次给全量。组件只做关键字与条件过滤，**不渲染分页条**。宿主 `search` 收到的是 `FormPickerListQuery`，没有 `pageNo` / `pageSize`，返回 `{ items, reason? }`。

必填：`shape: 'LIST'`、`columns`，以及 `data` 或 `search` 至少一个。

```ts
user: {
  shape: 'LIST',
  title: '选择员工',
  rowKey: 'id',
  labelKey: 'label',
  columns: [
    { code: 'label', label: '名称', minWidth: 160 },
    { code: 'description', label: '说明', minWidth: 220 },
  ],
  data: [{ id: 'user-1', label: '林晓岚', description: '产品中心 · 产品经理' }],
}
```

远程不分页时用 `search`，把接口原始数组丢回来即可：

```ts
async search({ keyword, conditions, context }) {
  const rows = await http.get('/api/users', { params: { keyword, tenant: context.applicationCode } })
  return { items: rows }
}
```

## 分页列表 `PAGED_LIST`

渲染分页条，放在弹窗底栏左侧，可改每页条数。「共 N 条」「条/页」用当前 Element Plus 语言包，见[语言](locale.md)。远程 `search` 的入参是 `FormPickerPagedQuery`（含 `pageNo` / `pageSize`），返回 `FormPickerPagedResult`，**`totalCount` 必填**。返回值没有总条数时，组件按当前页兜底，并在弹窗里写出原因，不会静默变成不分页。

`pageSize` 是默认每页条数（默认 20）。静态 `data` 由组件按当前页大小切页；用户改每页条数后，下一次查询会带上新的 `pageSize`。

```ts
employees: {
  shape: 'PAGED_LIST',
  title: '选择员工',
  searchPlaceholder: '搜索工号或姓名',
  pageSize: 5,
  rowKey: 'id',
  labelKey: 'name',
  columns: [
    { code: 'empNo', label: '工号', width: 120 },
    { code: 'name', label: '姓名', minWidth: 140 },
    { code: 'dept', label: '部门', minWidth: 180 },
  ],
  leftTree: {
    title: '部门',
    width: 160,
    rowKey: 'id',
    labelKey: 'name',
    data: [
      { id: 'dept-product', name: '产品中心' },
      { id: 'dept-rd', name: '研发中心' },
    ],
  },
  async search({ keyword, pageNo, pageSize, treeNodeId, context }) {
    const response = await http.get('/api/employees', {
      params: { keyword, pageNo, pageSize, deptId: treeNodeId, tenant: context.applicationCode },
    })
    return { items: response.data.rows, totalCount: response.data.total }
  },
}
```

没有左树时只声明 `shape`、`columns`、`pageSize` 和 `data`（或 `search`）即可。静态 `data` 由组件按当前页大小切页：

```ts
purchase_process: {
  shape: 'PAGED_LIST',
  title: '采购申请流程',
  searchPlaceholder: '搜索单号或标题',
  pageSize: 5,
  rowKey: 'id',
  labelKey: 'title',
  columns: [
    { code: 'instanceNo', label: '单号', width: 180 },
    { code: 'title', label: '标题', minWidth: 220 },
    { code: 'status', label: '状态', width: 110 },
  ],
  data: [
    { id: 'inst-1', instanceNo: 'P20260901001', title: '采购申请 #20260901001', status: '审批中' },
  ],
}
```

`FormPickerPagedQuery` 在公共字段之外多了：

| 字段                  | 说明             |
| --------------------- | ---------------- |
| `pageNo` / `pageSize` | 页码与每页条数   |
| `treeNodeId`          | 左树当前选中节点 |

## 树形 `TREE`

不分页，返回整棵（或当前层）树。数据可以本来就是嵌套的（默认读 `children`），也可以是扁平数组加 `tree.parentKey` 让组件组树。

必填：`shape: 'TREE'`、`columns`，以及 `data` 或 `search` 至少一个。开启 `tree.lazy` 时必须提供 `search`，按 `query.parentId` 逐层取子节点。

```ts
expense_items: {
  shape: 'TREE',
  title: '选择费用科目',
  tree: { parentKey: 'parentId', leafOnly: true, defaultExpandAll: true },
  rowKey: 'code',
  labelKey: 'name',
  columns: [
    { code: 'name', label: '科目名称', minWidth: 200, treeColumn: true },
    { code: 'code', label: '科目编码', width: 140 },
    { code: 'amount', label: '参考金额', width: 120, align: 'right' },
  ],
  data: [
    { code: 'C-OFFICE', name: '办公用品', parentId: '', amount: 0 },
    { code: 'O001', name: '订书机', parentId: 'C-OFFICE', amount: 28.5 },
    { code: 'C-TRAVEL', name: '差旅', parentId: '', amount: 0 },
    { code: 'O003', name: '上海出差', parentId: 'C-TRAVEL', amount: 1280 },
  ],
}
```

| `tree` 字段        | 作用                                      |
| ------------------ | ----------------------------------------- |
| `leafOnly`         | 只允许选叶子节点，分类行不可选            |
| `defaultExpandAll` | 默认展开全部，默认 `true`                 |
| `lazy`             | 懒加载，按 `query.parentId` 逐层取子节点  |
| `childrenKey`      | 嵌套子节点数组的键，默认 `children`       |
| `parentKey`        | 扁平数组的父标识键，声明后自动组树        |
| `rootValue`        | 组树时视为根的父值，默认空字符串与 `null` |

懒加载时用 `hasChildren: true` 告诉组件该节点还有下级。`search` 的入参是 `FormPickerTreeQuery`，按 `parentId` 逐层返回 `{ items, reason? }`：

```ts
org_nodes: {
  shape: 'TREE',
  tree: { lazy: true, leafOnly: true },
  columns: [
    { code: 'name', label: '名称', minWidth: 200, treeColumn: true },
    { code: 'id', label: '编码', width: 160 },
  ],
  async search({ parentId, keyword }) {
    const rows = await http.get('/api/orgs', { params: { parentId: parentId ?? '', keyword } })
    return { items: rows }
  },
}
```

## 两段引用 `REFERENCE`

先选已发布定义，再用 `resolveRecords` 得到记录段 Provider（必须是上面三种之一）。`REFERENCE` **没有 `columns`**，也不写 `leftTree`。

```ts
published_forms: {
  shape: 'REFERENCE',
  title: '引用已发布表单记录',
  definitions: {
    title: '选择已发布表单',
    data: [
      { code: 'vendor_form', name: '供应商档案', revision: 3 },
      { code: 'asset_form', name: '资产台账', revision: 1 },
    ],
  },
  resolveRecords: (definition) => pickerProviders[definition.code],
}
```

`definitions` 也可以用 `search` 远程查，入参带 `boundCode`，宿主可以据此裁权或置顶。

记录段 Provider 没有 `definitions` 时，运行只弹一次记录选择，例如已绑定的 `vendor_form`。

流程引用的主文案必须是业务展示名。行的 `label` 为空或等于 `id` 时会失败关闭，避免把引擎内部实例 ID 显示给用户。

## 左侧分类树

`leftTree` 不是独立形态。`LIST`、`PAGED_LIST`、`TREE` 都能带：左侧一棵分类树，右侧是该形态自己的表格。

静态数据用 `filterKey` 声明按哪一列比对；远程取数在 `search` 里读 `query.treeNodeId`。

```ts
office_supplies: {
  shape: 'LIST',
  title: '选择办公用品',
  columns: [
    { code: 'sku', label: '编码', width: 120 },
    { code: 'name', label: '名称', minWidth: 160 },
    { code: 'category', label: '分类', minWidth: 120 },
  ],
  leftTree: {
    title: '分类',
    width: 140,
    rowKey: 'id',
    labelKey: 'name',
    filterKey: 'categoryId',
    data: [
      { id: 'stationery', name: '文具' },
      { id: 'device', name: '设备' },
    ],
  },
  data: [
    { id: 's1', sku: 'S001', name: '中性笔', categoryId: 'stationery', category: '文具' },
    { id: 'd1', sku: 'D001', name: '显示器', categoryId: 'device', category: '设备' },
  ],
}
```

左树也支持 `load` 动态取节点、`parentKey` 由扁平数组组树。叠在树形主区上时，右侧仍是树表，只按选中分类过滤：

```ts
materials: {
  shape: 'TREE',
  tree: { parentKey: 'parentId', leafOnly: true, defaultExpandAll: true },
  leftTree: {
    title: '仓库',
    filterKey: 'warehouseId',
    data: [
      { id: 'wh-a', name: 'A仓' },
      { id: 'wh-b', name: 'B仓' },
    ],
  },
  columns: [
    { code: 'name', label: '物料名称', minWidth: 200, treeColumn: true },
    { code: 'code', label: '编码', width: 140 },
  ],
  data: [
    { code: 'C-RAW', name: '原材料', parentId: '' },
    { code: 'M-STEEL', name: '钢材', parentId: 'C-RAW', warehouseId: 'wh-a' },
  ],
}
```

分类行可以不写 `filterKey` 对应的值；只要叶子匹配，组件会保留祖先节点，树不会断。

## 公共参数

各形态都有的字段：

- `title`：弹窗标题，默认用字段的按钮文字
- `rowKey` / `labelKey`：标识与展示名键；不传时按常见字段名猜测
- `transform`：原始对象转标准行；不传时按 `rowKey` / `labelKey` / 列编码直读
- `searchPlaceholder`：搜索框占位，默认「搜索」
- `dialogWidth`：弹窗宽度 CSS 值，默认 `--dx-form-picker-dialog-width`（960px，小屏按视口收缩）
- `leftTree`：仅记录段三种形态；见上一节

列定义 `FormPickerColumn`：

| 字段         | 作用                                                            |
| ------------ | --------------------------------------------------------------- |
| `code`       | 列编码，同时是从原始对象读值的键，支持 `a.b` 形式的路径         |
| `label`      | 列标题                                                          |
| `width`      | 固定列宽（px）                                                  |
| `minWidth`   | 最小列宽（px）；未给 `width` 时默认 120，保证表格撑满不挤在左侧 |
| `align`      | `left`（默认）/ `center` / `right`                              |
| `format`     | 声明式格式：`NONE` / `DATE` / `DICTIONARY` / `ENUM`             |
| `treeColumn` | 树形模式下把展开箭头放到这一列                                  |

`format` 是声明式的，不接受函数。`DICTIONARY` 需要宿主取数时先翻译好，组件按原值展示。

三种 `search` 都能拿到的公共入参（`FormPickerQueryBase`）：

| 字段                    | 说明                                                          |
| ----------------------- | ------------------------------------------------------------- |
| `keyword`               | 搜索框内容，已去首尾空白                                      |
| `conditions`            | 表单 Schema 条件已按当前表单值求解后的结果                    |
| `treeNodeId`            | 左树当前选中节点                                              |
| `fieldId` / `fieldCode` | 触发查询的字段身份                                            |
| `componentType`         | 触发查询的组件类型，例如 `data-dialog`、`user`                |
| `parameters`            | 组件配置透传，含 `selectionMode`、`maxSelections`、`scope` 等 |
| `context`               | 宿主上下文，不写入表单文档                                    |

如果接口返回结构和列编码差得远，用 `transform` 收口：

```ts
transform: (raw) => ({
  id: raw.employeeId,
  label: raw.fullName,
  values: { empNo: raw.no, name: raw.fullName, dept: raw.orgName },
}),
```

## 单选、多选与回填

单选多选由**字段配置**决定，不在 Provider 里：属性面板的「选择模式」与「最多选择」。控件值是 `{ id, label }`，多选是它的数组。

`id` 与 `label` 由回填映射的角色决定：

- 标 `PRIMARY_KEY` 的源列写入 `id`，缺省用行的 `id`
- 标 `DISPLAY_NAME` 的源列写入 `label`，缺省用行的 `label`
- 标 `VALUE`（或不标角色）且填了目标字段的映射，会把该列的值受控回填到目标字段

回填走的是和采集组件同一套受控通道，隐藏、只读、公式字段不会被覆盖。

## 人员、角色、组织与岗位

这四个控件和数据对话框走完全相同的契约，编码默认就是组件类型（`user`、`role`、`organization`、`post`）。注册同名 Provider 就能拿到列宽、树形、分页和多列搜索。上面的 `user` 示例就是 `LIST` 最小写法。

**兼容旧接入**：0.5.0 起注入 `adapters.directory` 的宿主不改代码也能用。未注册对应 Provider 时，组件用 `directory` 端口合成一个 `shape: 'PAGED_LIST'`、只有「名称 + 说明」两列的 Provider，`subjectType` 传组件类型，`scope`、`cascade` 等组件配置从 `query.parameters` 透传。想要更好的表格体验时再迁到 Provider。

## 设计器侧怎么配

1. 从组件库拖入数据对话框、自定义数据、人员类或引用类字段。
2. 在「数据选择」里选 Provider 编码。下拉列出已注册的 Provider，以及 `catalogs.optionSources`（引用类用 `catalogs.resources` 里 `kind` 为 `FORM` / `PROCESS` 的项）。
3. 属性面板会显示该 Provider 的形态，并把列列出来，供「查询条件」的列和「回填映射」的源列直接下拉选。
4. 配「查询条件」做联动过滤，例如用本表的「部门关键字」字段过滤员工列表。
5. 配「回填映射」，至少给出 `PRIMARY_KEY` 与 `DISPLAY_NAME`。
6. 保存文档。绑定了未注册的编码时诊断会报 `PICKER_PROVIDER_MISSING`；`shape` 不合法时报 `PICKER_PROVIDER_SHAPE`。

设计器没有注入 `pickerProviders` 时仍可保存，只是读不到列名，条件与回填的源列需要手填编码。

## 提交里的值

单选：

```json
{ "employee": { "id": "E002", "label": "陈睿" } }
```

多选：

```json
{ "notifyRoles": [{ "id": "role-1", "label": "流程管理员" }] }
```

## 本地预览

没有真实接口时，使用 `createLocalPreviewPickerProviders()`。它按编码给出一份内存数据，覆盖四种形态和左树叠加，注入后即可在设计器里绑定这些编码，再改成自己的 `search`。

| 编码                         | 形态                | 说明                      |
| ---------------------------- | ------------------- | ------------------------- |
| `user`                       | `LIST`              | 静态列表                  |
| `office_supplies`            | `LIST` + 左树       | 按分类过滤                |
| `purchase_process`           | `PAGED_LIST`        | 静态数据由组件切页        |
| `employees`                  | `PAGED_LIST` + 左树 | 远程 `search`，按部门过滤 |
| `expense_items`              | `TREE`              | 扁平组树，只能选叶子      |
| `materials`                  | `TREE` + 左树       | 按仓库过滤                |
| `org_nodes`                  | `TREE` 懒加载       | 按 `parentId` 取子节点    |
| `vendor_form` / `asset_form` | `LIST`              | 已绑定记录，直接选        |
| `published_forms`            | `REFERENCE`         | 先选定义，再选记录        |
