import type { RespiratoryReading } from '@/types'
import { Badge } from '@/components/ui/badge'

interface TrendChartProps {
  title: string
  unit: string
  readings: RespiratoryReading[]
  minDomain: number
  maxDomain: number
  thresholdValue?: number | null
  thresholdLabel?: string
  accentColor?: string
  emptyMessage?: string
}

export function TrendChart({
  title,
  unit,
  readings,
  minDomain,
  maxDomain,
  thresholdValue,
  thresholdLabel,
  accentColor = '#0d9488',
  emptyMessage = 'No readings recorded for this parameter yet.',
}: TrendChartProps) {
  const latest = readings.length ? readings[readings.length - 1] : null

  if (!readings.length) {
    return (
      <div className="rounded-xl border border-slate-200/80 bg-white p-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
          <Badge variant="secondary">No Data</Badge>
        </div>
        <p className="mt-6 pb-4 text-center text-xs text-slate-500">{emptyMessage}</p>
      </div>
    )
  }

  const width = 340
  const height = 118
  const padX = 12
  const padY = 14
  const spanY = Math.max(1, maxDomain - minDomain)

  const coords = readings.map((r, idx) => {
    const x =
      readings.length === 1
        ? width / 2
        : padX + (idx / (readings.length - 1)) * (width - padX * 2)
    const clamped = Math.max(minDomain, Math.min(maxDomain, r.value))
    const y = height - padY - ((clamped - minDomain) / spanY) * (height - padY * 2)
    return { x, y, r }
  })

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')
  const thresholdY =
    thresholdValue !== undefined && thresholdValue !== null
      ? height -
        padY -
        ((Math.max(minDomain, Math.min(maxDomain, thresholdValue)) - minDomain) / spanY) *
          (height - padY * 2)
      : null

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
          {latest && (
            <p className="text-[11px] text-slate-500">
              {latest.source} · {new Date(latest.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-slate-900">
            {latest?.value} <span className="text-xs font-medium text-slate-500">{unit}</span>
          </p>
          {latest?.simulated && (
            <Badge variant="info" className="px-1.5 py-0 text-[10px]">
              SIMULATED
            </Badge>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-28 w-full overflow-visible rounded-lg bg-slate-50/70"
        role="img"
        aria-label={`${title} trend chart`}
      >
        {/* Subtle horizontal reference grid */}
        <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="#e2e8f0" strokeDasharray="3 3" />
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#e2e8f0"
          strokeDasharray="3 3"
        />

        {/* Configured limit reference line */}
        {thresholdY !== null && (
          <g>
            <line
              x1={padX}
              y1={thresholdY}
              x2={width - padX}
              y2={thresholdY}
              stroke="#d97706"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
            {thresholdLabel && (
              <text x={width - padX} y={Math.max(10, thresholdY - 4)} textAnchor="end" fontSize="9" fill="#b45309">
                {thresholdLabel}
              </text>
            )}
          </g>
        )}

        <polyline
          fill="none"
          stroke={accentColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />

        {coords.map((c, idx) => (
          <circle
            key={c.r.id || idx}
            cx={c.x}
            cy={c.y}
            r={idx === coords.length - 1 ? 4 : 2.6}
            fill={idx === coords.length - 1 ? accentColor : '#ffffff'}
            stroke={accentColor}
            strokeWidth="1.8"
          >
            <title>
              {c.r.value} {unit} at {new Date(c.r.recordedAt).toLocaleTimeString()}
            </title>
          </circle>
        ))}
      </svg>

      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>{new Date(readings[0].recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        <span>{readings.length} readings</span>
        <span>
          {new Date(readings[readings.length - 1].recordedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      </div>
    </div>
  )
}
