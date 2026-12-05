import { type MouseEvent } from 'react'
import { RotateCcw, Save } from 'lucide-react'
import type { RegionPoint } from '@/types'
import { Button } from '@/components/ui/button'

interface RoiEditorCanvasProps {
  points: RegionPoint[]
  onChange: (points: RegionPoint[]) => void
  onSave: () => void
  saving?: boolean
  streamUrl?: string | null
  previewImageSrc?: string | null
}

const DEFAULT_RECT: RegionPoint[] = [
  { x: 0.08, y: 0.12 },
  { x: 0.92, y: 0.12 },
  { x: 0.92, y: 0.92 },
  { x: 0.08, y: 0.92 },
]

export function RoiEditorCanvas({
  points,
  onChange,
  onSave,
  saving = false,
  streamUrl,
  previewImageSrc,
}: RoiEditorCanvasProps) {
  function handleSvgClick(e: MouseEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Number(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)).toFixed(3))
    const y = Number(Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)).toFixed(3))
    onChange([...points, { x, y }])
  }

  const activePoly = points.length >= 3 ? points : DEFAULT_RECT
  const polygonAttr = activePoly.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-slate-600">
          Click on the frame area to add polygon vertices ({points.length} pts). Only people inside
          the teal ROI polygon are counted.
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" size="sm" variant="outline" onClick={() => onChange([])}>
            Clear Points
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => onChange(DEFAULT_RECT)}>
            <RotateCcw className="h-3 w-3" />
            Default Box
          </Button>
          <Button type="button" size="sm" disabled={saving || activePoly.length < 3} onClick={onSave}>
            <Save className="h-3 w-3" />
            {saving ? 'Saving...' : 'Save ROI'}
          </Button>
        </div>
      </div>

      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
        {previewImageSrc ? (
          <img
            src={previewImageSrc}
            alt="Webcam detection preview"
            className="h-full w-full object-contain"
          />
        ) : streamUrl ? (
          <img
            src={streamUrl}
            alt="Live OpenCV detection overlay"
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-slate-800/95 px-4 text-center text-slate-300">
            <p className="text-sm font-medium">ROI Configuration Canvas (Normalized 0–100% Frame)</p>
            <p className="mt-1 text-xs text-slate-400">
              Start a recorded video or webcam feed to view live bounding boxes, or click here to draw
              the counting polygon.
            </p>
          </div>
        )}

        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          onClick={handleSvgClick}
          className="absolute inset-0 h-full w-full cursor-crosshair"
          aria-label="Region of interest polygon editor"
        >
          <polygon
            points={polygonAttr}
            fill="rgba(13, 148, 136, 0.14)"
            stroke="#14b8a6"
            strokeWidth="0.7"
            strokeDasharray="2 1"
          />
          {points.map((p, idx) => (
            <circle
              key={idx}
              cx={p.x * 100}
              cy={p.y * 100}
              r="1.3"
              fill="#0d9488"
              stroke="#ffffff"
              strokeWidth="0.4"
            />
          ))}
        </svg>
      </div>
    </div>
  )
}
