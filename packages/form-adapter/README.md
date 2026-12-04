# @daxiangme/form-adapter

`el-form-gen` 的内部本地预览和 DX BPM 宿主适配实现。普通 Vue 应用请从 [`el-form-gen`](https://www.npmjs.com/package/el-form-gen) 导入工厂函数。传输生命周期由宿主提供，Adapter 不保存 Token，也不创建 Axios 实例。

```ts
import { createDxBpmFormAdapter, createLocalPreviewFormAdapter } from 'el-form-gen'

const adapters = createDxBpmFormAdapter({
  transport: {
    request: ({ method, path, query, body }) =>
      dxHttp.request({ method, url: path, params: query, data: body }),
    download: ({ path, query }) => dxHttp.download(path, { params: query }),
  },
  context: { applicationCode: 'expense', resourceCode: 'expense-form', recordToken },
})
```

`createLocalPreviewFormAdapter()` 返回 `{ adapters, dispose }`；其文件只保存在当前页面的内存与 Object URL 中，不会产生业务网络请求。没有真实服务时，可用它先跑通 OCR、扫码、定位（含选点）、目录查询和受控 iframe，定位结果使用固定 `FormLocationValue`。页面卸载时调用 `dispose()`。

数据选择类控件不走 Adapter 端口。`createLocalPreviewPickerProviders()` 返回一份 `FormPickerProviderMap` 示例，按 `shape` 覆盖不分页列表、分页列表、树形、左树叠加、懒加载、单段记录与两段引用，注入 `pickerProviders` 即可。参数规范见[数据选择器](../../docs/guide/pickers.md)。选择器按钮与分页文案由宿主传入的 Element Plus 语言包决定，见[语言](../../docs/guide/locale.md)。

生产宿主需要真实地图时，可使用 `createAmapLocationAdapter({ key })`。Key 由调用方传入，SDK 通过动态脚本加载，不增加 npm 依赖。DX BPM 工厂的扫码、定位和受控页面通过 `extras` 注入，缺少端口时对应控件失败关闭，包内不写 BPM picker HTTP。采集组件的设计配置与取值约定见[采集组件](../../docs/guide/capture.md)。

## 端口索引

| 能力                              | 注入位置                              | 缺失时                     |
| --------------------------------- | ------------------------------------- | -------------------------- |
| 文件上传与下载                    | `adapters.asset`                      | 上传动作失败关闭           |
| 人员 / 角色 / 组织 / 岗位（兼容） | `adapters.directory`                  | 回退到 `pickerProviders`   |
| 数据选择、目录选择、引用选择      | `pickerProviders`（与 adapters 平级） | 选择动作失败关闭并给出原因 |
| 受控 iframe                       | `adapters.embeddedResource`           | 页面不加载                 |
| OCR / 扫码 / 定位 / 个人签名      | `adapters.ocr` 等                     | 采集动作失败关闭           |
| 动态选项与数据源                  | `adapters.dataSource`                 | 选项为空                   |
| 远程验证                          | `adapters.remoteValidation`           | 该规则不生效               |
| 导航与宿主动作                    | `adapters.navigation` / `hostAction`  | 按钮失败关闭               |
| 关系候选与原子保存                | 关系端口                              | 关系表单无法保存           |

## 0.3 关系表单接入

关系数据加载、候选查询、已选回显、确认前校验及原子保存通过 Core 定义的关系端口接入。候选页和已选集合相互独立，取消查询不生成关联操作；选择现有实体产生 `LINK`，解除关系产生 `UNLINK`，均不删除共享目标实体。

DX BPM 工厂通过 `extras` 注入宿主实现的关系端口，不在包内猜测业务 HTTP 地址。候选鉴权、版本、幂等、事务和保存结果查询由宿主负责。宿主引用只能存在运行值或 Adapter 上下文，不得写入 Schema 或日志。

`createLocalRelationFormAdapter({ initialState, candidates })` 返回 `{ adapters, save, setSaveScenario, setSelectionScenario, dispose }`，使用独立内存副本提供分页、回显、确认校验和原子保存。没有后端时，可用 `setSaveScenario` 指定保存结果为成功、拒绝、冲突或回执丢失；回执丢失后通过 `adapters.submissionStatus.resolve` 取回原批次。该工厂不提供生产鉴权或数据库持久化。

0.2 的平面子表值需要显式迁移；预览 `rowId` 不能猜作持久化主键。三个发布包必须保持版本一致，普通 Vue 应用继续仅从 `el-form-gen` 导入。完整身份、权限、回执及迁移约定参见[关系接入文档](https://github.com/daxiangme/form-builder/blob/main/docs/relations.md)。
