import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  Building2,
  CheckCircle2,
  DoorOpen,
  Flame,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useSocket } from '@/context/SocketContext'
import Sim3D from '@/sim3d/Sim3D'
import type { HudState } from '@/sim3d/engine'
import {
  fetchEmergencyAlerts,
  fetchEmergencyExits,
  fetchEmergencyIntegrationsContext,
  fetchEmergencyScenarios,
  resetScenario,
  startScenario,
  updateEmergencyExitStatus,
} from '@/services/emergencyService'
import type {
  EmergencyExit,
  EmergencyIncident,
  EmergencyIntegrationContext,
  HospitalEvacuationScenario,
} from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ErrorState, LoadingState, SuccessBanner } from '@/components/common/StateViews'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/utils/cn'

export function AdminEmergencySimulatorPage({ mode = 'simulation' }: { mode?: 'command' | 'simulation' }) {
  const navigate = useNavigate()
  const { token } = useAuth()
  const { subscribe } = useSocket()

  const [exits, setExits] = useState<EmergencyExit[]>([])
  const [scenarios, setScenarios] = useState<HospitalEvacuationScenario[]>([])
  const [incidents, setIncidents] = useState<EmergencyIncident[]>([])
  const [integrationCtx, setIntegrationCtx] = useState<EmergencyIntegrationContext | null>(null)
  const [loading, setLoading] = useState(mode === 'command')
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const handleSimPhaseChange = useCallback(
    (phase: HudState['phase']) => {
      if (!token) return
      if (phase === 'alarm') {
        void startScenario(token, 'SCN-PHARM-01').catch(() => null)
      } else if (phase === 'briefing') {
        void resetScenario(token, 'SCN-PHARM-01').catch(() => null)
      }
    },
    [token],
  )

  const loadCommandData = useCallback(async () => {
    if (!token) return
    try {
      const [exRes, scnRes, alRes, ctxRes] = await Promise.all([
        fetchEmergencyExits(token),
        fetchEmergencyScenarios(token),
        fetchEmergencyAlerts(token),
        fetchEmergencyIntegrationsContext(token),
      ])
      setExits(exRes.exits)
      setScenarios(scnRes.scenarios)
      setIncidents(alRes.incidents)
      setIntegrationCtx(ctxRes)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Emergency Command Centre.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    if (mode === 'command') {
      void loadCommandData()
    }
  }, [mode, loadCommandData])

  useEffect(() => {
    if (mode !== 'command') return
    const off1 = subscribe('emergency:incident_started', () => void loadCommandData())
    const off2 = subscribe('emergency:alert_acknowledged', () => void loadCommandData())
    const off3 = subscribe('emergency:exit_updated', () => void loadCommandData())
    return () => {
      off1()
      off2()
      off3()
    }
  }, [mode, subscribe, loadCommandData])

  if (mode === 'simulation') {
    return (
      <div className="min-w-0 w-full -m-1 sm:-m-2">
        <Sim3D onBack={() => navigate('/admin/dashboard')} onPhaseChange={handleSimPhaseChange} />
      </div>
    )
  }

  async function handleExitStatus(exitId: string, status: EmergencyExit['availabilityStatus']) {
    if (!token) return
    await updateEmergencyExitStatus(token, exitId, { availabilityStatus: status })
    setFeedback(`Updated exit ${exitId} to ${status}.`)
    await loadCommandData()
  }

  if (loading) return <LoadingState message="Loading Emergency Command Centre..." />
  if (error) return <ErrorState message={error} onRetry={() => void loadCommandData()} />

  const activeIncidents = incidents.filter((i) => i.status === 'active')
  const openExitsCount = exits.filter((e) => e.availabilityStatus === 'available').length

  return (
    <div className="min-w-0 w-full max-w-full space-y-5 overflow-x-hidden">
      <DemoBanner note="Emergency Command Centre — Integrates the Nikaas Teaching Block 3D Evacuation Engine, staff alert acknowledgements, Part 3 Crowd Density, and Part 4 Visitor/Patient Location Context." />

      {feedback && <SuccessBanner message={feedback} />}

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
            Hospital Administration · Emergency Command Centre
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Emergency Evacuation Coordination &amp; Readiness
          </h1>
          <p className="text-sm text-slate-600">
            Monitor simulated evacuation alerts, staff acknowledgements, exit statuses, and launch the 3D Teaching Block Simulator.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/admin/emergency-simulation">
            <Flame className="h-4 w-4" />
            Launch 3D Teaching Block Simulator
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Drill Alerts"
          value={activeIncidents.length}
          subtitle={`${incidents.length} total recorded incident(s)`}
          icon={Flame}
          tone={activeIncidents.length > 0 ? 'danger' : 'teal'}
        />
        <StatCard
          title="Simulation Model"
          value="Block C · 3 Storeys"
          subtitle="Nikaas Teaching Block 3D + Part 4 Graph"
          icon={Building2}
          tone="teal"
        />
        <StatCard
          title="Prepared Scenarios"
          value={scenarios.length}
          subtitle="Fire, earthquake, collapse & drill"
          icon={Users}
          tone="default"
        />
        <StatCard
          title="Emergency Exits"
          value={`${openExitsCount} / ${exits.length} Open`}
          subtitle={`${exits.length - openExitsCount} restricted / blocked`}
          icon={DoorOpen}
          tone={openExitsCount > 0 ? 'success' : 'warning'}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4.5 w-4.5 text-teal-700" />
              Emergency Alerts &amp; Staff Acknowledgements
            </CardTitle>
            <CardDescription>Real-time acknowledgement audit synced from Staff Dashboard</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {incidents.length === 0 ? (
              <p className="text-slate-500">
                No emergency drill incidents yet. Launch the 3D Teaching Block simulator to start a drill and broadcast alerts to medical staff.
              </p>
            ) : (
              incidents.slice(0, 6).map((inc) => (
                <div key={inc.incidentId} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{inc.scenarioName}</span>
                    <StatusBadge status={inc.status} />
                  </div>
                  <p className="text-slate-600">
                    {inc.incidentLocation} · {inc.affectedFloorName}
                  </p>
                  {(inc.acknowledgements || []).length > 0 ? (
                    (inc.acknowledgements || []).map((ack) => (
                      <p key={ack.ackId} className="rounded bg-emerald-50 px-2.5 py-1 text-[11px] text-emerald-900">
                        ✓ {ack.staffName}: {ack.acknowledgementStatus.replace('_', ' ')} — &ldquo;{ack.responseNotes}&rdquo;
                      </p>
                    ))
                  ) : (
                    <p className="text-[11px] text-amber-700">Awaiting staff acknowledgement...</p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4.5 w-4.5 text-emerald-700" />
              Configured Emergency Exits &amp; Assembly Points
            </CardTitle>
            <CardDescription>Manage exit availability &amp; muster points across the campus</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {exits.map((ex) => (
              <div key={ex.exitId} className="rounded-xl border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{ex.exitName}</span>
                  <Badge
                    variant={
                      ex.availabilityStatus === 'available'
                        ? 'success'
                        : ex.availabilityStatus === 'restricted'
                          ? 'warning'
                          : 'destructive'
                    }
                  >
                    {ex.availabilityStatus}
                  </Badge>
                </div>
                <p className="text-slate-600">{ex.location} → {ex.assemblyPointName}</p>
                <div className="flex gap-1.5">
                  {(['available', 'restricted', 'blocked'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => void handleExitStatus(ex.exitId, st)}
                      className={cn(
                        'flex-1 rounded border py-1 text-[11px] font-medium capitalize cursor-pointer',
                        ex.availabilityStatus === st
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                      )}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {integrationCtx && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Users className="h-4 w-4 text-teal-700" />
                Part 3 Crowd Occupancy by Floor
              </CardTitle>
              <CardDescription className="text-xs">
                A low reported crowd count never guarantees an evacuation route is fire-safe.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2 text-xs">
              {integrationCtx.crowdByFloor.map((c) => (
                <div key={c.floorId} className="rounded-lg border border-slate-200/80 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{c.floorName}</span>
                    <Badge variant={c.isStale ? 'warning' : 'secondary'}>
                      {c.isStale ? 'Stale' : 'Recent'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-slate-700">Reported Count: {c.totalReportedCrowd}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Activity className="h-4 w-4 text-sky-700" />
                Part 2 Respiratory &amp; Part 4 Location Context
              </CardTitle>
              <CardDescription className="text-xs">
                QR checkpoints show last-known scan timestamps only — not continuous tracking.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50/70 p-2.5 text-sky-900">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>
                  {integrationCtx.respiratoryAttentionSummary.note} ({integrationCtx.respiratoryAttentionSummary.attentionPatientsCount} patient(s) monitored)
                </span>
              </div>
              {integrationCtx.visitorLocations.slice(0, 4).map((vl) => (
                <div key={vl.shareId} className="flex items-center justify-between rounded-lg border border-slate-200 p-2">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {vl.passLabel} · Assigned Rm {vl.assignedRoomNumber}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {vl.lastCheckpointLabel ? `Last QR Scan: ${vl.lastCheckpointLabel}` : 'No QR checkpoint scanned yet'}
                    </p>
                  </div>
                  <Badge variant={vl.isStale ? 'warning' : 'success'}>
                    {vl.isStale ? 'Stale' : 'Current'}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
