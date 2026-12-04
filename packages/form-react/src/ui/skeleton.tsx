import type { ComponentProps } from 'react'
import { cn } from '../lib/cn'

/** 内部骨架占位块，用于延迟 200ms 后的加载反馈。 */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      className={cn('dxf:animate-pulse dxf:rounded-control dxf:bg-inset', className)}
      {...props}
    />
  )
}
