import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { CalendarCheck, CheckCircle2, Plus, Stethoscope, Users, XCircle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import {
  createDoctor,
  fetchAllAppointments,
  fetchDoctors,
  fetchHospitalDepartments,
  fetchHospitalRooms,
  updateAppointmentStatus,
  updateDoctor,
} from '@/services/hospitalService'
import type {
  DoctorProfile,
  HospitalAppointment,
  HospitalDepartment,
  HospitalRoom3D,
} from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews'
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

export function AdminAppointmentsPage() {
  const { token } = useAuth()

  const [appointments, setAppointments] = useState<HospitalAppointment[]>([])
  const [doctors, setDoctors] = useState<DoctorProfile[]>([])
  const [departments, setDepartments] = useState<HospitalDepartment[]>([])
  const [rooms, setRooms] = useState<HospitalRoom3D[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [filterDept, setFilterDept] = useState('')
  const [filterDoc, setFilterDoc] = useState('')
  const [filterDate, setFilterDate] = useState('')

  const [docModalOpen, setDocModalOpen] = useState(false)
  const [docForm, setDocForm] = useState({
    mode: 'create' as 'create' | 'edit',
    doctorId: '',
    name: '',
    specialisation: '',
    departmentId: 'dept-pulm',
    assignedRoomId: 'rm-202',
    experienceYears: '8',
    bio: '',
  })

  const loadAll = useCallback(async () => {
    if (!token) return
    try {
      const [apptsRes, docsRes, deptRes, rmRes] = await Promise.all([
        fetchAllAppointments(token, {
          ...(filterDept ? { departmentId: filterDept } : {}),
          ...(filterDoc ? { doctorId: filterDoc } : {}),
          ...(filterDate ? { date: filterDate } : {}),
        }),
        fetchDoctors(token),
        fetchHospitalDepartments(token),
        fetchHospitalRooms(token),
      ])
      setAppointments(apptsRes.appointments)
      setDoctors(docsRes.doctors)
      setDepartments(deptRes.departments)
      setRooms(rmRes.rooms.filter((r) => r.roomType === 'consultation' || r.roomType === 'opd'))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load appointment management.')
    } finally {
      setLoading(false)
    }
  }, [token, filterDept, filterDoc, filterDate])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const stats = useMemo(
    () => ({
      total: appointments.length,
      scheduled: appointments.filter((a) => a.status === 'scheduled' || a.status === 'checked_in').length,
      completed: appointments.filter((a) => a.status === 'completed').length,
      cancelled: appointments.filter((a) => a.status === 'cancelled').length,
    }),
    [appointments],
  )

  async function handleSaveDoctor(e: FormEvent) {
    e.preventDefault()
    if (!token) return
    const dept = departments.find((d) => d.departmentId === docForm.departmentId)
    if (docForm.mode === 'create') {
      await createDoctor(token, {
        doctorId: docForm.doctorId.trim(),
        name: docForm.name.trim(),
        specialisation: docForm.specialisation.trim(),
        departmentId: docForm.departmentId,
        departmentName: dept?.departmentName || 'General Medicine',
        assignedRoomId: docForm.assignedRoomId,
        experienceYears: Number(docForm.experienceYears) || 6,
        bio: docForm.bio.trim(),
      })
    } else {
      await updateDoctor(token, docForm.doctorId, {
        name: docForm.name.trim(),
        specialisation: docForm.specialisation.trim(),
        departmentId: docForm.departmentId,
        departmentName: dept?.departmentName || 'General Medicine',
        assignedRoomId: docForm.assignedRoomId,
        experienceYears: Number(docForm.experienceYears) || 6,
        bio: docForm.bio.trim(),
      })
    }
    setDocModalOpen(false)
    await loadAll()
  }

  if (loading) return <LoadingState message="Loading appointment administration..." />
  if (error) return <ErrorState message={error} onRetry={() => void loadAll()} />

  return (
    <div className="space-y-6">
      <DemoBanner note="Administrator appointment scheduling, doctor roster, and room assignments persist in MongoDB." />

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Hospital Administration · Appointments &amp; Doctors
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Doctor Roster &amp; Appointment Oversight
          </h1>
          <p className="text-sm text-slate-600">
            Assign doctors to consultation rooms, filter schedules, and monitor appointment completion.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setDocForm({
              mode: 'create',
              doctorId: `doc-${Date.now().toString().slice(-3)}`,
              name: '',
              specialisation: '',
              departmentId: 'dept-pulm',
              assignedRoomId: 'rm-202',
              experienceYears: '8',
              bio: '',
            })
            setDocModalOpen(true)
          }}
        >
          <Plus className="h-4 w-4" />
          Add Doctor
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Matching Appointments" value={stats.total} subtitle="Filtered schedule count" icon={CalendarCheck} tone="teal" />
        <StatCard title="Active / Scheduled" value={stats.scheduled} subtitle="Upcoming & checked in" icon={Users} tone="teal" />
        <StatCard title="Completed" value={stats.completed} subtitle="Consultations finished" icon={CheckCircle2} tone="success" />
        <StatCard title="Registered Doctors" value={doctors.length} subtitle="Assigned to rooms" icon={Stethoscope} tone="default" />
      </div>

      {/* Filter & Appointments Table */}
      <Card>
        <CardHeader className="space-y-3">
          <CardTitle className="text-base">All Hospital Appointments</CardTitle>
          <div className="grid gap-3 sm:grid-cols-4">
            <select
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.departmentId} value={d.departmentId}>
                  {d.departmentName}
                </option>
              ))}
            </select>
            <select
              value={filterDoc}
              onChange={(e) => setFilterDoc(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="">All Doctors</option>
              {doctors.map((d) => (
                <option key={d.doctorId} value={d.doctorId}>
                  {d.name}
                </option>
              ))}
            </select>
            <Input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="h-9 text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setFilterDept('')
                setFilterDoc('')
                setFilterDate('')
              }}
            >
              Clear Filters
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {appointments.length === 0 ? (
            <EmptyState title="No appointments match the selected filters" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Doctor &amp; Dept</TableHead>
                  <TableHead>Date &amp; Slot</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {appointments.map((apt) => (
                  <TableRow key={apt.appointmentId}>
                    <TableCell className="font-semibold text-slate-900">{apt.appointmentId}</TableCell>
                    <TableCell>{apt.patientName}</TableCell>
                    <TableCell>
                      <p className="font-medium text-slate-900">{apt.doctorName}</p>
                      <p className="text-xs text-slate-500">{apt.departmentName}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      {apt.appointmentDate} · {apt.startTime}
                    </TableCell>
                    <TableCell>Room {apt.roomNumber}</TableCell>
                    <TableCell>
                      <StatusBadge status={apt.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-rose-600"
                          onClick={() =>
                            void updateAppointmentStatus(token || '', apt.appointmentId, 'cancelled').then(
                              () => loadAll(),
                            )
                          }
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Doctor Profiles & Room Assignment */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Doctors &amp; Consultation Room Assignments</CardTitle>
          <CardDescription>Click Edit to reassign department, room, or availability</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Doctor</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Assigned Room</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Edit</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {doctors.map((doc) => (
                <TableRow key={doc.doctorId}>
                  <TableCell>
                    <p className="font-semibold text-slate-900">{doc.name}</p>
                    <p className="text-xs text-slate-500">{doc.specialisation}</p>
                  </TableCell>
                  <TableCell>{doc.departmentName}</TableCell>
                  <TableCell>Room {doc.assignedRoomNumber}</TableCell>
                  <TableCell>
                    <StatusBadge status={doc.isAvailable ? 'available' : 'cancelled'} label={doc.isAvailable ? 'Available' : 'Paused'} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setDocForm({
                          mode: 'edit',
                          doctorId: doc.doctorId,
                          name: doc.name,
                          specialisation: doc.specialisation,
                          departmentId: doc.departmentId,
                          assignedRoomId: doc.assignedRoomId,
                          experienceYears: String(doc.experienceYears),
                          bio: doc.bio,
                        })
                        setDocModalOpen(true)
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

      <Dialog open={docModalOpen} onOpenChange={setDocModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{docForm.mode === 'create' ? 'Add Doctor Profile' : 'Edit Doctor Profile'}</DialogTitle>
            <DialogDescription>Assign department and 3D consultation room.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveDoctor(e)} className="mt-3 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Doctor ID</Label>
                <Input
                  value={docForm.doctorId}
                  disabled={docForm.mode === 'edit'}
                  onChange={(e) => setDocForm({ ...docForm, doctorId: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Full Name</Label>
                <Input
                  value={docForm.name}
                  onChange={(e) => setDocForm({ ...docForm, name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Specialisation</Label>
                <Input
                  value={docForm.specialisation}
                  onChange={(e) => setDocForm({ ...docForm, specialisation: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Department</Label>
                <select
                  value={docForm.departmentId}
                  onChange={(e) => setDocForm({ ...docForm, departmentId: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {departments.map((d) => (
                    <option key={d.departmentId} value={d.departmentId}>
                      {d.departmentName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Consultation Room</Label>
                <select
                  value={docForm.assignedRoomId}
                  onChange={(e) => setDocForm({ ...docForm, assignedRoomId: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {rooms.map((r) => (
                    <option key={r.roomId} value={r.roomId}>
                      Room {r.roomNumber} — {r.roomName} (Floor {r.floorNumber})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDocModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Doctor</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
