import { Link } from 'react-router-dom'
import { Activity, BedDouble, Calendar, CalendarPlus, Compass, ShieldAlert, ShieldCheck, Stethoscope } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useDashboardData } from '@/hooks/useDashboardData'
import { fetchPatientDashboard } from '@/services/dashboardService'
import { Alert } from '@/components/ui/alert'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews'
import { VisitorShareCard } from '@/components/hospital3d/VisitorShareCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function PatientDashboard() {
  const { user, token } = useAuth()
  const { data, loading, error, reload } = useDashboardData(
    () => fetchPatientDashboard(token || ''),
    [token],
  )

  if (loading) return <LoadingState message="Loading care summary..." />
  if (error || !data) return <ErrorState message={error || 'Unable to load patient portal.'} onRetry={reload} />

  const { patient, assignedDoctor, department, room, appointments, monitoringOverview } = data
  const nextAppointment = appointments[0]
  const verificationStatus = patient.verificationStatus || 'verified'

  return (
    <div className="space-y-5">
      {/* Clean Welcome Header */}
      <div className="cp-glass flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Patient Portal · {patient.patientCode}
            </p>
            <StatusBadge status={verificationStatus} />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            Welcome, {user?.name || patient.fullName}
          </h1>
          <p className="text-xs text-slate-500">
            {department ? department.name : 'Pending Department Assignment'} ·{' '}
            {room ? `Room ${room.roomNumber} (${room.floor})` : 'Room Not Assigned Yet'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm">
            <Link to="/patient/respiratory-monitoring">
              <Activity className="h-4 w-4" />
              Respiratory Monitoring
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/patient/appointments">
              <CalendarPlus className="h-4 w-4 text-teal-700" />
              Book Appointment
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/hospital/3d-map">
              <Compass className="h-4 w-4 text-teal-700" />
              3D Map
            </Link>
          </Button>
        </div>
      </div>

      {verificationStatus === 'pending_verification' && (
        <Alert variant="warning">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-amber-900">
              Account Pending Hospital Verification
            </p>
            <p className="text-xs text-amber-800">
              Your CarePulse account ({patient.patientCode}) is active. Hospital reception or medical staff will verify your profile and assign a department, clinician, or room upon admission or check-in.
            </p>
          </div>
        </Alert>
      )}

      {verificationStatus === 'rejected' && (
        <Alert variant="destructive">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-rose-900">
              Verification Requires Front-Desk Review
            </p>
            <p className="text-xs text-rose-800">
              Please contact hospital admissions desk to complete identity verification.
            </p>
          </div>
        </Alert>
      )}

      {/* Essential 2-Column Care Summary */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-teal-700" />
                Upcoming Appointment
              </CardTitle>
              <CardDescription>Next scheduled consultation</CardDescription>
            </div>
            {nextAppointment && <StatusBadge status={nextAppointment.status} />}
          </CardHeader>
          <CardContent className="space-y-3">
            {nextAppointment ? (
              <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{nextAppointment.reason}</span>
                  <span className="font-medium text-teal-700">
                    {nextAppointment.scheduledAt} · {nextAppointment.timeSlot}
                  </span>
                </div>
                <p className="text-slate-600">
                  {nextAppointment.doctorName} · {nextAppointment.roomNumber}
                </p>
              </div>
            ) : (
              <EmptyState title="No upcoming appointments" description="Book an appointment in 3D view." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="h-4 w-4 text-teal-700" />
                Respiratory &amp; Care Team
              </CardTitle>
              <CardDescription>
                {assignedDoctor
                  ? `${assignedDoctor.fullName} · ${department?.name || 'Hospital Care'}`
                  : 'Care team assigned by hospital staff upon check-in'}
              </CardDescription>
            </div>
            <StatusBadge status={monitoringOverview.status} />
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs text-slate-600">
            <div className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
              <span className="flex items-center gap-2 font-medium text-slate-800">
                <BedDouble className="h-3.5 w-3.5 text-teal-700" />
                {room
                  ? `Room ${room.roomNumber} · ${patient.bedNumber || 'Assigned Room'}`
                  : 'No room assigned yet'}
              </span>
              <span className="flex items-center gap-1.5 text-slate-500">
                <Stethoscope className="h-3.5 w-3.5 text-teal-700" />
                {assignedDoctor ? 'Care Team Active' : 'Front Desk Intake'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">{monitoringOverview.note}</p>
          </CardContent>
        </Card>
      </div>

      {/* Part 4: Visitor Navigation Link Sharing */}
      {room?.id ? (
        <VisitorShareCard roomId={room.id} />
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              Visitor Room Navigation Pass
            </CardTitle>
            <CardDescription>
              Visitor QR wayfinding passes become active once hospital staff verify your profile and assign a room.
            </CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  )
}
