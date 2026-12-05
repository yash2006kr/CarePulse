import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Accessibility,
  Building2,
  Compass,
  Layers,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import {
  fetchDoctors,
  fetchHospitalDepartments,
  fetchHospitalFloors,
  fetchHospitalRooms,
  fetchIndoorRoute,
} from '@/services/hospitalService'
import type {
  DoctorProfile,
  HospitalDepartment,
  HospitalFloor,
  HospitalRoom3D,
  IndoorRouteResponse,
} from '@/types'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ErrorState, LoadingState } from '@/components/common/StateViews'
import { Hospital3DCanvas } from '@/components/hospital3d/Hospital3DCanvas'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/utils/cn'

export function Hospital3DMapPage() {
  const { token } = useAuth()
  const [searchParams] = useSearchParams()

  const initialRoomParam = searchParams.get('room')
  const initialFromParam = searchParams.get('from') || 'node-entrance'

  const [floors, setFloors] = useState<HospitalFloor[]>([])
  const [departments, setDepartments] = useState<HospitalDepartment[]>([])
  const [rooms, setRooms] = useState<HospitalRoom3D[]>([])
  const [doctors, setDoctors] = useState<DoctorProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedFloorId, setSelectedFloorId] = useState<string>('all')
  const [isolateFloor, setIsolateFloor] = useState<boolean>(false)
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string | null>(null)
  const [selectedRoom, setSelectedRoom] = useState<HospitalRoom3D | null>(null)
  const [highlightedRoomId, setHighlightedRoomId] = useState<string | null>(initialRoomParam)

  const [searchQuery, setSearchQuery] = useState('')
  const [fromNodeId, setFromNodeId] = useState(initialFromParam)
  const [accessibleOnly, setAccessibleOnly] = useState(false)
  const [crowdAware, setCrowdAware] = useState(true)
  const [showAlternative, setShowAlternative] = useState(true)
  const [routeData, setRouteData] = useState<IndoorRouteResponse | null>(null)
  const [routeError, setRouteError] = useState<string | null>(null)

  const [cameraResetTick, setCameraResetTick] = useState(0)
  const [zoomDeltaTick, setZoomDeltaTick] = useState<{ tick: number; dir: 'in' | 'out' }>({
    tick: 0,
    dir: 'in',
  })

  const loadData = useCallback(async () => {
    try {
      const [flRes, deptRes, rmRes, docRes] = await Promise.all([
        fetchHospitalFloors(token),
        fetchHospitalDepartments(token),
        fetchHospitalRooms(token),
        fetchDoctors(token),
      ])
      setFloors(flRes.floors)
      setDepartments(deptRes.departments)
      setRooms(rmRes.rooms)
      setDoctors(docRes.doctors)

      if (initialRoomParam) {
        const match = rmRes.rooms.find(
          (r) => r.roomId === initialRoomParam || r.roomNumber === initialRoomParam,
        )
        if (match) {
          setSelectedRoom(match)
          setHighlightedRoomId(match.roomId)
          setSelectedFloorId(match.floorId)
          const rRes = await fetchIndoorRoute({
            from: initialFromParam,
            to: match.navNodeId,
            accessible: false,
            crowdAware: true,
          })
          setRouteData(rRes)
        }
      }
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load 3D hospital map.')
    } finally {
      setLoading(false)
    }
  }, [token, initialRoomParam, initialFromParam])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleNavigateToRoom = useCallback(
    async (room: HospitalRoom3D, acc = accessibleOnly, cw = crowdAware, from = fromNodeId) => {
      setRouteError(null)
      setSelectedRoom(room)
      setHighlightedRoomId(room.roomId)
      setSelectedFloorId(room.floorId)
      try {
        const res = await fetchIndoorRoute({
          from,
          to: room.navNodeId,
          accessible: acc,
          crowdAware: cw,
        })
        setRouteData(res)
      } catch (err) {
        setRouteError(err instanceof Error ? err.message : 'Unable to compute indoor route.')
      }
    },
    [accessibleOnly, crowdAware, fromNodeId],
  )

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return rooms
    const matchingDoctorRoomIds = new Set(
      doctors
        .filter(
          (d) =>
            d.name.toLowerCase().includes(q) || d.specialisation.toLowerCase().includes(q),
        )
        .map((d) => d.assignedRoomId),
    )
    return rooms.filter(
      (r) =>
        r.roomName.toLowerCase().includes(q) ||
        r.roomNumber.toLowerCase().includes(q) ||
        r.departmentName.toLowerCase().includes(q) ||
        matchingDoctorRoomIds.has(r.roomId),
    )
  }, [rooms, doctors, searchQuery])

  const selectedRoomDoctors = useMemo(
    () => (selectedRoom ? doctors.filter((d) => d.assignedRoomId === selectedRoom.roomId) : []),
    [doctors, selectedRoom],
  )

  if (loading) return <LoadingState message="Loading 3D Hospital Digital Twin..." />
  if (error) return <ErrorState message={error} onRetry={() => void loadData()} />

  const activeDisplayedRoute =
    showAlternative && routeData?.alternativeRoute
      ? routeData.alternativeRoute
      : routeData?.normalRoute || null

  return (
    <div className="min-w-0 w-full max-w-full space-y-4 overflow-x-hidden">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSelectedFloorId('all')
              setIsolateFloor(false)
            }}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer',
              selectedFloorId === 'all'
                ? 'border-teal-600 bg-teal-50 text-teal-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
            )}
          >
            View Entire Hospital
          </button>
          {floors.map((f) => (
            <button
              key={f.floorId}
              type="button"
              onClick={() => setSelectedFloorId(f.floorId)}
              className={cn(
                'rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer',
                selectedFloorId === f.floorId
                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              {f.floorName}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedFloorId !== 'all' && (
            <button
              type="button"
              onClick={() => setIsolateFloor((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer',
                isolateFloor
                  ? 'border-sky-600 bg-sky-50 text-sky-800'
                  : 'border-slate-200 bg-white text-slate-700',
              )}
            >
              <Layers className="h-3.5 w-3.5" />
              {isolateFloor ? 'Isolated' : 'Isolate Floor'}
            </button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label="Zoom in"
            onClick={() => setZoomDeltaTick((p) => ({ tick: p.tick + 1, dir: 'in' }))}
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label="Zoom out"
            onClick={() => setZoomDeltaTick((p) => ({ tick: p.tick + 1, dir: 'out' }))}
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setCameraResetTick((t) => t + 1)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Camera
          </Button>
        </div>
      </div>

      {/* Main Split: Large 3D Canvas + Compact Side Panel */}
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 3D Viewport */}
        <div className="h-[420px] min-w-0 w-full sm:h-[560px] lg:col-span-8 lg:h-[640px]">
          <Hospital3DCanvas
            floors={floors}
            rooms={rooms}
            selectedFloorId={selectedFloorId}
            isolateFloor={isolateFloor}
            selectedRoomId={selectedRoom?.roomId || null}
            highlightedRoomId={highlightedRoomId}
            selectedDepartmentId={selectedDepartmentId}
            normalRoute={routeData?.normalRoute || null}
            alternativeRoute={routeData?.alternativeRoute || null}
            showAlternativeRoute={showAlternative}
            cameraResetTick={cameraResetTick}
            zoomDeltaTick={zoomDeltaTick}
            onSelectFloor={setSelectedFloorId}
            onSelectRoom={(room) => {
              setSelectedRoom(room)
              setHighlightedRoomId(room.roomId)
              setSelectedFloorId(room.floorId)
            }}
          />
        </div>

        {/* Compact Side Panel */}
        <div className="min-w-0 w-full space-y-4 lg:col-span-4">
          {/* Search + Navigation Preferences */}
          <Card>
            <CardContent className="space-y-3 p-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search room, doctor, or department..."
                  className="pl-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    const next = !accessibleOnly
                    setAccessibleOnly(next)
                    if (selectedRoom && routeData) {
                      void handleNavigateToRoom(selectedRoom, next, crowdAware, fromNodeId)
                    }
                  }}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 font-medium cursor-pointer',
                    accessibleOnly
                      ? 'border-teal-600 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-white text-slate-600',
                  )}
                >
                  <Accessibility className="h-3.5 w-3.5" />
                  Wheelchair Route
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !crowdAware
                    setCrowdAware(next)
                    if (selectedRoom && routeData) {
                      void handleNavigateToRoom(selectedRoom, accessibleOnly, next, fromNodeId)
                    }
                  }}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 font-medium cursor-pointer',
                    crowdAware
                      ? 'border-sky-600 bg-sky-50 text-sky-800'
                      : 'border-slate-200 bg-white text-slate-600',
                  )}
                >
                  <Users className="h-3.5 w-3.5" />
                  Crowd-Aware
                </button>
              </div>

              <div className="space-y-1 text-xs">
                <label htmlFor="nav-start-select" className="font-medium text-slate-600">
                  Starting Point
                </label>
                <select
                  id="nav-start-select"
                  value={fromNodeId}
                  onChange={(e) => {
                    setFromNodeId(e.target.value)
                    if (selectedRoom && routeData) {
                      void handleNavigateToRoom(selectedRoom, accessibleOnly, crowdAware, e.target.value)
                    }
                  }}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                >
                  <option value="node-entrance">Main Entrance (Ground Floor)</option>
                  <option value="node-g01">Reception &amp; Registration (G01)</option>
                  <option value="node-g02">Emergency Department (G02)</option>
                  <option value="node-101">OPD Waiting Area (101)</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {/* Selected Room Info + Navigate CTA */}
          {selectedRoom && (
            <Card className="border-teal-200/90">
              <CardContent className="space-y-3 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-teal-700">
                      Room {selectedRoom.roomNumber} ·{' '}
                      {floors.find((f) => f.floorId === selectedRoom.floorId)?.floorName}
                    </p>
                    <h3 className="text-sm font-bold text-slate-900">{selectedRoom.roomName}</h3>
                    <p className="text-slate-600">
                      {selectedRoom.departmentName} · <span className="capitalize">{selectedRoom.roomType.replace('_', ' ')}</span>
                    </p>
                  </div>
                  <StatusBadge status={selectedRoom.availabilityStatus} />
                </div>

                {selectedRoomDoctors.length > 0 && (
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5 space-y-1">
                    <p className="font-semibold text-slate-700">Assigned Doctor(s)</p>
                    {selectedRoomDoctors.map((doc) => (
                      <p key={doc.doctorId} className="text-slate-800">
                        {doc.name} — {doc.specialisation}
                      </p>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="flex-1"
                    onClick={() => void handleNavigateToRoom(selectedRoom)}
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Navigate to This Room
                  </Button>
                  {routeData && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRouteData(null)
                        setHighlightedRoomId(null)
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                      Clear
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Route Instructions */}
          {routeError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {routeError}
            </p>
          )}

          {routeData && activeDisplayedRoute && (
            <Card>
              <CardContent className="space-y-3 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <Compass className="h-4 w-4 text-teal-700" />
                    {activeDisplayedRoute.label}
                  </span>
                  <Badge variant="info">{activeDisplayedRoute.distanceMeters} m</Badge>
                </div>

                {routeData.alternativeRoute && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
                    <span className="text-[11px] text-amber-900">
                      Congestion detected along standard path.
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAlternative((v) => !v)}
                      className="shrink-0 font-semibold text-teal-800 underline cursor-pointer"
                    >
                      {showAlternative ? 'Use Normal Route' : 'Use Less-Crowded'}
                    </button>
                  </div>
                )}

                <ol className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {activeDisplayedRoute.directions.map((step) => (
                    <li
                      key={step.stepNumber}
                      className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-2.5 py-1.5"
                    >
                      <span>
                        <strong className="text-teal-700">{step.stepNumber}.</strong> {step.instruction}
                      </span>
                      {step.distanceMeters > 0 && (
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {step.distanceMeters}m
                        </span>
                      )}
                    </li>
                  ))}
                </ol>

                <p className="text-[10px] leading-relaxed text-slate-400">
                  {routeData.crowdNote} Indoor graph routing only (ordinary GPS is not used indoors).
                </p>
              </CardContent>
            </Card>
          )}

          {/* Department & Destination Quick Directory */}
          <Card>
            <CardContent className="space-y-3 p-4 text-xs">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <Building2 className="h-4 w-4 text-teal-700" />
                  Departments &amp; Rooms ({filteredRooms.length})
                </p>
                {selectedDepartmentId && (
                  <button
                    type="button"
                    onClick={() => setSelectedDepartmentId(null)}
                    className="text-[11px] text-teal-700 hover:underline cursor-pointer"
                  >
                    Clear Dept
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1">
                {departments.slice(0, 8).map((d) => (
                  <button
                    key={d.departmentId}
                    type="button"
                    onClick={() => {
                      setSelectedDepartmentId((cur) =>
                        cur === d.departmentId ? null : d.departmentId,
                      )
                      setSelectedFloorId(d.floorId)
                    }}
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-[10px] font-medium cursor-pointer',
                      selectedDepartmentId === d.departmentId
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                    )}
                  >
                    {d.departmentName}
                  </button>
                ))}
              </div>

              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {filteredRooms.map((r) => (
                  <button
                    key={r.roomId}
                    type="button"
                    onClick={() => void handleNavigateToRoom(r)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer',
                      selectedRoom?.roomId === r.roomId
                        ? 'border-teal-600 bg-teal-50/70'
                        : 'border-slate-200/80 bg-white hover:bg-slate-50',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {r.roomNumber} · {r.roomName}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {r.departmentName} · Floor {r.floorNumber === 0 ? 'G' : r.floorNumber}
                      </p>
                    </div>
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
