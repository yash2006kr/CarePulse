import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BedDouble,
  Check,
  Clock,
  FileText,
  SlidersHorizontal,
  Users,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useSocket } from '@/context/SocketContext'
import {
  acknowledgeRespiratoryAlert,
  addAlertResponseNote,
  fetchMonitoredPatients,
  fetchRespiratoryAlerts,
} from '@/services/respiratoryService'
import type { MonitoredPatientSummary, RespiratoryAlert } from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews'
import { AlertDetailDialog } from '@/components/respiratory/AlertDetailDialog'
import { RoomDetailDialog } from '@/components/respiratory/RoomDetailDialog'
import { SimulationControlPanel } from '@/components/respiratory/SimulationControlPanel'
import { Badge } from '@/components/ui/badge'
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

export function StaffRespiratoryPage() {
  const { token, user } = useAuth()
  const { connectionState, subscribe } = useSocket()

  const [patients, setPatients] = useState<MonitoredPatientSummary[]>([])
  const [overview, setOverview] = useState({
    totalMonitored: 0,
    attentionRequired: 0,
    highPriorityAlerts: 0,
    missingOrStaleCount: 0,
  })
  const [alerts, setAlerts] = useState<RespiratoryAlert[]>([])
  const [alertTab, setAlertTab] = useState<'new' | 'acknowledged' | 'resolved'>('new')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showSimulator, setShowSimulator] = useState(false)

  const [selectedAlert, setSelectedAlert] = useState<RespiratoryAlert | null>(null)
  const [roomModalPatient, setRoomModalPatient] = useState<MonitoredPatientSummary | null>(null)

  const loadAll = useCallback(async () => {
    if (!token) return
    try {
      const [rosterRes, alertsRes] = await Promise.all([
        fetchMonitoredPatients(token),
        fetchRespiratoryAlerts(token),
      ])
      setOverview(rosterRes.overview)
      setPatients(rosterRes.patients)
      setAlerts(alertsRes.alerts)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load respiratory monitoring roster.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  // Real-time Socket.IO subscriptions
  useEffect(() => {
    const unsubs = [
      subscribe('respiratory:reading:new', () => void loadAll()),
      subscribe('respiratory:alert:new', () => void loadAll()),
      subscribe('respiratory:sos:new', () => void loadAll()),
      subscribe('respiratory:alert:updated', () => void loadAll()),
      subscribe('respiratory:simulation:status', () => void loadAll()),
    ]
    return () => unsubs.forEach((u) => u())
  }, [subscribe, loadAll])

  // Fallback polling when real-time connection is interrupted
  useEffect(() => {
    if (connectionState === 'connected') return
    const timer = setInterval(() => {
      void loadAll()
    }, 6000)
    return () => clearInterval(timer)
  }, [connectionState, loadAll])

  async function handleAcknowledge(alertId: string, note?: string) {
    if (!token || !user) return
    const res = await acknowledgeRespiratoryAlert(token, alertId, {
      acknowledgedBy: user.name,
      note,
    })
    setSelectedAlert(res.alert)
    await loadAll()
  }

  async function handleAddNote(alertId: string, note: string, markReviewed: boolean) {
    if (!token || !user) return
    const res = await addAlertResponseNote(token, alertId, {
      author: user.name,
      note,
      markReviewed,
    })
    setSelectedAlert(res.alert)
    await loadAll()
  }

  if (loading) return <LoadingState message="Loading respiratory monitoring center..." />
  if (error) return <ErrorState message={error} onRetry={() => void loadAll()} />

  const activeAlerts = alerts.filter((a) => a.status === 'active')
  const ackedAlerts = alerts.filter((a) => a.status === 'acknowledged')
  const resolvedAlerts = alerts.filter((a) => a.status === 'reviewed')
  const visibleAlerts =
    alertTab === 'new' ? activeAlerts : alertTab === 'acknowledged' ? ackedAlerts : resolvedAlerts

  const runningMap: Record<string, { running: boolean; scenario: string }> = {}
  for (const p of patients) {
    runningMap[p.patientId] = p.simulation
  }

  return (
    <div className="space-y-6">
      <DemoBanner note="Rule-based respiratory alerting & decision-support tool. Demo thresholds and SIMULATED readings are not clinical diagnostic guidance." />

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Medical Staff · Respiratory Distress Alert System
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Patient Respiratory Monitoring &amp; Triage
          </h1>
          <p className="text-sm text-slate-600">
            Monitor simulated device readings, patient symptom reports, and real-time SOS alerts.
          </p>
        </div>

        <Button
          type="button"
          variant={showSimulator ? 'default' : 'outline'}
          onClick={() => setShowSimulator((v) => !v)}
        >
          <SlidersHorizontal className="h-4 w-4" />
          {showSimulator ? 'Hide Simulation Console' : 'Demo Sensor Simulator'}
        </Button>
      </div>

      {showSimulator && (
        <SimulationControlPanel runningMap={runningMap} onActionComplete={() => void loadAll()} />
      )}

      {/* Overview KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Monitored Patients"
          value={overview.totalMonitored}
          subtitle="Active monitoring profiles"
          icon={Users}
          tone="teal"
        />
        <StatCard
          title="Attention Required"
          value={overview.attentionRequired}
          subtitle="Staff review requested"
          icon={Activity}
          tone={overview.attentionRequired > 0 ? 'warning' : 'success'}
        />
        <StatCard
          title="High-Priority Alerts"
          value={overview.highPriorityAlerts}
          subtitle="Active urgent / SOS alerts"
          icon={AlertTriangle}
          tone={overview.highPriorityAlerts > 0 ? 'danger' : 'success'}
        />
        <StatCard
          title="Missing / Outdated"
          value={overview.missingOrStaleCount}
          subtitle="Not marked abnormal automatically"
          icon={Clock}
          tone={overview.missingOrStaleCount > 0 ? 'warning' : 'default'}
        />
      </div>

      {/* Patient Monitoring Table */}
      <Card>
        <CardHeader>
          <CardTitle>Patient Monitoring List</CardTitle>
          <CardDescription>
            Click a patient name to open full parameter trends, or click a room badge for room details.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Room</TableHead>
                <TableHead>SpO₂</TableHead>
                <TableHead>Heart Rate</TableHead>
                <TableHead>Respiratory Rate</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.map((p) => {
                const spo2 = p.latestReadings.spo2
                const hr = p.latestReadings.heart_rate
                const rr = p.latestReadings.respiratory_rate
                return (
                  <TableRow key={p.patientId}>
                    <TableCell>
                      <Link
                        to={`/staff/respiratory-monitoring/${p.patientId}`}
                        className="group inline-flex items-center gap-1.5 font-semibold text-slate-900 hover:text-teal-700"
                      >
                        <span>{p.patientName}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-teal-700" />
                      </Link>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span>{p.patientCode}</span>
                        {p.simulation.running && (
                          <Badge variant="info" className="px-1.5 py-0 text-[10px]">
                            SIM STREAM
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setRoomModalPatient(p)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-800 cursor-pointer"
                      >
                        <BedDouble className="h-3.5 w-3.5" />
                        {p.assignedRoom.roomNumber}
                      </button>
                    </TableCell>
                    <TableCell>
                      {spo2 ? (
                        <div>
                          <span className="font-semibold text-slate-900">{spo2.value} %</span>
                          <p className="text-[10px] text-slate-400">
                            {spo2.simulated ? 'SIMULATED · ' : ''}
                            {new Date(spo2.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Missing</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {hr ? (
                        <div>
                          <span className="font-semibold text-slate-900">{hr.value} bpm</span>
                          <p className="text-[10px] text-slate-400">
                            {new Date(hr.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Not recorded</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {rr ? (
                        <div>
                          <span className="font-semibold text-slate-900">{rr.value} /min</span>
                          <p className="text-[10px] text-slate-400">
                            {new Date(rr.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Not recorded</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={p.monitoringStatus} />
                        {p.isMissingOrStale && <StatusBadge status="stale" />}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Active Alerts & Auditable Alert History */}
      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4.5 w-4.5 text-rose-600" />
              Respiratory &amp; SOS Alerts
            </CardTitle>
            <CardDescription>
              Alerts remain in auditable history even after subsequent readings normalize.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={alertTab === 'new' ? 'default' : 'outline'}
              onClick={() => setAlertTab('new')}
            >
              New Alerts ({activeAlerts.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={alertTab === 'acknowledged' ? 'default' : 'outline'}
              onClick={() => setAlertTab('acknowledged')}
            >
              Acknowledged ({ackedAlerts.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={alertTab === 'resolved' ? 'default' : 'outline'}
              onClick={() => setAlertTab('resolved')}
            >
              Resolved ({resolvedAlerts.length})
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {visibleAlerts.length === 0 ? (
            <EmptyState
              title={
                alertTab === 'new'
                  ? 'No new unacknowledged alerts'
                  : alertTab === 'acknowledged'
                    ? 'No alerts awaiting resolution'
                    : 'No resolved alerts in history'
              }
              description="Alert state transitions appear automatically here without duplicates."
            />
          ) : (
            visibleAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={alert.priority} />
                    <StatusBadge
                      status={alert.status}
                      label={
                        alert.status === 'active'
                          ? 'New / Unresolved'
                          : alert.status === 'acknowledged'
                            ? 'Acknowledged'
                            : 'Resolved'
                      }
                    />
                    <Link
                      to={`/staff/respiratory-monitoring/${alert.patientId}`}
                      className="text-sm font-semibold text-slate-900 hover:text-teal-700 hover:underline"
                    >
                      {alert.patientName} ({alert.patientCode})
                    </Link>
                    <span className="text-xs text-slate-500">· Room {alert.roomNumber}</span>
                  </div>
                  <p className="text-xs font-medium text-slate-800">{alert.triggeringReason}</p>
                  <p className="text-[11px] text-slate-500">
                    Rule: {alert.configuredRule} · Generated {new Date(alert.createdAt).toLocaleString()}
                    {alert.acknowledgedBy ? ` · Ack by ${alert.acknowledgedBy}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedAlert(alert)}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Inspect
                  </Button>
                  {alert.status === 'active' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleAcknowledge(alert.id)}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Acknowledge
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <AlertDetailDialog
        alert={selectedAlert}
        open={Boolean(selectedAlert)}
        onOpenChange={(open) => !open && setSelectedAlert(null)}
        canRespond
        onAcknowledge={handleAcknowledge}
        onAddNote={handleAddNote}
      />

      {roomModalPatient && (
        <RoomDetailDialog
          open={Boolean(roomModalPatient)}
          onOpenChange={(open) => !open && setRoomModalPatient(null)}
          patientName={roomModalPatient.patientName}
          patientCode={roomModalPatient.patientCode}
          departmentName={roomModalPatient.departmentName}
          room={roomModalPatient.assignedRoom}
        />
      )}
    </div>
  )
}
