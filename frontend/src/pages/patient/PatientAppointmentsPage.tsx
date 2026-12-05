import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Calendar, CheckCircle2, Clock, Compass, MapPin, Search, Stethoscope, XCircle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import {
  bookAppointment,
  fetchDoctorAvailability,
  fetchDoctors,
  fetchHospitalDepartments,
  fetchMyAppointments,
  updateAppointmentStatus,
} from '@/services/hospitalService'
import type { DoctorProfile, HospitalAppointment, HospitalDepartment } from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { cn } from '@/utils/cn'

export function PatientAppointmentsPage() {
  const { token } = useAuth()

  const [departments, setDepartments] = useState<HospitalDepartment[]>([])
  const [doctors, setDoctors] = useState<DoctorProfile[]>([])
  const [myAppointments, setMyAppointments] = useState<HospitalAppointment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedDeptId, setSelectedDeptId] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorProfile | null>(null)

  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [slots, setSlots] = useState<{ startTime: string; endTime: string; available: boolean }[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [selectedTime, setSelectedTime] = useState('')
  const [reason, setReason] = useState('')

  const [bookingBusy, setBookingBusy] = useState(false)
  const [bookingError, setBookingError] = useState<string | null>(null)
  const [confirmedAppt, setConfirmedAppt] = useState<HospitalAppointment | null>(null)

  const loadInitial = useCallback(async () => {
    if (!token) return
    try {
      const [deptRes, docRes, myRes] = await Promise.all([
        fetchHospitalDepartments(token),
        fetchDoctors(token),
        fetchMyAppointments(token),
      ])
      setDepartments(deptRes.departments)
      setDoctors(docRes.doctors)
      setMyAppointments(myRes.appointments)
      if (!selectedDoctor && docRes.doctors.length > 0) {
        setSelectedDoctor(docRes.doctors[0])
      }
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load appointments.')
    } finally {
      setLoading(false)
    }
  }, [token, selectedDoctor])

  useEffect(() => {
    void loadInitial()
  }, [loadInitial])

  const loadSlots = useCallback(async () => {
    if (!token || !selectedDoctor || !selectedDate) return
    setSlotsLoading(true)
    try {
      const res = await fetchDoctorAvailability(token, selectedDoctor.doctorId, selectedDate)
      setSlots(res.slots)
      setSelectedTime('')
    } finally {
      setSlotsLoading(false)
    }
  }, [token, selectedDoctor, selectedDate])

  useEffect(() => {
    void loadSlots()
  }, [loadSlots])

  const bookingDepartments = useMemo(() => {
    const docDeptIds = new Set(doctors.map((d) => d.departmentId))
    return departments.filter((d) => docDeptIds.has(d.departmentId))
  }, [departments, doctors])

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return doctors.filter((d) => {
      const matchDept = selectedDeptId === 'all' || d.departmentId === selectedDeptId
      const matchSearch =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.specialisation.toLowerCase().includes(q) ||
        d.departmentName.toLowerCase().includes(q)
      return matchDept && matchSearch
    })
  }, [doctors, selectedDeptId, searchQuery])

  async function handleConfirmBooking(e: FormEvent) {
    e.preventDefault()
    if (!token || !selectedDoctor || !selectedTime) {
      setBookingError('Please select a doctor, date, and available time slot.')
      return
    }
    setBookingBusy(true)
    setBookingError(null)
    try {
      const res = await bookAppointment(token, {
        doctorId: selectedDoctor.doctorId,
        appointmentDate: selectedDate,
        startTime: selectedTime,
        reason: reason.trim() || `${selectedDoctor.departmentName} Consultation`,
      })
      setConfirmedAppt(res.appointment)
      setReason('')
      await Promise.all([loadInitial(), loadSlots()])
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to confirm booking.')
    } finally {
      setBookingBusy(false)
    }
  }

  async function handleCancelAppointment(appointmentId: string) {
    if (!token) return
    await updateAppointmentStatus(token, appointmentId, 'cancelled')
    await Promise.all([loadInitial(), loadSlots()])
  }

  if (loading) return <LoadingState message="Loading doctor schedules & appointment booking..." />
  if (error) return <ErrorState message={error} onRetry={() => void loadInitial()} />

  return (
    <div className="space-y-6">
      <DemoBanner note="Doctor schedules and appointment slots use clearly labelled demo database records persisted in MongoDB." />

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Patient Portal · Smart Appointment Booking
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Book Specialist Consultation &amp; Locate Room
          </h1>
          <p className="text-sm text-slate-600">
            Select a department, choose a doctor and available time slot, then preview your route in 3D.
          </p>
        </div>

        <Button asChild variant="outline">
          <Link to="/hospital/3d-map">
            <Compass className="h-4 w-4 text-teal-700" />
            Explore 3D Hospital
          </Link>
        </Button>
      </div>

      {/* Step 4 Confirmation Banner */}
      {confirmedAppt && (
        <Card className="border-emerald-300 bg-emerald-50/60">
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="h-5 w-5" />
                <span className="text-sm font-bold">
                  Appointment Confirmed · {confirmedAppt.appointmentId}
                </span>
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {confirmedAppt.doctorName} ({confirmedAppt.departmentName})
              </p>
              <p className="text-xs text-slate-700">
                {confirmedAppt.appointmentDate} · {confirmedAppt.startTime} – {confirmedAppt.endTime} ·{' '}
                <strong>
                  Room {confirmedAppt.roomNumber} ({confirmedAppt.floorName})
                </strong>
              </p>
            </div>

            <Button asChild size="lg">
              <Link
                to={`/hospital/3d-map?room=${encodeURIComponent(confirmedAppt.roomId)}&from=node-entrance`}
              >
                <Compass className="h-4 w-4" />
                Find My Consultation Room
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Main Booking Grid (Inspired by clean 3-column booking layout) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Step 1 & 2: Department Filter + Doctor Selection */}
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Step 1 &amp; 2 — Department &amp; Doctor</CardTitle>
              <CardDescription>Filter by clinical department or search by specialist name</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedDeptId('all')}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-medium cursor-pointer',
                    selectedDeptId === 'all'
                      ? 'border-teal-600 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                  )}
                >
                  All Departments
                </button>
                {bookingDepartments.map((d) => (
                  <button
                    key={d.departmentId}
                    type="button"
                    onClick={() => setSelectedDeptId(d.departmentId)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs font-medium cursor-pointer',
                      selectedDeptId === d.departmentId
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                    )}
                  >
                    {d.departmentName}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search doctor name or specialisation..."
                  className="pl-9"
                />
              </div>

              {filteredDoctors.length === 0 ? (
                <EmptyState
                  title="No matching doctors"
                  description="Try clearing the department filter or search term."
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {filteredDoctors.map((doc) => {
                    const active = selectedDoctor?.doctorId === doc.doctorId
                    return (
                      <div
                        key={doc.doctorId}
                        onClick={() => setSelectedDoctor(doc)}
                        className={cn(
                          'flex flex-col justify-between rounded-xl border p-3.5 transition-all cursor-pointer',
                          active
                            ? 'border-teal-600 bg-teal-50/50 ring-1 ring-teal-600'
                            : 'border-slate-200 bg-white hover:border-slate-300',
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-xs font-bold text-white">
                            {doc.avatarInitials}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <p className="truncate text-sm font-semibold text-slate-900">{doc.name}</p>
                            <p className="truncate text-xs text-teal-700">{doc.specialisation}</p>
                            <p className="text-[11px] text-slate-500">
                              {doc.departmentName} · Room {doc.assignedRoomNumber}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
                          <Badge variant={doc.isAvailable ? 'success' : 'secondary'}>
                            {doc.isAvailable ? 'Available' : 'Unavailable'}
                          </Badge>
                          <span className="text-slate-500">{doc.experienceYears} yrs exp</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Step 3: Date, Time Slot & Booking Form */}
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4.5 w-4.5 text-teal-700" />
                Step 3 — Date &amp; Time Slot
              </CardTitle>
              <CardDescription>
                {selectedDoctor
                  ? `Booking with ${selectedDoctor.name} (Room ${selectedDoctor.assignedRoomNumber})`
                  : 'Select a doctor on the left'}
              </CardDescription>
            </CardHeader>

            <CardContent>
              {selectedDoctor ? (
                <form onSubmit={(e) => void handleConfirmBooking(e)} className="space-y-4">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs space-y-1">
                    <p className="font-semibold text-slate-900">{selectedDoctor.name}</p>
                    <p className="text-slate-600">{selectedDoctor.bio}</p>
                    <p className="pt-1 text-slate-500">
                      Available Days: {selectedDoctor.availabilitySchedule.days.join(', ')}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="appt-date">Appointment Date</Label>
                    <Input
                      id="appt-date"
                      type="date"
                      value={selectedDate}
                      min={new Date().toISOString().slice(0, 10)}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Select Available Time Slot (Demo Schedule)</Label>
                    {slotsLoading ? (
                      <p className="text-xs text-slate-500">Checking slot availability...</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {slots.map((slot) => (
                          <button
                            key={slot.startTime}
                            type="button"
                            disabled={!slot.available}
                            onClick={() => setSelectedTime(slot.startTime)}
                            className={cn(
                              'flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors',
                              !slot.available
                                ? 'border-slate-100 bg-slate-100 text-slate-400 line-through cursor-not-allowed'
                                : selectedTime === slot.startTime
                                  ? 'border-teal-600 bg-teal-700 text-white cursor-pointer'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400 cursor-pointer',
                            )}
                          >
                            <Clock className="h-3 w-3" />
                            {slot.startTime}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="appt-reason">Consultation Reason / Notes</Label>
                    <Input
                      id="appt-reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g., Persistent cough follow-up or routine checkup"
                    />
                  </div>

                  {bookingError && (
                    <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      {bookingError}
                    </p>
                  )}

                  <Button
                    type="submit"
                    className="w-full"
                    size="lg"
                    disabled={bookingBusy || !selectedTime || !selectedDoctor.isAvailable}
                  >
                    <Stethoscope className="h-4 w-4" />
                    {bookingBusy ? 'Confirming Booking...' : 'Confirm Appointment'}
                  </Button>
                </form>
              ) : (
                <EmptyState title="Select a doctor" description="Choose a doctor to view available slots." />
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Patient's Booked Appointments */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">My Booked Appointments</CardTitle>
          <CardDescription>Open the 3D hospital map directly to navigate to any consultation room</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {myAppointments.length === 0 ? (
            <EmptyState title="No appointments booked yet" />
          ) : (
            myAppointments.map((apt) => (
              <div
                key={apt.appointmentId}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{apt.appointmentId}</span>
                    <StatusBadge status={apt.status} />
                    <span className="font-semibold text-teal-800">{apt.doctorName}</span>
                    <span className="text-slate-500">· {apt.departmentName}</span>
                  </div>
                  <p className="text-slate-700">
                    {apt.appointmentDate} · {apt.startTime} – {apt.endTime} ·{' '}
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <MapPin className="h-3 w-3 text-teal-700" /> Room {apt.roomNumber} ({apt.floorName})
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/hospital/3d-map?room=${encodeURIComponent(apt.roomId)}&from=node-entrance`}>
                      <Compass className="h-3.5 w-3.5 text-teal-700" />
                      Find Room in 3D
                    </Link>
                  </Button>
                  {apt.status === 'scheduled' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      onClick={() => void handleCancelAppointment(apt.appointmentId)}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
