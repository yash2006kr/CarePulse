import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/utils/cn'

const alertVariants = cva('relative w-full rounded-xl border px-4 py-3 text-sm flex items-start gap-3', {
  variants: {
    variant: {
      default: 'border-slate-200 bg-white text-slate-800',
      info: 'border-sky-200 bg-sky-50/70 text-sky-900',
      success: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
      warning: 'border-amber-200 bg-amber-50/70 text-amber-900',
      destructive: 'border-rose-200 bg-rose-50/80 text-rose-900',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export function Alert({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>) {
  return <div role="alert" className={cn(alertVariants({ variant }), className)} {...props} />
}
