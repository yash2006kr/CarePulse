import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, CheckCircle2, Compass, ToggleLeft, ToggleRight, XCircle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import {
  fetchAllAppointments,
  fetchDoctors,
  updateAppointmentStatus,
  updateDoctor,
} from '@/services/hospitalService'
import type { DoctorProfile, HospitalAppointment } from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export function StaffAppointmentsPage() {
  const { token } = useAuth()
  const [appointments, setAppointments] = useState<HospitalAppointment[]>([])
  const [doctor, setDoctor] = useState<DoctorProfile | null>(null)
  const [showAllDoctors, setShowAllDoctors] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!token) return
    try {
      const [apptsRes, docsRes] = await Promise.all([
        fetchAllAppointments(token, showAllDoctors ? {} : { doctorId: 'doc-1' }),
        fetchDoctors(token),
      ])
      setAppointments(apptsRes.appointments)
      setDoctor(docsRes.doctors.find((d) => d.doctorId === 'doc-1') || docsRes.doctors[0] || null)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load appointments.')
    } finally {
      setLoading(false)
    }
  }, [token, showAllDoctors])

  useEffect(() => {
    void loadData()
  }, [loadData])

  async function handleStatusChange(appointmentId: string, status: HospitalAppointment['status']) {
    if (!token) return
    await updateAppointmentStatus(token, appointmentId, status)
    await loadData()
  }

  async function handleToggleAvailability() {
    if (!token || !doctor) return
    await updateDoctor(token, doctor.doctorId, { isAvailable: !doctor.isAvailable })
    await loadData()
  }

  if (loading) return <LoadingState message="Loading doctor appointment schedule..." />
  if (error) return <ErrorState message={error} onRetry={() => void loadData()} />

  const todayStr = new Date().toISOString().slice(0, 10)
  const todayCount = appointments.filter((a) => a.appointmentDate === todayStr && a.status !== 'cancelled').length

  return (
    <div className="space-y-6">
      <DemoBanner note="Doctor appointment management persists schedule updates and status transitions directly in MongoDB." />

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Medical Staff · Consultation Schedule
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {doctor?.name || 'Doctor'} — Appointments &amp; Room
          </h1>
          <p className="text-sm text-slate-600">
            Assigned Consultation Room: <strong>Room {doctor?.assignedRoomNumber || '202'}</strong> ·{' '}
            {todayCount} active consultation(s) today
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {doctor && (
            <Button type="button" size="sm" variant="outline" onClick={() => void handleToggleAvailability()}>
              {doctor.isAvailable ? (
                <ToggleRight className="h-4 w-4 text-emerald-600" />
              ) : (
                <ToggleLeft className="h-4 w-4 text-slate-400" />
              )}
              {doctor.isAvailable ? 'Accepting Bookings' : 'Bookings Paused'}
            </Button>
          )}
          {doctor && (
            <Button asChild size="sm">
              <Link to={`/hospital/3d-map?room=${encodeURIComponent(doctor.assignedRoomId)}`}>
                <Compass className="h-4 w-4" />
                View Room in 3D
              </Link>
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="h-4.5 w-4.5 text-teal-700" />
              {showAllDoctors ? 'All Hospital Appointments' : 'My Assigned Appointments'}
            </CardTitle>
            <CardDescription>Check in patients, mark consultations completed, or cancel slots</CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowAllDoctors((v) => !v)}
          >
            {showAllDoctors ? 'Show Only My Schedule' : 'Show All Doctors'}
          </Button>
        </CardHeader>

        <CardContent>
          {appointments.length === 0 ? (
            <EmptyState title="No appointments found" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID &amp; Date</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Doctor &amp; Room</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {appointments.map((apt) => (
                  <TableRow key={apt.appointmentId}>
                    <TableCell>
                      <p className="font-semibold text-slate-900">{apt.appointmentId}</p>
                      <p className="text-xs text-slate-500">
                        {apt.appointmentDate} · {apt.startTime}
                      </p>
                    </TableCell>
                    <TableCell className="font-medium text-slate-900">{apt.patientName}</TableCell>
                    <TableCell>
                      <p className="font-medium text-slate-800">{apt.doctorName}</p>
                      <p className="text-xs text-slate-500">
                        Room {apt.roomNumber} ({apt.floorName})
                      </p>
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-xs text-slate-600">
                      {apt.reason}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={apt.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {apt.status === 'scheduled' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleStatusChange(apt.appointmentId, 'checked_in')}
                          >
                            Check In
                          </Button>
                        )}
                        {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void handleStatusChange(apt.appointmentId, 'completed')}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Complete
                          </Button>
                        )}
                        {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-rose-600 hover:bg-rose-50"
                            onClick={() => void handleStatusChange(apt.appointmentId, 'cancelled')}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
