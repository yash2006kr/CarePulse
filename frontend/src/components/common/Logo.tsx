import { Activity } from 'lucide-react'
import { cn } from '@/utils/cn'

interface LogoProps {
  subtitle?: string
  compact?: boolean
  className?: string
}

export function Logo({ subtitle = 'Smart Hospital Ecosystem', compact = false, className }: LogoProps) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-sky-700 text-white shadow-xs">
        <Activity className="h-5 w-5" strokeWidth={2.2} />
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className="block text-base font-bold tracking-tight text-slate-900">CarePulse</span>
          <span className="block text-[11px] font-medium text-slate-500">{subtitle}</span>
        </div>
      )}
    </div>
  )
}
