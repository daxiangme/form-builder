# `@daxiangme/form-react`

React 19 + shadcn/ui（`radix-nova`）可视化表单设计器与运行渲染器，复用 `@daxiangme/form-core`，与 Vue 3 版 `el-form-gen` 读写同一份 `DesignerDocument`。

## 安装与对等依赖

```bash
pnpm add @daxiangme/form-react
```

对等依赖：

- `react`: `^19.0.0`
- `react-dom`: `^19.0.0`

依赖树不包含 `vue`、`element-plus` 与 `lucide-react`。

## 入口与样式

| 入口                              | 说明                                                                                                      |
| --------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `@daxiangme/form-react`           | 文档创建、编解码、诊断、迁移、运行会话及稳定公共类型（名称与 `el-form-gen` 一致）                         |
| `@daxiangme/form-react/renderer`  | `FormRenderer`（独立入口）与 `FormSessionRenderer`（会话入口），不含设计器与拖拽依赖                      |
| `@daxiangme/form-react/designer`  | `FormDesigner`（完整可视化设计器，包含 `@dnd-kit` 拖拽与键盘操作）                                        |
| `@daxiangme/form-react/style.css` | 独立编译样式，包裹在 `@layer dx-form` 内，不写全局选择器与 `!important`，不要求宿主 Tailwind 扫描组件产物 |

### 使用示例

```tsx
import '@daxiangme/form-react/style.css'
import { createDemoDesignerDocument } from '@daxiangme/form-react'
import { FormRenderer, type FormRendererHandle } from '@daxiangme/form-react/renderer'
import { FormDesigner } from '@daxiangme/form-react/designer'
```

## 主题、密度与 `--dx-form-*` 变量清单

明暗模式自动跟随宿主 `<html class="dark">`，密度跟随 `data-density="compact"`，减弱动效自动响应 `prefers-reduced-motion: reduce`。

所有变量均内置默认值，宿主可在 `.dx-form, .dx-form-portal` 上覆盖映射自身设计令牌：

| 类别 | 变量名                                                           | 浅色默认值                                                  | 深色默认值                        |
| ---- | ---------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------- |
| 底色 | `--dx-form-background`                                           | `#FFFFFF`                                                   | `#18181B`                         |
| 底色 | `--dx-form-surface`                                              | `#FFFFFF`                                                   | `#18181B`                         |
| 底色 | `--dx-form-inset` / `-inset-hover`                               | `#F5F6F8` / `#EEF0F3`                                       | `#212124` / `#29292D`             |
| 底色 | `--dx-form-popover`                                              | `#FFFFFF`                                                   | `#18181B`                         |
| 底色 | `--dx-form-hover` / `-selected`                                  | `#F4F5F7` / `#E6ECFC`                                       | `#232326` / `#232B45`             |
| 前景 | `--dx-form-foreground`                                           | `#18181B`                                                   | `#FAFAFA`                         |
| 前景 | `--dx-form-muted-foreground` / `-placeholder`                    | `#71717A`                                                   | `#A1A1AA`                         |
| 前景 | `--dx-form-disabled-foreground`                                  | `#A1A1AA`                                                   | `#52525B`                         |
| 线条 | `--dx-form-border` / `-input`                                    | `#E4E4E7`                                                   | `#27272A` / `#3F3F46`             |
| 线条 | `--dx-form-ring`                                                 | `#3E63DD`                                                   | `#7B96F5`                         |
| 强调 | `--dx-form-primary` / `-primary-foreground`                      | `#3E63DD` / `#FFFFFF`                                       | `#5B7BF0` / `#FFFFFF`             |
| 强调 | `--dx-form-danger` / `-danger-foreground`                        | `#DC2626` / `#FFFFFF`                                       | `#EF4444` / `#FFFFFF`             |
| 强调 | `--dx-form-warning` / `-success` / `-info`                       | `#D97706` / `#16A34A` / `#3E63DD`                           | `#F59E0B` / `#22C55E` / `#7B96F5` |
| 圆角 | `--dx-form-radius` / `-control` / `-popover` / `-card`           | `10px` / `10px` / `14px` / `16px`                           | 同左                              |
| 阴影 | `--dx-form-shadow-raised` / `-popover`                           | 浮起 / 弹层两档                                             | 同左                              |
| 字体 | `--dx-form-font-sans` / `-font-mono`                             | 系统字体栈 / 等宽栈                                         | 同左                              |
| 字号 | `--dx-form-text-caption` / `-body` / `-title`                    | `12px` / `14px` / `16px`                                    | 同左                              |
| 密度 | `--dx-form-field-gap` / `-group-padding` / `-row-height`         | 标准 `12px` / `16px` / `44px`；紧凑 `8px` / `12px` / `36px` | 同左                              |
| 弹层 | `--dx-form-dialog-sm` / `-md` / `-lg` / `-xl`                    | `480px` / `640px` / `800px` / `1024px`                      | 同左                              |
| 弹层 | `--dx-form-sheet-md` / `-lg`                                     | `clamp(720px, 50vw, 960px)` / `clamp(960px, 66vw, 1280px)`  | 同左                              |
| 动效 | `--dx-form-duration-feedback` / `-small` / `-panel` / `-spatial` | `120ms` / `180ms` / `240ms` / `300ms`                       | 同左                              |
| 缓动 | `--dx-form-ease-enter` / `-exit` / `-standard`                   | 标准补间曲线                                                | 同左                              |

## 取值约定

- 日历日期：`yyyy-MM-dd` 文本（与时区无关）。
- 一天中的时刻：`HH:mm:ss` 文本。
- 时间点：UTC 毫秒时间戳（`number`），展示与输入按宿主传入的 `timeZone`（IANA 时区）换算。
- 版本与身份：不透明值，只做相等比较。

完整 UI 交互与动效规范见仓库 `docs/design/form-react-ui-spec.md`。
