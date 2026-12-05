import { useMemo, useState } from 'react'
import { Camera, Layers, Users } from 'lucide-react'
import type { CrowdZoneDetail } from '@/types'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/utils/cn'

interface FloorSchematic2DProps {
  zones: CrowdZoneDetail[]
  onSelectZone: (zone: CrowdZoneDetail) => void
  selectedZoneId?: string | null
}

const STATUS_STYLE = {
  low: {
    box: 'border-emerald-300 bg-emerald-50/80 hover:bg-emerald-100/70',
    dot: 'bg-emerald-500',
    text: 'text-emerald-800',
    label: 'Low',
  },
  medium: {
    box: 'border-amber-300 bg-amber-50/80 hover:bg-amber-100/70',
    dot: 'bg-amber-500',
    text: 'text-amber-900',
    label: 'Medium',
  },
  high: {
    box: 'border-rose-300 bg-rose-50/85 hover:bg-rose-100/80',
    dot: 'bg-rose-600',
    text: 'text-rose-900',
    label: 'High',
  },
}

export function FloorSchematic2D({ zones, onSelectZone, selectedZoneId }: FloorSchematic2DProps) {
  const floors = useMemo(() => Array.from(new Set(zones.map((z) => z.floor))), [zones])
  const departments = useMemo(() => ['All Departments', ...Array.from(new Set(zones.map((z) => z.department)))], [zones])

  const [activeFloor, setActiveFloor] = useState<string>(floors[0] || 'Ground Floor')
  const [activeDept, setActiveDept] = useState<string>('All Departments')

  const visibleZones = useMemo(
    () =>
      zones.filter(
        (z) =>
          z.floor === activeFloor &&
          (activeDept === 'All Departments' || z.department === activeDept),
      ),
    [zones, activeFloor, activeDept],
  )

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4.5 w-4.5 text-teal-700" />
              2D Hospital Floor Schematic &amp; Density Map
            </CardTitle>
            <CardDescription>
              Initial 2D floor schematic (interactive 3D hospital heatmap planned for Part 4). Click any
              zone to inspect camera feed &amp; occupancy history.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Low
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Medium
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> High
            </span>
          </div>
        </div>

        {/* Floor & Department filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap gap-1.5">
            {floors.map((floor) => (
              <button
                key={floor}
                type="button"
                onClick={() => setActiveFloor(floor)}
                className={cn(
                  'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  activeFloor === floor
                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                )}
              >
                {floor}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter schematic by department"
            value={activeDept}
            onChange={(e) => setActiveDept(e.target.value)}
            className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800"
          >
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </CardHeader>

      <CardContent>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="mb-3 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-500">
            <span>{activeFloor} — Architectural Zone Grid</span>
            <span>Main Corridor Axis</span>
          </div>

          {visibleZones.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No monitoring zones match the selected floor and department filter.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {visibleZones.map((zone) => {
                const st = STATUS_STYLE[zone.crowdStatus] || STATUS_STYLE.low
                const pct = Math.round(zone.occupancyRatio * 100)
                const isSelected = selectedZoneId === zone.zoneId

                return (
                  <button
                    key={zone.zoneId}
                    type="button"
                    onClick={() => onSelectZone(zone)}
                    className={cn(
                      'flex flex-col justify-between rounded-xl border-2 p-4 text-left transition-all cursor-pointer',
                      st.box,
                      isSelected && 'ring-2 ring-teal-700 ring-offset-1',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{zone.zoneName}</p>
                        <p className="text-[11px] text-slate-600">{zone.department}</p>
                      </div>
                      <Badge variant="secondary" className="bg-white/90 text-[10px]">
                        <span className={cn('h-2 w-2 rounded-full', st.dot)} />
                        {st.label} ({pct}%)
                      </Badge>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/10 pt-2.5 text-xs">
                      <span className={cn('inline-flex items-center gap-1.5 font-semibold', st.text)}>
                        <Users className="h-3.5 w-3.5" />
                        {zone.currentOccupancy} / {zone.capacity} people
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                        <Camera className="h-3 w-3" />
                        {zone.cameraId || 'Unassigned'}
                        {zone.isSimulated ? ' · SIM' : ' · CV'}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
