import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  BedDouble,
  Calendar,
  CalendarPlus,
  Compass,
  PhoneCall,
  Settings,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useNotifications } from '@/context/NotificationContext'
import { useDashboardData } from '@/hooks/useDashboardData'
import { fetchPatientDashboard, triggerPatientSos } from '@/services/dashboardService'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState, SuccessBanner } from '@/components/common/StateViews'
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
import { VisitorShareCard } from '@/components/hospital3d/VisitorShareCard'

export function PatientDashboard() {
  const { user, token } = useAuth()
  const { pushNotification } = useNotifications()
  const { data, loading, error, reload } = useDashboardData(
    () => fetchPatientDashboard(token || ''),
    [token],
  )

  const [sosOpen, setSosOpen] = useState(false)
  const [sosNote, setSosNote] = useState('Requesting immediate nurse or porter assistance.')
  const [sosSending, setSosSending] = useState(false)
  const [sosSuccess, setSosSuccess] = useState<string | null>(null)

  async function handleConfirmSos() {
    if (!token || !data) return
    setSosSending(true)
    try {
      const location = data.room
        ? `${data.room.floor} · Room ${data.room.roomNumber}`
        : 'Hospital Outpatient Wing'
      await triggerPatientSos(token, location, sosNote)
      pushNotification({
        title: 'SOS Request Sent',
        description: `Care team notified at ${location}.`,
        severity: 'critical',
        timestamp: 'Just now',
        roles: ['patient', 'staff', 'admin'],
      })
      setSosSuccess(`Assistance request dispatched to ${data.department.name} duty station.`)
      setSosOpen(false)
    } finally {
      setSosSending(false)
    }
  }

  if (loading) return <LoadingState message="Loading your patient care summary..." />
  if (error || !data) return <ErrorState message={error || 'Unable to load patient portal.'} onRetry={reload} />

  const { patient, assignedDoctor, department, room, appointments, monitoringOverview } = data
  const nextAppointment = appointments[0]

  return (
    <div className="space-y-6">
      <DemoBanner note="Patient portal preview using clearly labelled demo care records." />

      {sosSuccess && <SuccessBanner message={sosSuccess} />}

      {/* Welcome + SOS entry point */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Patient Care Portal · {patient.patientCode}
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Welcome, {user?.name || patient.fullName}
          </h1>
          <p className="text-sm text-slate-600">
            Everything you need for your stay, appointments, and hospital navigation in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="destructive"
            size="lg"
            onClick={() => setSosOpen(true)}
            className="w-full sm:w-auto"
          >
            <ShieldAlert className="h-4 w-4" />
            SOS / Request Assistance
          </Button>
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link to="/patient/respiratory-monitoring">
              <Activity className="h-4 w-4" />
              Report Breathing Difficulty
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
            <Link to="/patient/appointments">
              <CalendarPlus className="h-4 w-4 text-teal-700" />
              Book Appointment
            </Link>
          </Button>
        </div>
      </div>

      {/* Primary patient cards: clean, accessible 2-column grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {/* Upcoming Appointment Summary */}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-4.5 w-4.5 text-teal-700" />
                Upcoming Appointment
              </CardTitle>
              <CardDescription>Your next scheduled consultation</CardDescription>
            </div>
            {nextAppointment && <StatusBadge status={nextAppointment.status} />}
          </CardHeader>
          <CardContent className="space-y-4">
            {nextAppointment ? (
              <>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">{nextAppointment.reason}</span>
                    <span className="text-xs font-medium text-teal-700">
                      {nextAppointment.scheduledAt} · {nextAppointment.timeSlot}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {nextAppointment.doctorName} · {nextAppointment.departmentName}
                  </p>
                  <p className="text-xs font-medium text-slate-700">
                    Location: {nextAppointment.roomNumber}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link to="/patient/appointments">
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Book New Appointment
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/hospital/3d-map?room=rm-202&from=node-entrance">
                      <Compass className="h-3.5 w-3.5 text-teal-700" />
                      Navigate to Room
                    </Link>
                  </Button>
                </div>
              </>
            ) : (
              <EmptyState
                title="No upcoming appointments"
                description="Schedule your next visit using the 3D appointment booking portal."
              />
            )}
          </CardContent>
        </Card>

        {/* Assigned Doctor & Department */}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Stethoscope className="h-4.5 w-4.5 text-teal-700" />
                Assigned Doctor &amp; Department
              </CardTitle>
              <CardDescription>Primary clinical team overseeing your care</CardDescription>
            </div>
            <StatusBadge status={assignedDoctor.availability} />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-1.5">
              <p className="text-sm font-semibold text-slate-900">{assignedDoctor.fullName}</p>
              <p className="text-xs text-slate-600">{assignedDoctor.roleTitle}</p>
              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span>
                  <strong className="text-slate-800">Department:</strong> {department.name}
                </span>
                <span>
                  <strong className="text-slate-800">Location:</strong> {department.floor}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-2 text-slate-600">
                <PhoneCall className="h-3.5 w-3.5 text-teal-700" />
                Ward Nurse Desk Extension
              </span>
              <span className="font-semibold text-slate-900">Ext. 2204 (Demo)</span>
            </div>
          </CardContent>
        </Card>

        {/* Patient Room Information */}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BedDouble className="h-4.5 w-4.5 text-teal-700" />
                Room &amp; Admission Details
              </CardTitle>
              <CardDescription>Current inpatient room assignment</CardDescription>
            </div>
            <StatusBadge status={patient.admissionStatus} />
          </CardHeader>
          <CardContent className="space-y-3">
            {room ? (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
                <div>
                  <p className="text-slate-500">Room Number</p>
                  <p className="mt-0.5 text-base font-bold text-slate-900">Room {room.roomNumber}</p>
                </div>
                <div>
                  <p className="text-slate-500">Bed Assignment</p>
                  <p className="mt-0.5 text-base font-bold text-slate-900">{patient.bedNumber || 'Bed A'}</p>
                </div>
                <div>
                  <p className="text-slate-500">Wing &amp; Floor</p>
                  <p className="mt-0.5 font-medium text-slate-800">{room.wing}</p>
                </div>
                <div>
                  <p className="text-slate-500">Ward Type</p>
                  <p className="mt-0.5 font-medium uppercase text-slate-800">{room.roomType}</p>
                </div>
              </div>
            ) : (
              <EmptyState
                title="Outpatient Care"
                description="No inpatient room is currently assigned to your visit."
              />
            )}
          </CardContent>
        </Card>

        {/* Health Monitoring Overview */}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4.5 w-4.5 text-teal-700" />
                Health Monitoring Overview
              </CardTitle>
              <CardDescription>Respiratory &amp; wellness tracking readiness</CardDescription>
            </div>
            <StatusBadge status={monitoringOverview.status} />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Respiratory Module Status</span>
                <StatusBadge status={monitoringOverview.sensorState} />
              </div>
              <p className="text-xs leading-relaxed text-slate-600">{monitoringOverview.note}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button asChild size="sm">
                <Link to="/patient/respiratory-monitoring">
                  <Activity className="h-3.5 w-3.5" />
                  My Health Monitoring
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/hospital/3d-map">
                  <Compass className="h-3.5 w-3.5 text-teal-700" />
                  Hospital Navigation
                </Link>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link to="/patient/settings">
                  <Settings className="h-3.5 w-3.5" />
                  Profile &amp; Settings
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Part 4: Share My Hospital Location with Visitors */}
      <VisitorShareCard roomId="rm-206" />

      {/* SOS Confirmation Dialog */}
      <Dialog open={sosOpen} onOpenChange={setSosOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-700">
              <ShieldAlert className="h-5 w-5" />
              Request Immediate Assistance (Demo)
            </DialogTitle>
            <DialogDescription>
              This sends a priority assistance alert to your assigned nursing station and care team.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sos-note">Assistance Note</Label>
              <Input
                id="sos-note"
                value={sosNote}
                onChange={(e) => setSosNote(e.target.value)}
                placeholder="Describe what you need..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setSosOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={sosSending}
                onClick={() => void handleConfirmSos()}
              >
                {sosSending ? 'Sending Alert...' : 'Confirm SOS Request'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
