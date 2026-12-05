import { Info } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export function DemoBanner({ note }: { note?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-sky-50/60 px-4 py-2.5 text-xs text-slate-700">
      <div className="flex items-center gap-2">
        <Info className="h-4 w-4 shrink-0 text-sky-700" />
        <span>
          <strong className="font-semibold text-slate-900">Demo Environment (Part 1):</strong>{' '}
          {note ||
            'Sample operational records are displayed for foundation preview. Live hardware sensors, OpenCV feeds, and 3D modules connect in Parts 2–5.'}
        </span>
      </div>
      <Badge variant="info">Demo Data</Badge>
    </div>
  )
}
