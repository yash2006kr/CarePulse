import { Compass, MapPin } from 'lucide-react'
import type { CalculatedPath, HospitalFloor, HospitalRoom3D } from '@/types'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/utils/cn'

interface Hospital2DFallbackProps {
  floors: HospitalFloor[]
  rooms: HospitalRoom3D[]
  selectedFloorId: string
  selectedRoomId: string | null
  highlightedRoomId: string | null
  route: CalculatedPath | null
  onSelectFloor: (floorId: string) => void
  onSelectRoom: (room: HospitalRoom3D) => void
}

const TYPE_COLOR: Record<string, string> = {
  consultation: 'border-teal-300 bg-teal-50/80 text-teal-900',
  ward: 'border-sky-300 bg-sky-50/80 text-sky-900',
  icu: 'border-indigo-300 bg-indigo-50/80 text-indigo-900',
  operation_theatre: 'border-indigo-300 bg-indigo-50/80 text-indigo-900',
  emergency: 'border-rose-300 bg-rose-50/85 text-rose-900',
  pharmacy: 'border-emerald-300 bg-emerald-50/80 text-emerald-900',
  laboratory: 'border-emerald-300 bg-emerald-50/80 text-emerald-900',
  radiology: 'border-amber-300 bg-amber-50/80 text-amber-900',
  entrance: 'border-sky-400 bg-sky-100/80 text-sky-950',
  reception: 'border-sky-300 bg-sky-50/80 text-sky-900',
}

export function Hospital2DFallback({
  floors,
  rooms,
  selectedFloorId,
  selectedRoomId,
  highlightedRoomId,
  route,
  onSelectFloor,
  onSelectRoom,
}: Hospital2DFallbackProps) {
  const activeFloor =
    floors.find((f) => f.floorId === selectedFloorId) || floors[0]
  const floorRooms = rooms.filter((r) => r.floorId === activeFloor?.floorId)
  const routeNodeIds = new Set((route?.nodes || []).map((n) => n.nodeId))

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-teal-700" />
          <span className="text-sm font-semibold text-slate-900">
            2D Architectural Floor Map — {activeFloor?.floorName}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {floors.map((f) => (
            <button
              key={f.floorId}
              type="button"
              onClick={() => onSelectFloor(f.floorId)}
              className={cn(
                'rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer',
                activeFloor?.floorId === f.floorId
                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              {f.floorName}
            </button>
          ))}
        </div>
      </div>

      {/* Scaled 2D Floor Plan Canvas */}
      <div className="relative min-h-[200px] flex-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        {/* Main horizontal corridor strip (Z=0 mapped to 50%) */}
        <div className="absolute left-[6%] right-[6%] top-[44%] h-[12%] rounded bg-slate-200/80 border border-slate-300/60 flex items-center justify-center text-[10px] font-medium uppercase tracking-widest text-slate-500">
          Central Corridor
        </div>

        {floorRooms.map((room) => {
          const { x, z, w, d } = room.coordinates3D
          // Map X [-28..28] -> [4%..96%], Z [-16..16] -> [6%..94%]
          const leftPct = ((x - w / 2 + 28) / 56) * 92 + 4
          const topPct = ((z - d / 2 + 16) / 32) * 88 + 6
          const widthPct = (w / 56) * 92
          const heightPct = (d / 32) * 88
          const isTarget = highlightedRoomId === room.roomId || selectedRoomId === room.roomId
          const onRoute = routeNodeIds.has(room.navNodeId)

          return (
            <button
              key={room.roomId}
              type="button"
              onClick={() => onSelectRoom(room)}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
              }}
              className={cn(
                'absolute flex flex-col items-center justify-center rounded-lg border p-1 text-center transition-all cursor-pointer overflow-hidden',
                TYPE_COLOR[room.roomType] || 'border-slate-300 bg-white text-slate-800',
                onRoute && 'ring-2 ring-sky-500',
                isTarget && 'ring-2 ring-teal-700 shadow-md z-10',
              )}
              title={`${room.roomName} (${room.roomNumber})`}
            >
              <span className="truncate w-full text-[10px] font-bold leading-tight">
                {room.roomNumber}
              </span>
              <span className="hidden sm:block truncate w-full text-[9px] leading-tight opacity-85">
                {room.roomName}
              </span>
              {isTarget && <MapPin className="mt-0.5 h-3 w-3 text-teal-700" />}
            </button>
          )
        })}
      </div>

      {route && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Active Route: <strong>{route.label}</strong> ({route.distanceMeters} m)
          </span>
          <Badge variant="info">
            {route.usesElevator ? 'Elevator Route' : route.usesStairs ? 'Stair Route' : 'Same Floor'}
          </Badge>
        </div>
      )}
    </div>
  )
}
