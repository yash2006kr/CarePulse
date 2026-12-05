import type { CrowdSnapshot, CrowdZoneDetail } from '@/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface CrowdAnalysisChartsProps {
  zones: CrowdZoneDetail[]
  departmentBreakdown: { department: string; people: number; capacity: number; zones: number }[]
  statusDistribution: { low: number; medium: number; high: number }
  selectedZoneHistory?: { zoneName: string; snapshots: CrowdSnapshot[] } | null
}

export function CrowdAnalysisCharts({
  zones,
  departmentBreakdown,
  statusDistribution,
  selectedZoneHistory,
}: CrowdAnalysisChartsProps) {
  const totalZones = Math.max(1, statusDistribution.low + statusDistribution.medium + statusDistribution.high)

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Zone-wise occupancy */}
      <Card className="lg:col-span-5">
        <CardHeader>
          <CardTitle className="text-base">Zone-Wise Occupancy</CardTitle>
          <CardDescription>Current count relative to configured zone capacity</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {zones.map((z) => {
            const pct = Math.min(100, Math.round(z.occupancyRatio * 100))
            const barColor =
              z.crowdStatus === 'high'
                ? 'bg-rose-500'
                : z.crowdStatus === 'medium'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
            return (
              <div key={z.zoneId} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-medium text-slate-800">{z.zoneName}</span>
                  <span className="shrink-0 text-slate-500">
                    {z.currentOccupancy}/{z.capacity} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100">
                  <div className={`h-2 rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Department-wise people count + Status Distribution */}
      <Card className="lg:col-span-4">
        <CardHeader>
          <CardTitle className="text-base">Department Load &amp; Status Mix</CardTitle>
          <CardDescription>Aggregated headcount and zone density distribution</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2.5">
            {departmentBreakdown.map((d) => {
              const pct = Math.min(100, Math.round((d.people / Math.max(1, d.capacity)) * 100))
              return (
                <div key={d.department} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium text-slate-800">{d.department}</span>
                    <span className="text-slate-500">
                      {d.people} / {d.capacity}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-sky-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-2">
            <p className="text-xs font-semibold text-slate-700">Crowd-Status Distribution</p>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="bg-emerald-500"
                style={{ width: `${(statusDistribution.low / totalZones) * 100}%` }}
                title={`Low: ${statusDistribution.low}`}
              />
              <div
                className="bg-amber-500"
                style={{ width: `${(statusDistribution.medium / totalZones) * 100}%` }}
                title={`Medium: ${statusDistribution.medium}`}
              />
              <div
                className="bg-rose-500"
                style={{ width: `${(statusDistribution.high / totalZones) * 100}%` }}
                title={`High: ${statusDistribution.high}`}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-600">
              <span>Low: {statusDistribution.low}</span>
              <span>Medium: {statusDistribution.medium}</span>
              <span>High: {statusDistribution.high}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Historical Occupancy Sparkline */}
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle className="text-base">Historical Occupancy</CardTitle>
          <CardDescription>
            {selectedZoneHistory ? selectedZoneHistory.zoneName : 'Select a zone to inspect trend'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {selectedZoneHistory && selectedZoneHistory.snapshots.length > 0 ? (
            <HistorySvg snapshots={selectedZoneHistory.snapshots} />
          ) : (
            <p className="py-8 text-center text-xs text-slate-500">
              Click any zone in the 2D schematic or table to view snapshots.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function HistorySvg({ snapshots }: { snapshots: CrowdSnapshot[] }) {
  const width = 260
  const height = 120
  const pad = 12
  const maxCap = Math.max(10, ...snapshots.map((s) => Math.max(s.capacity, s.peopleCount)))

  const pts = snapshots.map((s, idx) => {
    const x =
      snapshots.length === 1 ? width / 2 : pad + (idx / (snapshots.length - 1)) * (width - pad * 2)
    const y = height - pad - (s.peopleCount / maxCap) * (height - pad * 2)
    return { x, y, s }
  })

  const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-32 w-full rounded-lg bg-slate-50">
        <polyline
          fill="none"
          stroke="#0d9488"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={poly}
        />
        {pts.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r="3" fill="#0d9488">
            <title>
              {p.s.peopleCount} people ({Math.round(p.s.occupancyRatio * 100)}%) at{' '}
              {new Date(p.s.recordedAt).toLocaleTimeString()}
            </title>
          </circle>
        ))}
      </svg>
      <div className="flex justify-between text-[11px] text-slate-500">
        <span>{snapshots.length} snapshots</span>
        <span>Latest: {snapshots[snapshots.length - 1].peopleCount} people</span>
      </div>
    </div>
  )
}
