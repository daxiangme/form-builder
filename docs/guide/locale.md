---
title: 语言
description: 把宿主已有的 Element Plus 语言包传给设计器与 Renderer，分页与选择器文案跟随同一份配置。
outline: deep
---

# 语言

`el-form-gen` 不另做一套 i18n。宿主项目里已经在用的 Element Plus 语言包原样传入即可，写法和 `app.use(ElementPlus, { locale })`、`ElConfigProvider` 相同。

分页「共 N 条」、日期、空态等走语言包本身；查询、重置、全部、取消、确认选择等组件自有文案按语言包的 `name` 切换。Provider 标题、列名和已填写的搜索占位仍是宿主原文，不会被翻译。

本文面向接入 `el-form-gen` 的 Vue 宿主。选择器形态与 Provider 见[数据选择器](pickers.md)，采集组件见[采集组件](capture.md)，关系会话见[关系表单宿主接入](../relations.md)。

## 怎么传

从 `element-plus/es/locale/lang/*` 取任意一种（`zh-cn`、`en`、`zh-tw`、`ja` 等），传给设计器或 Renderer：

```ts
import zhCn from 'element-plus/es/locale/lang/zh-cn'
```

```vue
<ElFormDesigner v-model="document" :locale="zhCn" @save-request="handleSave" />
<ElFormRenderer v-model="value" :document="document" :locale="zhCn" @submit="handleSubmit" />
```

关系会话把数据放在 `session` 里，**语言仍传给 Renderer**，不要写进 `createDesignerRuntimeSession`：

```vue
<ElFormRenderer :session="session" :locale="zhCn" />
```

运行时改语言：把传入的 `locale` 换成另一份语言包即可，和宿主切换 Element Plus 语言的方式一致。

## 三种接法

只选一种主路径。组件上的 `locale` 优先于插件，插件优先于宿主已经装好的 Element Plus 语言。

| 接法     | 写法                                         | 什么时候用                                                            |
| -------- | -------------------------------------------- | --------------------------------------------------------------------- |
| 组件属性 | `:locale="zhCn"`                             | 只让设计器 / Renderer 跟这份语言，或要和页面其他区域分开              |
| 插件默认 | `app.use(ElFormGenPlugin, { locale: zhCn })` | 全局注册两个组件，并给它们同一份默认语言                              |
| 跟随宿主 | 不传 `locale`                                | 项目已经 `app.use(ElementPlus, { locale })` 或包了 `ElConfigProvider` |

```ts
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import ElFormGenPlugin from 'el-form-gen'

createApp(App)
  .use(ElementPlus, { locale: zhCn })
  .use(ElFormGenPlugin, { locale: zhCn })
  .mount('#app')
```

三种接法传入的都是同一类对象：`element-plus/es/locale` 的 `Language`。主包类型是 `ElFormElementPlusLocale`。

## 什么会变

| 会跟语言走                                     | 不跟语言走                                                                       |
| ---------------------------------------------- | -------------------------------------------------------------------------------- |
| 分页「共 N 条」「条/页」、上一页 / 下一页      | Provider `title`、列名、搜索占位（宿主写了就用原文）                             |
| 日期、下拉空态、对话框关闭等 Element Plus 控件 | 字段标签、选项文案、回填后的 `{ id, label }`                                     |
| 查询、重置、全部、取消、确认选择               | 设计器顶栏、组件库、属性面板标题（目前固定中文；面板里的日期、分页仍跟语言包走） |
| 未绑定 Provider、查询失败等选择器提示          | 设计文档里的国际化词条（见下一节）                                               |

`searchPlaceholder` 只有 Provider 没写时才用组件文案（「搜索」/ `Search`）。写了「搜索工号或姓名」就保持原句。

## 组件自有文案

组件自有文案按语言包 `name` 选择内置表，不是 Element Plus 官方词条：

| `locale.name`               | 组件文案                             |
| --------------------------- | ------------------------------------ |
| `zh-cn`                     | 简体中文                             |
| `zh-tw` / `zh-hk` / `zh-mo` | 繁体中文                             |
| `en`                        | 英文                                 |
| 其他 Element Plus 语言      | 回退英文；分页等控件仍用该语言包本身 |

未传任何语言时，Element Plus 默认英文，组件自有文案也是英文。中文项目请显式传入 `zh-cn`，或让宿主 `app.use(ElementPlus, { locale: zhCn })`。

## 覆盖某一句

多数项目不必改。只要改「确认选择」等单句时，在同一份语言包上写 `el.daxiangForm`，不必另做配置：

```ts
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import type { ElFormLocaleMessages } from 'el-form-gen'

const locale = {
  ...zhCn,
  el: {
    ...zhCn.el,
    daxiangForm: {
      confirmSelection: '确定',
    } satisfies Partial<ElFormLocaleMessages>,
  },
}
```

完整键名见导出类型 `ElFormLocaleMessages`。带 `{code}`、`{count}` 的句子覆盖时请保留占位：

| 键                                                                    | 简体默认                                                   | 用在                                     |
| --------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------- |
| `search` / `reset`                                                    | 查询 / 重置                                                | 选择器搜索栏                             |
| `cancel` / `confirm` / `confirmSelection`                             | 取消 / 确认 / 确认选择                                     | 选择器底栏；`confirm` 也用于通用确认弹窗 |
| `all`                                                                 | 全部                                                       | 左树「全部」                             |
| `searchPlaceholder`                                                   | 搜索                                                       | Provider 未写占位时                      |
| `noMatchingRecords`                                                   | 没有匹配记录                                               | 表格空态                                 |
| `queryFailed`                                                         | 查询失败，选择已失败关闭                                   | 取数失败                                 |
| `loadChildrenFailed` / `loadLeftTreeFailed`                           | 加载子节点失败 / 加载分类树失败                            | 懒加载树、左树                           |
| `noSelectableRecord`                                                  | 未选择可用记录，当前值保持不变                             | 确认时没有可用行                         |
| `maxSelections` / `selectedCount`                                     | 最多只能选择 `{count}` 项 / 已选 `{count}` 项              | 多选上限与底栏计数                       |
| `listSeparator`                                                       | `、`                                                       | 多选回显分隔                             |
| `placeholderUnselected` / `placeholderSelectData`                     | 未选择 / 请选择数据                                        | 字段空态                                 |
| `placeholderSelectFormRecord` / `placeholderSelectProcessInstance`    | 请选择表单记录 / 请选择流程实例                            | 引用字段空态                             |
| `definitionTitleForm` / `definitionTitleProcess` / `searchDefinition` | 选择已发布表单 / 选择已发布流程 / 搜索定义                 | 两段引用的定义段                         |
| `recordTitleForm` / `recordTitleProcess`                              | 选择业务记录 / 选择流程实例                                | 两段引用的记录段                         |
| `resolveRecordProviderFailed`                                         | 解析记录选择器失败                                         | 定义选完后找不到记录 Provider            |
| `processDisplayNameInvalid`                                           | 流程引用不能把引擎内部 ID 当作展示值                       | 流程展示名校验                           |
| `pickerProviderMissing` / `pickerProviderUnbound`                     | 宿主未注册数据选择器 `{code}`… / 尚未绑定数据选择器…       | 未注册或未绑定                           |
| `lookupProviderMissing` / `lookupProviderUnbound`                     | 宿主未注册引用选择器 `{code}`… / 尚未绑定已发布表单或流程… | 引用未注册或未绑定                       |

自定义外壳需要同一套句子时，可在设计器 / Renderer 子树里调用 `useFormLocale()`，用返回的 `text('confirmSelection')` 取值。

## 和文档里的「国际化」不是一回事

设计器「表单配置 → 国际化」保存的是字段标签等**文档词条**（`document.i18n`），按当前语言 / 默认语言 / 原文回退。那是表单内容，不是 Element Plus 控件语言。

控件语言只看本文的 `locale`。两套不要混用，也不要把语言包写进 Schema。
