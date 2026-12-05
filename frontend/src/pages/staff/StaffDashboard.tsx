import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  BellRing,
  CalendarClock,
  Check,
  ClipboardList,
  FileText,
  Users,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useNotifications } from '@/context/NotificationContext'
import { useDashboardData } from '@/hooks/useDashboardData'
import { acknowledgeAlert, fetchStaffDashboard } from '@/services/dashboardService'
import type { Patient } from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatCard } from '@/components/common/StatCard'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatOccupancy } from '@/utils/formatters'

export function StaffDashboard() {
  const { token } = useAuth()
  const { syncFromAlerts } = useNotifications()
  const { data, loading, error, reload } = useDashboardData(
    () => fetchStaffDashboard(token || ''),
    [token],
  )
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null)
  const [ackingId, setAckingId] = useState<string | null>(null)

  useEffect(() => {
    if (data?.alerts) {
      syncFromAlerts(data.alerts)
    }
  }, [data?.alerts, syncFromAlerts])

  async function handleAcknowledge(alertId: string) {
    if (!token) return
    setAckingId(alertId)
    try {
      await acknowledgeAlert(token, alertId)
      await reload()
    } finally {
      setAckingId(null)
    }
  }

  if (loading) return <LoadingState message="Loading clinical shift workspace..." />
  if (error || !data) return <ErrorState message={error || 'Unable to load staff dashboard.'} onRetry={reload} />

  const { staffMember, appointmentsToday, patients, alerts, activeAlertCount, crowdZones, recentActivity } =
    data

  const attentionPatients = patients.filter((p) => p.monitoringStatus !== 'normal')

  return (
    <div className="space-y-6">
      <DemoBanner note="Medical staff workspace displays clearly marked demo patient lists and alerts. No fabricated live biometric streams are shown." />

      {/* Staff Welcome Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            {staffMember.staffCode} · {staffMember.shift} Shift
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {staffMember.fullName}
          </h1>
          <p className="text-sm text-slate-600">
            {staffMember.roleTitle} · {staffMember.specialization}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge status={staffMember.availability} />
          <Button asChild size="sm">
            <Link to="/staff/respiratory-monitoring">
              <Activity className="h-4 w-4" />
              Open Respiratory Monitoring
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/staff/crowd-monitoring">
              <Users className="h-4 w-4 text-sky-700" />
              Crowd Monitoring
            </Link>
          </Button>
        </div>
      </div>

      {/* Priority KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Alerts"
          value={activeAlertCount}
          subtitle="Requires clinical triage"
          icon={AlertTriangle}
          tone={activeAlertCount > 0 ? 'danger' : 'success'}
        />
        <StatCard
          title="Patients Flagged"
          value={attentionPatients.length}
          subtitle={`Out of ${patients.length} assigned (Demo)`}
          icon={Activity}
          tone={attentionPatients.length > 0 ? 'warning' : 'teal'}
        />
        <StatCard
          title="Today's Appointments"
          value={appointmentsToday.length}
          subtitle="Scheduled & bedside rounds"
          icon={CalendarClock}
          tone="teal"
        />
        <StatCard
          title="Crowd Status"
          value={crowdZones.some((z) => z.densityLevel === 'high') ? 'Elevated' : 'Normal'}
          subtitle="OPD waiting hall monitored"
          icon={Users}
          tone="warning"
        />
      </div>

      {/* Priority Attention: Emergency & Clinical Alerts + Patient Monitoring Summary */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="h-4.5 w-4.5 text-rose-600" />
              Emergency &amp; Priority Notifications
            </CardTitle>
            <CardDescription>Actionable notifications prioritized for medical staff</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {alerts.length === 0 ? (
              <EmptyState title="No active clinical notifications" />
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={alert.severity} />
                      <span className="text-sm font-semibold text-slate-900">{alert.title}</span>
                    </div>
                    <p className="text-xs text-slate-600">{alert.description}</p>
                    <p className="text-[11px] text-slate-500">
                      {alert.location} · {alert.timestamp}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {alert.status === 'active' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={ackingId === alert.id}
                        onClick={() => void handleAcknowledge(alert.id)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Acknowledge
                      </Button>
                    ) : (
                      <StatusBadge status={alert.status} />
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Patient Monitoring & Crowd Status Overview */}
        <div className="space-y-5 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4.5 w-4.5 text-teal-700" />
                Patient Monitoring Summary
              </CardTitle>
              <CardDescription>Triage status across assigned ward patients (Demo)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {attentionPatients.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {p.fullName} · Room {p.roomNumber || 'OPD'}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">{p.baselineNote}</p>
                  </div>
                  <StatusBadge status={p.monitoringStatus} />
                </div>
              ))}
              <div className="flex items-center justify-between pt-1">
                <p className="text-[11px] text-slate-500">
                  Simulated respiratory telemetry &amp; SOS alerts active.
                </p>
                <Button asChild size="sm" variant="outline">
                  <Link to="/staff/respiratory-monitoring">View All →</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4.5 w-4.5 text-sky-700" />
                Crowd Status Overview
              </CardTitle>
              <CardDescription>Zone density indicators (Demo)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {crowdZones.map((zone) => (
                <div key={zone.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{zone.name}</span>
                    <span className="text-slate-500">
                      {zone.currentCount}/{zone.maxCapacity} ({formatOccupancy(zone.currentCount, zone.maxCapacity)})
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div
                      className={`h-2 rounded-full ${
                        zone.densityLevel === 'high' ? 'bg-amber-500' : 'bg-teal-600'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.round((zone.currentCount / zone.maxCapacity) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Patient List with Room Numbers + Quick Access to Patient Records */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-4.5 w-4.5 text-teal-700" />
            Assigned Patient Directory
          </CardTitle>
          <CardDescription>Room assignments, care status, and quick record access (Demo Data)</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Room / Floor</TableHead>
                <TableHead>Admission</TableHead>
                <TableHead>Attention</TableHead>
                <TableHead className="text-right">Record</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell>
                    <div>
                      <p className="font-semibold text-slate-900">{patient.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {patient.patientCode} · {patient.age}y {patient.gender}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-slate-800">
                      {patient.roomNumber ? `Room ${patient.roomNumber}` : 'OPD'}
                      {patient.bedNumber ? ` (${patient.bedNumber})` : ''}
                    </p>
                    <p className="text-xs text-slate-500">{patient.floor}</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={patient.admissionStatus} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={patient.monitoringStatus} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedPatient(patient)}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View Record
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Today's Appointments & Recent Activity */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Today&apos;s Appointment Overview</CardTitle>
            <CardDescription>Consultations and bedside schedules</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {appointmentsToday.map((apt) => (
                  <TableRow key={apt.id}>
                    <TableCell className="font-medium text-slate-900">{apt.timeSlot}</TableCell>
                    <TableCell>
                      <p className="font-medium text-slate-800">{apt.patientName}</p>
                      <p className="text-xs text-slate-500">{apt.reason}</p>
                    </TableCell>
                    <TableCell>{apt.roomNumber}</TableCell>
                    <TableCell>
                      <StatusBadge status={apt.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Recent Clinical Activity</CardTitle>
            <CardDescription>Latest ward and schedule updates</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentActivity.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-slate-900">{item.actor}</p>
                  <p className="text-xs text-slate-600">{item.action}</p>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400">{item.timestamp}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Quick Patient Record Modal */}
      <Dialog open={Boolean(selectedPatient)} onOpenChange={(open) => !open && setSelectedPatient(null)}>
        <DialogContent>
          {selectedPatient && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedPatient.fullName}</DialogTitle>
                <DialogDescription>
                  {selectedPatient.patientCode} · {selectedPatient.departmentName} (Demo Record)
                </DialogDescription>
              </DialogHeader>
              <div className="mt-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div>
                    <p className="text-slate-500">Age / Gender</p>
                    <p className="font-semibold text-slate-900">
                      {selectedPatient.age} yrs · {selectedPatient.gender}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Blood Group</p>
                    <p className="font-semibold text-slate-900">{selectedPatient.bloodGroup}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Location</p>
                    <p className="font-semibold text-slate-900">
                      {selectedPatient.roomNumber ? `Room ${selectedPatient.roomNumber}` : 'OPD'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Assigned Physician</p>
                    <p className="font-semibold text-slate-900">{selectedPatient.assignedDoctorName}</p>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <p className="font-semibold text-slate-800">Clinical Summary Note</p>
                  <p className="mt-1 text-slate-600">{selectedPatient.baselineNote}</p>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
