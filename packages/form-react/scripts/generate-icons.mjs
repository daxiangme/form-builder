import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = fileURLToPath(new URL('..', import.meta.url))
const workspaceRoot = fileURLToPath(new URL('../../..', import.meta.url))
const requireHere = createRequire(import.meta.url)
const riCollection = requireHere('@iconify-json/ri/icons.json')

/** 常用界面兜底图标，确保静态子集始终包含基础交互所需图标。 */
const BASELINE_ICONS = [
  'add-line',
  'alert-line',
  'apps-line',
  'arrow-down-s-line',
  'arrow-left-line',
  'arrow-left-s-line',
  'arrow-right-line',
  'arrow-right-s-line',
  'arrow-up-down-line',
  'arrow-up-s-line',
  'attachment-2',
  'barcode-line',
  'calendar-event-line',
  'calendar-line',
  'calendar-schedule-line',
  'check-line',
  'checkbox-circle-line',
  'close-line',
  'code-s-slash-line',
  'computer-line',
  'delete-bin-line',
  'draggable',
  'edit-line',
  'error-warning-line',
  'eye-line',
  'file-copy-line',
  'file-download-line',
  'file-line',
  'file-upload-line',
  'filter-off-line',
  'focus-3-line',
  'function-line',
  'grid-line',
  'hammer-line',
  'inbox-line',
  'information-line',
  'layout-grid-line',
  'layout-row-line',
  'link',
  'list-check-2',
  'loader-4-line',
  'lock-line',
  'map-pin-line',
  'more-2-line',
  'plug-line',
  'printer-line',
  'qr-code-line',
  'qr-scan-2-line',
  'quill-pen-line',
  'refresh-line',
  'restart-line',
  'save-line',
  'search-line',
  'settings-3-line',
  'side-bar-line',
  'smartphone-line',
  'sort-number-asc',
  'star-fill',
  'star-line',
  'subtract-line',
  'table-line',
  'time-line',
  'upload-cloud-2-line',
  'arrow-go-back-line',
  'arrow-go-forward-line',
  'node-tree',
  'equalizer-line',
  'database-2-line',
  'magic-line',
]

const discovered = new Set(BASELINE_ICONS)
const scanDirs = [join(workspaceRoot, 'packages/form-core/src'), join(packageRoot, 'src')]

for (const dir of scanDirs) {
  const files = await collectFiles(dir)
  for (const file of files) {
    if (file.endsWith('ri-subset.ts')) continue
    const content = await readFile(file, 'utf8')
    for (const match of content.matchAll(/ri:([a-z0-9-]+)/gu)) {
      discovered.add(match[1])
    }
  }
}

const resolvedIcons = {}
const missing = []
for (const name of [...discovered].sort()) {
  const iconData = resolveIcon(name)
  if (!iconData) {
    missing.push(name)
    continue
  }
  resolvedIcons[name] = iconData
}

if (missing.length > 0) {
  process.stderr.write(`以下 Remix 图标在 @iconify-json/ri 中不存在: ${missing.join(', ')}\n`)
  process.exit(1)
}

const outputDir = join(packageRoot, 'src/icons')
await mkdir(outputDir, { recursive: true })
const output = `// 本文件由 scripts/generate-icons.mjs 自动生成，请勿手改。
import type { IconifyIcon } from '@iconify/react/offline'

/** 构建期离线提取的 Remix Icon 子集，运行时零外部网络请求，也不写入全局 Iconify 集合。 */
export const RI_ICON_SUBSET: Readonly<Record<string, IconifyIcon>> = ${JSON.stringify(
  resolvedIcons,
  null,
  2,
)}
`

await writeFile(join(outputDir, 'ri-subset.ts'), output, 'utf8')
process.stdout.write(`已离线提取 ${Object.keys(resolvedIcons).length} 个 Remix Icon 图标。\n`)

function resolveIcon(name) {
  const defaultWidth = riCollection.width ?? 24
  const defaultHeight = riCollection.height ?? 24
  let targetName = name
  let overrides = {}
  const visited = new Set()
  while (riCollection.aliases?.[targetName] && !visited.has(targetName)) {
    visited.add(targetName)
    const alias = riCollection.aliases[targetName]
    overrides = { ...alias, ...overrides }
    targetName = alias.parent
  }
  const base = riCollection.icons?.[targetName]
  if (!base) return null
  return {
    body: base.body,
    width: overrides.width ?? base.width ?? defaultWidth,
    height: overrides.height ?? base.height ?? defaultHeight,
  }
}

async function collectFiles(dir) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return []
  }
  const result = []
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) result.push(...(await collectFiles(full)))
    else if (['.ts', '.tsx'].includes(extname(entry.name))) result.push(full)
  }
  return result
}
