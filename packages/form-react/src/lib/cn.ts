import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

const twMerge = extendTailwindMerge({
  prefix: 'dxf',
  extend: {
    classGroups: {
      rounded: [{ rounded: ['control', 'popover', 'card'] }],
      shadow: [{ shadow: ['raised', 'popover'] }],
      'font-size': [{ text: ['caption', 'body', 'title'] }],
    },
  },
})

/**
 * 合并 `@daxiangme/form-react` 内部带 `dxf:` 前缀的样式类。
 *
 * @param inputs 待合并的类名集合。
 * @returns 去重合并后的类名字符串。
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
