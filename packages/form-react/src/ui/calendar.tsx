import type { ComponentProps } from 'react'
import { DayPicker } from 'react-day-picker'
import { zhCN } from 'react-day-picker/locale'
import { FormIcon } from '../components/FormIcon'
import { cn } from '../lib/cn'

/** 内部 shadcn radix-nova 日历组件（默认简体中文、周一开始）。 */
export function Calendar({
  className,
  showOutsideDays = true,
  ...props
}: ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={zhCN}
      weekStartsOn={1}
      showOutsideDays={showOutsideDays}
      className={cn('dxf:relative dxf:w-[252px] dxf:select-none', className)}
      classNames={{
        months: 'dxf:flex dxf:flex-col dxf:gap-3',
        month: 'dxf:flex dxf:flex-col dxf:gap-2.5',
        month_caption: 'dxf:flex dxf:h-8 dxf:items-center dxf:justify-center dxf:px-8',
        caption_label: 'dxf:text-body dxf:font-medium dxf:text-foreground',
        nav: 'dxf:pointer-events-none dxf:absolute dxf:inset-x-0 dxf:top-0 dxf:z-[1] dxf:flex dxf:h-8 dxf:items-center dxf:justify-between',
        button_previous:
          'dxf:pointer-events-auto dxf:inline-flex dxf:size-7 dxf:items-center dxf:justify-center dxf:rounded-[8px] dxf:border dxf:border-border dxf:bg-background dxf:text-foreground dxf:transition-colors dxf:hover:bg-hover dxf:focus-visible:ring-2 dxf:focus-visible:ring-ring/40',
        button_next:
          'dxf:pointer-events-auto dxf:inline-flex dxf:size-7 dxf:items-center dxf:justify-center dxf:rounded-[8px] dxf:border dxf:border-border dxf:bg-background dxf:text-foreground dxf:transition-colors dxf:hover:bg-hover dxf:focus-visible:ring-2 dxf:focus-visible:ring-ring/40',
        month_grid: 'dxf:w-full dxf:border-collapse',
        weekdays: 'dxf:grid dxf:grid-cols-7 dxf:mb-1',
        weekday:
          'dxf:flex dxf:h-7 dxf:items-center dxf:justify-center dxf:text-caption dxf:font-normal dxf:text-muted-foreground',
        week: 'dxf:grid dxf:grid-cols-7 dxf:mt-0.5',
        day: 'dxf:flex dxf:items-center dxf:justify-center dxf:p-0 dxf:text-center',
        day_button:
          'dxf:inline-flex dxf:size-8 dxf:items-center dxf:justify-center dxf:rounded-[8px] dxf:text-[13px] dxf:font-normal dxf:text-foreground dxf:transition-colors dxf:hover:bg-hover dxf:focus-visible:ring-2 dxf:focus-visible:ring-ring/40',
        selected:
          'dxf:[&>button]:bg-primary dxf:[&>button]:font-medium dxf:[&>button]:text-primary-foreground dxf:[&>button]:hover:bg-primary/90',
        today: 'dxf:[&>button]:bg-inset dxf:[&>button]:font-semibold',
        outside: 'dxf:[&>button]:text-muted-foreground dxf:[&>button]:opacity-45',
        disabled: 'dxf:[&>button]:text-disabled-foreground dxf:[&>button]:opacity-35',
        range_middle:
          'dxf:[&>button]:rounded-none dxf:[&>button]:bg-selected dxf:[&>button]:text-primary',
        range_start: 'dxf:[&>button]:rounded-l-[8px]',
        range_end: 'dxf:[&>button]:rounded-r-[8px]',
      }}
      components={{
        Chevron: ({ orientation }) => (
          <FormIcon
            icon={orientation === 'left' ? 'ri:arrow-left-s-line' : 'ri:arrow-right-s-line'}
          />
        ),
      }}
      {...props}
    />
  )
}
