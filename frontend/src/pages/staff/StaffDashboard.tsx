import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, AlertTriangle, CalendarClock, Check, Users } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useDashboardData } from '@/hooks/useDashboardData'
import { fetchStaffDashboard } from '@/services/dashboardService'
import { acknowledgeRespiratoryAlert } from '@/services/respiratoryService'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews'
import { PatientVerificationCard } from '@/components/dashboard/PatientVerificationCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function StaffDashboard() {
  const { token } = useAuth()
  const { data, loading, error, reload } = useDashboardData(
    () => fetchStaffDashboard(token || ''),
    [token],
  )
  const [ackingId, setAckingId] = useState<string | null>(null)

  async function handleAcknowledge(alertId: string) {
    if (!token || !data) return
    setAckingId(alertId)
    try {
      await acknowledgeRespiratoryAlert(token, alertId, {
        acknowledgedBy: data.staffMember.fullName,
      })
      await reload()
    } finally {
      setAckingId(null)
    }
  }

  if (loading) return <LoadingState message="Loading clinical shift workspace..." />
  if (error || !data) return <ErrorState message={error || 'Unable to load staff dashboard.'} onRetry={reload} />

  const { staffMember, appointmentsToday, patients, alerts, activeAlertCount, crowdZones } = data
  const attentionPatients = patients.filter((p) => p.monitoringStatus !== 'normal')
  const openAlerts = alerts.filter((a) => a.status === 'active').slice(0, 6)

  return (
    <div className="space-y-5">
      {/* Staff Shift Header */}
      <div className="cp-glass flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            {staffMember.staffCode} · {staffMember.shift} Shift
          </p>
          <h1 className="text-xl font-bold text-slate-900">{staffMember.fullName}</h1>
          <p className="text-xs text-slate-500">
            {staffMember.roleTitle} · {staffMember.specialization}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={staffMember.availability} />
          <Button asChild size="sm">
            <Link to="/staff/respiratory-monitoring">Respiratory Monitoring</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/staff/crowd-monitoring">Crowd Monitoring</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/staff/emergency-alerts">Emergency Alerts</Link>
          </Button>
        </div>
      </div>

      {/* 4 Clean KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Alerts"
          value={activeAlertCount}
          subtitle="Awaiting nurse review"
          icon={AlertTriangle}
          tone={activeAlertCount > 0 ? 'danger' : 'success'}
        />
        <StatCard
          title="Flagged Patients"
          value={attentionPatients.length}
          subtitle={`Out of ${patients.length} monitored`}
          icon={Activity}
          tone={attentionPatients.length > 0 ? 'warning' : 'teal'}
        />
        <StatCard
          title="Today's Appointments"
          value={appointmentsToday.length}
          subtitle="OPD & ward schedule"
          icon={CalendarClock}
          tone="teal"
        />
        <StatCard
          title="Crowd Status"
          value={crowdZones.some((z) => z.densityLevel === 'high') ? 'Elevated' : 'Normal'}
          subtitle={`${crowdZones.length} zones tracked`}
          icon={Users}
          tone={crowdZones.some((z) => z.densityLevel === 'high') ? 'warning' : 'success'}
        />
      </div>

      {/* Priority Alerts + Assigned Ward Watch */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Priority Clinical Alerts</CardTitle>
            <CardDescription>Unacknowledged respiratory and safety escalations</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {openAlerts.length === 0 ? (
              <EmptyState title="No active unacknowledged alerts" />
            ) : (
              openAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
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
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={ackingId === alert.id}
                    onClick={() => void handleAcknowledge(alert.id)}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Acknowledge
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Zone Density Summary</CardTitle>
              <CardDescription>High-traffic hospital areas</CardDescription>
            </div>
            <Link to="/staff/crowd-monitoring" className="text-xs font-medium text-teal-700 hover:underline">
              Details →
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {crowdZones.map((zone) => {
              const pct = Math.min(100, Math.round((zone.currentCount / zone.maxCapacity) * 100))
              return (
                <div key={zone.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{zone.name}</span>
                    <span className="text-slate-500">
                      {zone.currentCount}/{zone.maxCapacity} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div
                      className={`h-2 rounded-full ${
                        zone.densityLevel === 'high'
                          ? 'bg-rose-600'
                          : zone.densityLevel === 'moderate'
                            ? 'bg-amber-500'
                            : 'bg-teal-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>

      {/* Patient Account Verification & Assignment Workflow */}
      <PatientVerificationCard onVerified={reload} />
    </div>
  )
}
