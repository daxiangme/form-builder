import { readFile, readdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const workspaceRoot = fileURLToPath(new URL('..', import.meta.url))
const requireFromFormVue = createRequire(
  new URL('../packages/el-form-gen/package.json', import.meta.url),
)
const remixIconCollection = requireFromFormVue('@iconify-json/ri').icons
const checks = [
  {
    directory: 'packages/form-core/src',
    forbidden: [
      [/from\s+['"]vue(?:\/|['"])/u, 'form-core 不得依赖 Vue'],
      [/from\s+['"]react(?:-dom)?(?:\/|['"])/u, 'form-core 不得依赖 React'],
      [/from\s+['"]element-plus(?:\/|['"])/u, 'form-core 不得依赖 Element Plus'],
      [/axios|pinia|vue-router/u, 'form-core 不得依赖 HTTP、Router 或 Pinia'],
    ],
  },
  {
    directory: 'packages/form-adapter/src',
    forbidden: [
      [/from\s+['"]vue(?:\/|['"])/u, 'form-adapter 不得依赖 Vue'],
      [/from\s+['"]react(?:-dom)?(?:\/|['"])/u, 'form-adapter 不得依赖 React'],
      [/from\s+['"]element-plus(?:\/|['"])/u, 'form-adapter 不得依赖 Element Plus'],
      [/@\/|axios/u, 'form-adapter 不得依赖宿主别名或 Axios'],
    ],
  },
  {
    directory: 'packages/el-form-gen/src',
    forbidden: [
      [/@\//u, 'el-form-gen 不得使用宿主源码别名'],
      [/--dx-(?!form-)/u, 'el-form-gen 不得依赖 DX BPM 主题 Token'],
      [/agilebpm|dstz/u, 'el-form-gen 不得复用旧工程运行命名'],
    ],
  },
  {
    directory: 'packages/form-react/src',
    forbidden: [
      [/from\s+['"]vue(?:\/|['"])/u, 'form-react 不得依赖 Vue'],
      [/from\s+['"]element-plus(?:\/|['"])/u, 'form-react 不得依赖 Element Plus'],
      [/from\s+['"]lucide-react(?:\/|['"])/u, 'form-react 不得依赖 lucide-react'],
      [/from\s+['"]antd(?:\/|['"])|from\s+['"]@mui\//u, 'form-react 不得引入 Ant Design 或 MUI'],
      [/from\s+['"]@daxiangme\/form-adapter(?:\/|['"])/u, 'form-react 不得依赖 form-adapter'],
      [/\baxios\b/u, 'form-react 不得直接发 HTTP'],
      [/window\.open\s*\(/u, 'form-react 不得直接调用 window.open'],
      [/\b(?:localStorage|sessionStorage)\b/u, 'form-react 不得直接读写浏览器存储'],
      [/new\s+Notification\s*\(/u, 'form-react 不得直接调用 Notification'],
      [/!important/iu, 'form-react 样式不得使用 !important'],
      [/@\//u, 'form-react 不得使用宿主源码别名'],
      [/--dx-(?!form-)/u, 'form-react 不得直接引用宿主 --dx-* 变量'],
      [/agilebpm|dstz/u, 'form-react 不得复用旧工程运行命名'],
    ],
  },
  ...['form-core', 'form-adapter', 'el-form-gen', 'form-react'].map((packageName) => ({
    directory: `packages/${packageName}/dist`,
    forbidden: [
      [/@\//u, '发布产物不得保留宿主源码别名'],
      [/--dx-(?!form-)/u, '发布产物不得依赖宿主 --dx-* Token'],
      [/agilebpm|dstz/u, '发布产物不得保留旧工程运行命名'],
    ],
  })),
]

const failures = []
for (const check of checks) {
  const files = await collectSourceFiles(join(workspaceRoot, check.directory))
  for (const file of files) {
    if (file.endsWith('ri-subset.ts')) continue
    const source = await readFile(file, 'utf8')
    for (const [pattern, message] of check.forbidden) {
      if (pattern.test(source)) failures.push(`${relative(workspaceRoot, file)}: ${message}`)
    }
  }
}

// 检查 form-react 独立 CSS 产物不污染宿主（R-08）
const formReactCssPath = join(workspaceRoot, 'packages/form-react/dist/style.css')
try {
  const css = await readFile(formReactCssPath, 'utf8')
  if (/!important/iu.test(css)) {
    failures.push('packages/form-react/dist/style.css: 发布样式不得包含 !important')
  }
  if (/:root\b/u.test(css)) {
    failures.push('packages/form-react/dist/style.css: 发布样式不得包含 :root 全局选择器')
  }
  if (!/@layer\s+dx-form\b/u.test(css)) {
    failures.push('packages/form-react/dist/style.css: 发布样式必须包裹在 @layer dx-form 内')
  }
} catch {
  failures.push('packages/form-react/dist/style.css: 缺少独立样式构建产物')
}

// 检查 form-react 渲染器入口不包含设计器与拖拽依赖（R-15）
const formReactRendererPath = join(workspaceRoot, 'packages/form-react/dist/renderer.js')
try {
  const rendererJs = await readFile(formReactRendererPath, 'utf8')
  if (/@dnd-kit\//u.test(rendererJs)) {
    failures.push('packages/form-react/dist/renderer.js: 渲染器入口不得引入拖拽库 @dnd-kit')
  }
} catch {
  failures.push('packages/form-react/dist/renderer.js: 缺少渲染器构建产物')
}

for (const directory of [
  'packages/form-core/src',
  'packages/el-form-gen/src',
  'packages/form-react/src',
]) {
  const files = await collectSourceFiles(join(workspaceRoot, directory))
  for (const file of files) {
    if (file.endsWith('ri-subset.ts')) continue
    const source = await readFile(file, 'utf8')
    for (const match of source.matchAll(/ri:([a-z0-9-]+)/gu)) {
      const iconName = match[1]
      if (!remixIconCollection.icons[iconName] && !remixIconCollection.aliases?.[iconName]) {
        failures.push(
          `${relative(workspaceRoot, file)}: 图标 ri:${iconName} 未随包提供，会触发外部 CDN 请求`,
        )
      }
    }
  }
}

if (failures.length > 0) {
  process.stderr.write(`${failures.join('\n')}\n`)
  process.exitCode = 1
} else {
  process.stdout.write('包依赖边界检查通过\n')
}

async function collectSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const target = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...(await collectSourceFiles(target)))
    else if (['.ts', '.tsx', '.vue', '.css', '.scss', '.js', '.map'].includes(extname(entry.name)))
      files.push(target)
  }
  return files
}
