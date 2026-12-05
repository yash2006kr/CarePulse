import { Link } from 'react-router-dom'
import { AlertTriangle, BedDouble, Building2, CalendarCheck, Compass, Flame, Users } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useDashboardData } from '@/hooks/useDashboardData'
import { fetchAdminDashboard } from '@/services/dashboardService'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews'
import { PatientVerificationCard } from '@/components/dashboard/PatientVerificationCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatOccupancy } from '@/utils/formatters'

export function AdminDashboard() {
  const { token } = useAuth()
  const { data, loading, error, reload } = useDashboardData(
    () => fetchAdminDashboard(token || ''),
    [token],
  )

  if (loading) return <LoadingState message="Loading hospital operations overview..." />
  if (error || !data) return <ErrorState message={error || 'Unable to load admin dashboard.'} onRetry={reload} />

  const { kpis, departments, crowdZones, alerts } = data

  return (
    <div className="space-y-5">
      {/* Clean Admin Header */}
      <div className="cp-glass flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Hospital Administration · Operations Overview
          </p>
          <h1 className="text-xl font-bold text-slate-900">Facility Overview</h1>
          <p className="text-xs text-slate-500">
            Bed capacity, crowd density, appointments, and 3D fire evacuation readiness.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm">
            <Link to="/admin/emergency-simulation">
              <Flame className="h-4 w-4" />
              3D Fire Evacuation
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/admin/crowd-management">
              <Users className="h-4 w-4" />
              Crowd Management
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/hospital/3d-map">
              <Compass className="h-4 w-4 text-teal-700" />
              3D Hospital Map
            </Link>
          </Button>
        </div>
      </div>

      {/* 4 Essential Executive KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Hospital Occupancy"
          value={`${kpis.occupancyPercent}%`}
          subtitle={`${kpis.occupiedBeds} / ${kpis.totalBeds} beds occupied`}
          icon={BedDouble}
          tone={kpis.occupancyPercent > 85 ? 'warning' : 'teal'}
        />
        <StatCard
          title="Appointments Today"
          value={kpis.appointmentsToday}
          subtitle={`${kpis.availableDoctors} clinicians on roster`}
          icon={CalendarCheck}
          tone="teal"
        />
        <StatCard
          title="Active Crowd Alerts"
          value={kpis.activeAlertsCount}
          subtitle="Congestion threshold alerts"
          icon={AlertTriangle}
          tone={kpis.activeAlertsCount > 0 ? 'danger' : 'success'}
        />
        <StatCard
          title="Monitored Patients"
          value={kpis.totalPatients.toLocaleString()}
          subtitle="Hospital census (Demo)"
          icon={Users}
          tone="teal"
        />
      </div>

      {/* Clean Department Overview + Facility Crowd & Evacuation Snapshot */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-teal-700" />
              Department Status
            </CardTitle>
            <CardDescription>Occupancy and clinician readiness by unit</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Department</TableHead>
                  <TableHead>Doctors</TableHead>
                  <TableHead>Beds</TableHead>
                  <TableHead>Wait</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.map((dept) => (
                  <TableRow key={dept.id}>
                    <TableCell>
                      <p className="font-semibold text-slate-900">{dept.name}</p>
                      <p className="text-[11px] text-slate-500">{dept.floor}</p>
                    </TableCell>
                    <TableCell>{dept.activeDoctors}</TableCell>
                    <TableCell>{formatOccupancy(dept.occupiedBeds, dept.totalBeds)}</TableCell>
                    <TableCell>{dept.avgWaitMinutes}m</TableCell>
                    <TableCell>
                      <StatusBadge status={dept.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <div className="space-y-5 lg:col-span-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Facility &amp; Crowd Alerts</CardTitle>
              <CardDescription>Active occupancy &amp; evacuation events</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {alerts.length === 0 ? (
                <EmptyState title="No active facility alerts" description="All monitored zones within capacity." />
              ) : (
                alerts.slice(0, 4).map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={alert.severity} />
                      <span className="text-[11px] text-slate-400">{alert.timestamp}</span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900">{alert.title}</p>
                    <p className="text-[11px] text-slate-500">{alert.location}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Crowd Density Snapshot</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {crowdZones.map((zone) => {
                const pct = Math.min(100, Math.round((zone.currentCount / zone.maxCapacity) * 100))
                return (
                  <div key={zone.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{zone.name}</span>
                      <StatusBadge status={zone.densityLevel} />
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100">
                      <div
                        className={`h-2 rounded-full ${
                          zone.densityLevel === 'high' ? 'bg-rose-600' : 'bg-teal-600'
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
      </div>

      {/* Patient Account Verification & Hospital Intake Workflow */}
      <PatientVerificationCard onVerified={reload} />
    </div>
  )
}
