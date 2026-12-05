import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  BedDouble,
  Building2,
  CalendarCheck,
  Settings,
  Stethoscope,
  Users,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useNotifications } from '@/context/NotificationContext'
import { useDashboardData } from '@/hooks/useDashboardData'
import { fetchAdminDashboard } from '@/services/dashboardService'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ErrorState, LoadingState } from '@/components/common/StateViews'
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
import { formatOccupancy } from '@/utils/formatters'

export function AdminDashboard() {
  const { token } = useAuth()
  const { syncFromAlerts } = useNotifications()
  const { data, loading, error, reload } = useDashboardData(
    () => fetchAdminDashboard(token || ''),
    [token],
  )

  useEffect(() => {
    if (data?.alerts) {
      syncFromAlerts(data.alerts)
    }
  }, [data?.alerts, syncFromAlerts])

  if (loading) return <LoadingState message="Loading hospital operations command..." />
  if (error || !data) return <ErrorState message={error || 'Unable to load admin dashboard.'} onRetry={reload} />

  const { kpis, departments, crowdZones, alerts, recentActivity } = data

  return (
    <div className="space-y-6">
      <DemoBanner note="All facility metrics, occupancy counts, and system activity entries below are clearly labelled demo data for Part 1." />

      {/* Admin Header + Hospital Configuration entry point */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Hospital Administration · Operations Command
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Facility Overview &amp; Resource Readiness
          </h1>
          <p className="text-sm text-slate-600">
            Monitor bed utilization, clinical staffing, zone density, and active alerts across all wings.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild size="sm">
            <Link to="/admin/crowd-management">
              <Users className="h-4 w-4" />
              Crowd Management
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/admin/respiratory-monitoring">
              <Activity className="h-4 w-4 text-teal-700" />
              Respiratory Overview
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/settings">
              <Settings className="h-4 w-4 text-teal-700" />
              Hospital Configuration
            </Link>
          </Button>
        </div>
      </div>

      {/* Executive KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Registered Patients"
          value={kpis.totalPatients.toLocaleString()}
          subtitle="Active registry (Demo)"
          icon={Users}
          tone="teal"
        />
        <StatCard
          title="Available Doctors"
          value={kpis.availableDoctors}
          subtitle="Across 5 departments"
          icon={Stethoscope}
          tone="success"
        />
        <StatCard
          title="Appointments Today"
          value={kpis.appointmentsToday}
          subtitle="OPD & inpatient slots"
          icon={CalendarCheck}
          tone="teal"
        />
        <StatCard
          title="Hospital Occupancy"
          value={`${kpis.occupancyPercent}%`}
          subtitle={`${kpis.occupiedBeds} / ${kpis.totalBeds} beds occupied`}
          icon={BedDouble}
          tone={kpis.occupancyPercent > 85 ? 'warning' : 'teal'}
        />
        <StatCard
          title="Active Alerts"
          value={kpis.activeAlertsCount}
          subtitle="Facility-wide alerts"
          icon={AlertTriangle}
          tone={kpis.activeAlertsCount > 0 ? 'danger' : 'success'}
        />
      </div>

      {/* Department-wise Overview Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-4.5 w-4.5 text-teal-700" />
            Department-Wise Overview
          </CardTitle>
          <CardDescription>
            Bed occupancy, active clinicians, and wait time by department (Demo Data)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead>Head Physician</TableHead>
                <TableHead>Active Doctors</TableHead>
                <TableHead>Bed Occupancy</TableHead>
                <TableHead>Avg Wait</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {departments.map((dept) => (
                <TableRow key={dept.id}>
                  <TableCell>
                    <div>
                      <p className="font-semibold text-slate-900">{dept.name}</p>
                      <p className="text-xs text-slate-500">
                        {dept.code} · {dept.floor}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>{dept.headDoctorName}</TableCell>
                  <TableCell className="font-medium text-slate-900">{dept.activeDoctors}</TableCell>
                  <TableCell>
                    <span className="font-medium text-slate-900">
                      {formatOccupancy(dept.occupiedBeds, dept.totalBeds)}
                    </span>{' '}
                    <span className="text-xs text-slate-500">
                      ({dept.occupiedBeds}/{dept.totalBeds})
                    </span>
                  </TableCell>
                  <TableCell>{dept.avgWaitMinutes} min</TableCell>
                  <TableCell>
                    <StatusBadge status={dept.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Crowd Status + Active Alerts Summary + Recent System Activity */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4.5 w-4.5 text-sky-700" />
              Crowd Status Overview
            </CardTitle>
            <CardDescription>Public zone density (Demo Data)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {crowdZones.map((zone) => {
              const pct = Math.min(100, Math.round((zone.currentCount / zone.maxCapacity) * 100))
              return (
                <div key={zone.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{zone.name}</span>
                    <StatusBadge status={zone.densityLevel} />
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div
                      className={`h-2 rounded-full ${
                        zone.densityLevel === 'high' ? 'bg-amber-500' : 'bg-teal-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {zone.floor} · {zone.currentCount} / {zone.maxCapacity} occupants
                  </p>
                </div>
              )
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4.5 w-4.5 text-rose-600" />
              Active Alerts Summary
            </CardTitle>
            <CardDescription>Current facility &amp; clinical escalations</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {alerts.map((alert) => (
              <div key={alert.id} className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={alert.severity} />
                  <span className="text-[11px] text-slate-400">{alert.timestamp}</span>
                </div>
                <p className="text-xs font-semibold text-slate-900">{alert.title}</p>
                <p className="text-[11px] text-slate-600">{alert.location}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4.5 w-4.5 text-teal-700" />
              Recent System Activity
            </CardTitle>
            <CardDescription>Platform audit log (Demo Data)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentActivity.map((act) => (
              <div key={act.id} className="border-b border-slate-100 pb-2.5 last:border-0 last:pb-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">{act.actor}</span>
                  <span className="text-[11px] text-slate-400">{act.timestamp}</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">{act.action}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
