import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Building2, Network, Plus } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import {
  createHospitalRoom,
  fetchHospitalDepartments,
  fetchHospitalFloors,
  fetchHospitalRooms,
  fetchNavigationNodes,
  updateHospitalRoom,
} from '@/services/hospitalService'
import type {
  HospitalDepartment,
  HospitalFloor,
  HospitalRoom3D,
  HospitalRoomType,
  NavigationNode,
} from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ErrorState, LoadingState, SuccessBanner } from '@/components/common/StateViews'
import { Hospital3DCanvas } from '@/components/hospital3d/Hospital3DCanvas'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Label } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export function AdminHospitalLayoutPage() {
  const { token } = useAuth()

  const [floors, setFloors] = useState<HospitalFloor[]>([])
  const [departments, setDepartments] = useState<HospitalDepartment[]>([])
  const [rooms, setRooms] = useState<HospitalRoom3D[]>([])
  const [nodes, setNodes] = useState<NavigationNode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [selectedFloorId, setSelectedFloorId] = useState('all')
  const [selectedRoom, setSelectedRoom] = useState<HospitalRoom3D | null>(null)
  const [roomModalOpen, setRoomModalOpen] = useState(false)
  const [roomForm, setRoomForm] = useState({
    mode: 'create' as 'create' | 'edit',
    roomId: '',
    roomNumber: '',
    roomName: '',
    floorId: 'floor-1',
    departmentId: 'dept-gen',
    roomType: 'consultation' as HospitalRoomType,
    availabilityStatus: 'available' as HospitalRoom3D['availabilityStatus'],
  })

  const loadLayout = useCallback(async () => {
    if (!token) return
    try {
      const [flRes, deptRes, rmRes, navRes] = await Promise.all([
        fetchHospitalFloors(token),
        fetchHospitalDepartments(token),
        fetchHospitalRooms(token),
        fetchNavigationNodes(),
      ])
      setFloors(flRes.floors)
      setDepartments(deptRes.departments)
      setRooms(rmRes.rooms)
      setNodes(navRes.nodes)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load hospital layout.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadLayout()
  }, [loadLayout])

  async function handleSaveRoom(e: FormEvent) {
    e.preventDefault()
    if (!token) return
    const dept = departments.find((d) => d.departmentId === roomForm.departmentId)
    if (roomForm.mode === 'create') {
      await createHospitalRoom(token, {
        roomId: roomForm.roomId.trim(),
        roomNumber: roomForm.roomNumber.trim(),
        roomName: roomForm.roomName.trim(),
        floorId: roomForm.floorId,
        departmentId: roomForm.departmentId,
        departmentName: dept?.departmentName || 'General Medicine',
        roomType: roomForm.roomType,
        availabilityStatus: roomForm.availabilityStatus,
      })
      setFeedback(`Added room ${roomForm.roomNumber} to 3D hospital layout.`)
    } else {
      await updateHospitalRoom(token, roomForm.roomId, {
        roomNumber: roomForm.roomNumber.trim(),
        roomName: roomForm.roomName.trim(),
        floorId: roomForm.floorId,
        departmentId: roomForm.departmentId,
        departmentName: dept?.departmentName || 'General Medicine',
        roomType: roomForm.roomType,
        availabilityStatus: roomForm.availabilityStatus,
      })
      setFeedback(`Updated room ${roomForm.roomNumber} configuration.`)
    }
    setRoomModalOpen(false)
    await loadLayout()
  }

  if (loading) return <LoadingState message="Loading hospital spatial configuration..." />
  if (error) return <ErrorState message={error} onRetry={() => void loadLayout()} />

  const visibleRooms =
    selectedFloorId === 'all' ? rooms : rooms.filter((r) => r.floorId === selectedFloorId)

  return (
    <div className="space-y-6">
      <DemoBanner note="Structured 4-floor spatial configuration & navigation graph stored in MongoDB (reusable by Part 5 evacuation simulator)." />

      {feedback && <SuccessBanner message={feedback} />}

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Hospital Administration · 3D Spatial Layout
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Hospital Floors, Rooms &amp; Navigation Graph
          </h1>
          <p className="text-sm text-slate-600">
            Inspect the 3D hospital layout, update room availability, and review spatial graph nodes.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setRoomForm({
              mode: 'create',
              roomId: `rm-${Date.now().toString().slice(-4)}`,
              roomNumber: '',
              roomName: '',
              floorId: selectedFloorId === 'all' ? 'floor-1' : selectedFloorId,
              departmentId: 'dept-gen',
              roomType: 'consultation',
              availabilityStatus: 'available',
            })
            setRoomModalOpen(true)
          }}
        >
          <Plus className="h-4 w-4" />
          Add Room
        </Button>
      </div>

      {/* 3D Preview + Floor Filter */}
      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4.5 w-4.5 text-teal-700" />
              3D Spatial Configuration Preview
            </CardTitle>
            <CardDescription>Click any room in 3D or the table below to inspect or edit</CardDescription>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={selectedFloorId === 'all' ? 'default' : 'outline'}
              onClick={() => setSelectedFloorId('all')}
            >
              All Floors
            </Button>
            {floors.map((f) => (
              <Button
                key={f.floorId}
                type="button"
                size="sm"
                variant={selectedFloorId === f.floorId ? 'default' : 'outline'}
                onClick={() => setSelectedFloorId(f.floorId)}
              >
                {f.floorName}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[380px]">
            <Hospital3DCanvas
              floors={floors}
              rooms={rooms}
              selectedFloorId={selectedFloorId}
              isolateFloor={false}
              selectedRoomId={selectedRoom?.roomId || null}
              highlightedRoomId={selectedRoom?.roomId || null}
              selectedDepartmentId={null}
              normalRoute={null}
              alternativeRoute={null}
              showAlternativeRoute={false}
              cameraResetTick={0}
              zoomDeltaTick={{ tick: 0, dir: 'in' }}
              onSelectFloor={setSelectedFloorId}
              onSelectRoom={(r) => setSelectedRoom(r)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Rooms Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configured Rooms ({visibleRooms.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Room</TableHead>
                <TableHead>Floor</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Availability</TableHead>
                <TableHead className="text-right">Edit</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleRooms.map((r) => (
                <TableRow key={r.roomId}>
                  <TableCell>
                    <p className="font-semibold text-slate-900">
                      {r.roomNumber} · {r.roomName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      3D ({r.coordinates3D.x}, {r.coordinates3D.y}, {r.coordinates3D.z}) · Node {r.navNodeId}
                    </p>
                  </TableCell>
                  <TableCell>{floors.find((f) => f.floorId === r.floorId)?.floorName}</TableCell>
                  <TableCell>{r.departmentName}</TableCell>
                  <TableCell className="capitalize text-xs">{r.roomType.replace('_', ' ')}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.availabilityStatus} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRoomForm({
                          mode: 'edit',
                          roomId: r.roomId,
                          roomNumber: r.roomNumber,
                          roomName: r.roomName,
                          floorId: r.floorId,
                          departmentId: r.departmentId,
                          roomType: r.roomType,
                          availabilityStatus: r.availabilityStatus,
                        })
                        setRoomModalOpen(true)
                      }}
                    >
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Navigation Graph Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Network className="h-4.5 w-4.5 text-teal-700" />
            Indoor Navigation Nodes &amp; Connections ({nodes.length} nodes)
          </CardTitle>
          <CardDescription>
            Walkable corridor, door, elevator, and stair connectivity graph (reusable in Part 5)
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {nodes.slice(0, 15).map((n) => (
            <div key={n.nodeId} className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{n.label}</span>
                <Badge variant="secondary" className="text-[10px]">
                  {n.connections.length} links
                </Badge>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {n.nodeId} · ({n.coordinates.x}, {n.coordinates.y}, {n.coordinates.z})
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={roomModalOpen} onOpenChange={setRoomModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{roomForm.mode === 'create' ? 'Add Hospital Room' : 'Edit Hospital Room'}</DialogTitle>
            <DialogDescription>Configure room metadata and availability status.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveRoom(e)} className="mt-3 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Room ID</Label>
                <Input
                  value={roomForm.roomId}
                  disabled={roomForm.mode === 'edit'}
                  onChange={(e) => setRoomForm({ ...roomForm, roomId: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Room Number</Label>
                <Input
                  value={roomForm.roomNumber}
                  onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Room Name</Label>
                <Input
                  value={roomForm.roomName}
                  onChange={(e) => setRoomForm({ ...roomForm, roomName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Floor</Label>
                <select
                  value={roomForm.floorId}
                  onChange={(e) => setRoomForm({ ...roomForm, floorId: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {floors.map((f) => (
                    <option key={f.floorId} value={f.floorId}>
                      {f.floorName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Availability</Label>
                <select
                  value={roomForm.availabilityStatus}
                  onChange={(e) =>
                    setRoomForm({
                      ...roomForm,
                      availabilityStatus: e.target.value as HospitalRoom3D['availabilityStatus'],
                    })
                  }
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="available">Available</option>
                  <option value="occupied">Occupied</option>
                  <option value="reserved">Reserved</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setRoomModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Room</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
