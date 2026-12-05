import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Compass, DoorOpen, Flame, ShieldAlert } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useSocket } from '@/context/SocketContext'
import {
  acknowledgeEmergencyIncident,
  fetchEmergencyAlerts,
  fetchEmergencyExits,
  fetchEmergencyIntegrationsContext,
} from '@/services/emergencyService'
import type {
  EmergencyAcknowledgement,
  EmergencyExit,
  EmergencyIncident,
  EmergencyIntegrationContext,
} from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ErrorState, LoadingState, SuccessBanner } from '@/components/common/StateViews'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

function fmtTime(iso: string) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString()
}

export function StaffEmergencyAlertsPage() {
  const { token } = useAuth()
  const { subscribe } = useSocket()

  const [incidents, setIncidents] = useState<EmergencyIncident[]>([])
  const [exits, setExits] = useState<EmergencyExit[]>([])
  const [ctx, setCtx] = useState<EmergencyIntegrationContext | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [ackStatus, setAckStatus] =
    useState<EmergencyAcknowledgement['acknowledgementStatus']>('acknowledged')
  const [ackNotes, setAckNotes] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!token) return
    try {
      const [alRes, exRes, ctxRes] = await Promise.all([
        fetchEmergencyAlerts(token),
        fetchEmergencyExits(token),
        fetchEmergencyIntegrationsContext(token),
      ])
      setIncidents(alRes.incidents)
      setExits(exRes.exits)
      setCtx(ctxRes)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load emergency coordination feed.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    const refresh = () => void loadData()
    const off1 = subscribe('emergency:incident_started', refresh)
    const off2 = subscribe('emergency:alert_acknowledged', refresh)
    const off3 = subscribe('emergency:simulation_status', refresh)
    const off4 = subscribe('emergency:exit_updated', refresh)
    return () => {
      off1()
      off2()
      off3()
      off4()
    }
  }, [subscribe, loadData])

  async function handleAcknowledge(incidentId: string) {
    if (!token) return
    setBusyId(incidentId)
    try {
      await acknowledgeEmergencyIncident(token, incidentId, {
        acknowledgementStatus: ackStatus,
        responseNotes: ackNotes || 'Ward evacuation protocol initiated by staff.',
      })
      setAckNotes('')
      setFeedback('Emergency drill acknowledgement recorded and broadcast to Command Centre.')
      await loadData()
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <LoadingState message="Loading staff emergency alerts & evacuation coordination..." />
  if (error) return <ErrorState message={error} onRetry={() => void loadData()} />

  const activeIncidents = incidents.filter((i) => i.status === 'active' || i.status === 'paused')

  return (
    <div className="min-w-0 w-full space-y-6">
      <DemoBanner note="SIMULATED DRILL COORDINATION: Notifications shown here represent simulated fire evacuation exercises initiated from the CarePulse Emergency Command Centre. Actual external emergency services are never contacted automatically." />

      {feedback && <SuccessBanner message={feedback} />}

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
            Medical Staff · Emergency Response Coordination
          </p>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Simulated Emergency Alerts &amp; Evacuation Routes
          </h1>
          <p className="text-sm text-slate-600">
            Review affected floors, approved evacuation exits, assisted-patient priorities, and record acknowledgement.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/hospital/3d-map">
            <Compass className="h-4 w-4 text-teal-700" />
            Open 3D Hospital Map
          </Link>
        </Button>
      </div>

      {/* Active & Historical Simulated Incidents */}
      <div className="space-y-4">
        {incidents.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-sm text-slate-600">
              No active or historical simulated fire incidents yet. Start a simulation in the Admin Emergency Command Centre to test live alerts here.
            </CardContent>
          </Card>
        ) : (
          incidents.map((inc) => (
            <Card
              key={inc.incidentId}
              className={inc.status === 'active' ? 'border-rose-300 bg-rose-50/20' : undefined}
            >
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Flame className={inc.status === 'active' ? 'h-4.5 w-4.5 text-rose-600' : 'h-4.5 w-4.5 text-slate-500'} />
                    {inc.scenarioName}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant={inc.status === 'active' ? 'destructive' : 'secondary'}>
                      {inc.severityLabel}
                    </Badge>
                    <StatusBadge status={inc.status} />
                  </div>
                </div>
                <CardDescription>
                  Incident ID: {inc.incidentId} · {inc.incidentLocation} ({inc.affectedFloorName}, {inc.affectedDepartment}) · Created {fmtTime(inc.createdAt)}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
                    <p className="font-semibold text-slate-900">Assistance &amp; Respiratory Priorities</p>
                    <p className="text-slate-700">{inc.assistanceSummary}</p>
                    {ctx && (
                      <p className="text-[11px] text-sky-800">
                        {ctx.respiratoryAttentionSummary.attentionPatientsCount} monitored respiratory patient(s) require priority coordination.
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
                    <p className="font-semibold text-slate-900">Approved Exits &amp; Assembly Points</p>
                    {inc.approvedRoutesSummary.length === 0 ? (
                      <p className="text-rose-700 font-semibold">No approved open exits listed — contact emergency lead.</p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                        {inc.approvedRoutesSummary.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Staff Acknowledgement Controls */}
                <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <ShieldAlert className="h-4 w-4 text-teal-700" />
                    Staff Response &amp; Acknowledgement
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <select
                      aria-label="Acknowledgement status"
                      value={ackStatus}
                      onChange={(e) =>
                        setAckStatus(
                          e.target.value as EmergencyAcknowledgement['acknowledgementStatus'],
                        )
                      }
                      className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                    >
                      <option value="acknowledged">Acknowledged</option>
                      <option value="en_route">En Route to Affected Sector</option>
                      <option value="assisting_patients">Assisting Wheelchair / Bedridden Patients</option>
                      <option value="sector_cleared">Sector Cleared</option>
                    </select>
                    <Input
                      value={ackNotes}
                      onChange={(e) => setAckNotes(e.target.value)}
                      placeholder="Optional response note (e.g., Ward 2A oxygen transport underway)..."
                      className="h-9 flex-1 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyId === inc.incidentId}
                      onClick={() => void handleAcknowledge(inc.incidentId)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {busyId === inc.incidentId ? 'Submitting...' : 'Acknowledge Alert'}
                    </Button>
                  </div>

                  {/* Acknowledgement History */}
                  {(inc.acknowledgements || []).length > 0 && (
                    <div className="space-y-1 border-t border-slate-100 pt-2">
                      <p className="text-[11px] font-semibold text-slate-500">Acknowledgement Audit History</p>
                      {(inc.acknowledgements || []).map((ack) => (
                        <div
                          key={ack.ackId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50/70 px-2.5 py-1.5 text-emerald-950"
                        >
                          <span>
                            <strong>{ack.staffName}</strong> · {ack.acknowledgementStatus.replace('_', ' ')} — {ack.responseNotes}
                          </span>
                          <span className="text-[10px] text-emerald-700">{fmtTime(ack.acknowledgedAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Exit Readiness Summary */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <DoorOpen className="h-4.5 w-4.5 text-teal-700" />
            Configured Emergency Exits ({activeIncidents.length} Active Drill)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {exits.map((ex) => (
            <div key={ex.exitId} className="rounded-xl border border-slate-200 p-3 text-xs">
              <div className="flex items-center justify-between">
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
              <p className="mt-1 text-slate-600">{ex.location}</p>
              <p className="mt-0.5 font-medium text-emerald-700">{ex.assemblyPointName}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
