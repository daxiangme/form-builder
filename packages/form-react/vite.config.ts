import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import dts from 'vite-plugin-dts'

/**
 * 将独立样式产物严格限定在 `@layer dx-form` 内，并清除 Tailwind 自动发出的全局选择器。
 *
 * 保证不出现 `:root`、`html`、`body`、裸通配符 `*` 及 `!important` 污染宿主样式。
 */
function scopeFormReactCssPlugin(): Plugin {
  return {
    name: 'dx-form-scope-css',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        if (item.type !== 'asset' || !item.fileName.endsWith('.css')) continue
        let css = typeof item.source === 'string' ? item.source : item.source.toString('utf8')
        // 将 Tailwind 主题层生成的 :root/:host 作用域收敛到组件命名空间与弹层容器
        css = css.replace(/:root\s*,\s*:host\b/g, '.dx-form, .dx-form-portal')
        css = css.replace(/:root\b/g, '.dx-form, .dx-form-portal')
        // 将 @layer properties 的通用通配重置收敛到组件作用域内部
        css = css.replace(
          /\*\s*,\s*::before\s*,\s*::after\s*,\s*::backdrop/g,
          '.dx-form *, .dx-form ::before, .dx-form ::after, .dx-form-portal *, .dx-form-portal ::before, .dx-form-portal ::after',
        )
        css = css.replace(
          /\*\s*,\s*:before\s*,\s*:after\s*,\s*::backdrop/g,
          '.dx-form *, .dx-form :before, .dx-form :after, .dx-form-portal *, .dx-form-portal :before, .dx-form-portal :after',
        )
        // 移除 Tailwind 或动画库偶发注入的 !important（R-08 硬性要求）
        css = css.replace(/\s*!important/gi, '')
        // 提取 @property 与 @keyframes 放在顶层（CSS 规范要求 @property 不可嵌套在 @layer 内），其余统一包裹到 @layer dx-form
        const topLevelAtRules: string[] = []
        const bodyCss = extractTopLevelAtRules(css, ['@property', '@keyframes'], topLevelAtRules)
        item.source = `${topLevelAtRules.join('\n')}\n@layer dx-form {\n${bodyCss}\n}\n`
      }
    },
  }
}

function extractTopLevelAtRules(css: string, ruleNames: string[], collected: string[]): string {
  let result = ''
  let index = 0
  while (index < css.length) {
    const matched = ruleNames.find(
      (name) =>
        css.startsWith(name, index) &&
        (index === 0 || /[\s};]/.test(css[index - 1]!)) &&
        /\s/.test(css[index + name.length] ?? ''),
    )
    if (!matched) {
      result += css[index]
      index += 1
      continue
    }
    const braceIndex = css.indexOf('{', index)
    if (braceIndex === -1) {
      result += css[index]
      index += 1
      continue
    }
    let depth = 0
    let cursor = braceIndex
    while (cursor < css.length) {
      if (css[cursor] === '{') depth += 1
      else if (css[cursor] === '}') {
        depth -= 1
        if (depth === 0) {
          cursor += 1
          break
        }
      }
      cursor += 1
    }
    collected.push(css.slice(index, cursor).trim())
    index = cursor
  }
  return result.trim()
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    scopeFormReactCssPlugin(),
    dts({
      entryRoot: 'src',
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      exclude: ['src/icons/ri-subset.ts'],
      rollupTypes: false,
    }),
  ],
  build: {
    lib: {
      entry: {
        index: resolve(__dirname, 'src/index.ts'),
        renderer: resolve(__dirname, 'src/renderer/index.ts'),
        designer: resolve(__dirname, 'src/designer/index.ts'),
        style: resolve(__dirname, 'src/styles/style.ts'),
      },
      formats: ['es'],
      fileName: (_format, entryName) => `${entryName}.js`,
      cssFileName: 'style',
    },
    cssCodeSplit: false,
    rollupOptions: {
      external: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        '@daxiangme/form-core',
        '@dnd-kit/core',
        '@dnd-kit/sortable',
        '@dnd-kit/utilities',
        '@iconify/react',
        '@iconify/react/offline',
        '@tanstack/react-table',
        '@tanstack/react-virtual',
        'class-variance-authority',
        'clsx',
        'motion',
        'motion/react',
        'radix-ui',
        'react-day-picker',
        'tailwind-merge',
      ],
    },
    sourcemap: true,
    emptyOutDir: true,
  },
})
