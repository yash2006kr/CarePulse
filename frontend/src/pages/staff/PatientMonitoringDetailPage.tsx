import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  BedDouble,
  Check,
  Clock,
  FileText,
  SlidersHorizontal,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useSocket } from '@/context/SocketContext'
import {
  acknowledgeRespiratoryAlert,
  addAlertResponseNote,
  fetchPatientMonitoringDetail,
  postSensorReading,
} from '@/services/respiratoryService'
import type { PatientMonitoringDetailResponse, RespiratoryAlert } from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState, SuccessBanner } from '@/components/common/StateViews'
import { AlertDetailDialog } from '@/components/respiratory/AlertDetailDialog'
import { RoomDetailDialog } from '@/components/respiratory/RoomDetailDialog'
import { SimulationControlPanel } from '@/components/respiratory/SimulationControlPanel'
import { TrendChart } from '@/components/respiratory/TrendChart'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'

export function PatientMonitoringDetailPage() {
  const { patientId = 'pat-1' } = useParams<{ patientId: string }>()
  const { token, user } = useAuth()
  const { subscribe } = useSocket()

  const [detail, setDetail] = useState<PatientMonitoringDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [roomOpen, setRoomOpen] = useState(false)
  const [selectedAlert, setSelectedAlert] = useState<RespiratoryAlert | null>(null)
  const [showSim, setShowSim] = useState(false)

  const [pefInput, setPefInput] = useState('')
  const [pefSuccess, setPefSuccess] = useState<string | null>(null)

  const loadDetail = useCallback(async () => {
    if (!token) return
    try {
      const res = await fetchPatientMonitoringDetail(token, patientId)
      setDetail(res)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load patient monitoring record.')
    } finally {
      setLoading(false)
    }
  }, [token, patientId])

  useEffect(() => {
    void loadDetail()
  }, [loadDetail])

  useEffect(() => {
    const unsubs = [
      subscribe('respiratory:reading:new', () => void loadDetail()),
      subscribe('respiratory:alert:new', () => void loadDetail()),
      subscribe('respiratory:sos:new', () => void loadDetail()),
      subscribe('respiratory:alert:updated', () => void loadDetail()),
      subscribe('respiratory:simulation:status', () => void loadDetail()),
    ]
    return () => unsubs.forEach((u) => u())
  }, [subscribe, loadDetail])

  async function handleAddPef(e: FormEvent) {
    e.preventDefault()
    if (!token || !pefInput.trim()) return
    setPefSuccess(null)
    await postSensorReading(token, {
      patientId,
      parameterType: 'pef',
      value: Number(pefInput),
      source: 'Manual Peak Flow Entry (Clinician)',
      simulated: true,
    })
    setPefSuccess(`Recorded PEF reading ${pefInput} L/min.`)
    setPefInput('')
    await loadDetail()
  }

  async function handleAcknowledge(alertId: string, note?: string) {
    if (!token || !user) return
    const res = await acknowledgeRespiratoryAlert(token, alertId, {
      acknowledgedBy: user.name,
      note,
    })
    setSelectedAlert(res.alert)
    await loadDetail()
  }

  async function handleAddNote(alertId: string, note: string, markReviewed: boolean) {
    if (!token || !user) return
    const res = await addAlertResponseNote(token, alertId, {
      author: user.name,
      note,
      markReviewed,
    })
    setSelectedAlert(res.alert)
    await loadDetail()
  }

  if (loading) return <LoadingState message="Loading patient respiratory telemetry..." />
  if (error || !detail) return <ErrorState message={error || 'Patient not found.'} onRetry={() => void loadDetail()} />

  const { profile, history, symptoms, alerts, isMissingOrStale, ageMinutes, simulation } = detail
  const rules = profile.configuredMonitoringRules
  const pefRef = profile.referenceValues.pefBaselineLpm

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link to="/staff/respiratory-monitoring">
            <ArrowLeft className="h-3.5 w-3.5" />
            All Monitored Patients
          </Link>
        </Button>

        <Button type="button" size="sm" variant="outline" onClick={() => setShowSim((v) => !v)}>
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {showSim ? 'Hide Simulator' : 'Simulate This Patient'}
        </Button>
      </div>

      <DemoBanner note="Alerting & decision-support preview only. Does not diagnose asthma or respiratory failure or prescribe treatment." />

      {/* Patient Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              {profile.patientCode} · {profile.departmentName}
            </span>
            <StatusBadge status={profile.monitoringStatus} />
            {isMissingOrStale && <StatusBadge status="stale" />}
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {profile.patientName}
          </h1>
          <p className="text-xs text-slate-500">
            Monitoring Profile: {rules.profileName} ·{' '}
            {ageMinutes !== null ? `Last reading ${ageMinutes} min ago` : 'No readings recorded yet'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRoomOpen(true)}
          className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-left hover:border-teal-300 hover:bg-teal-50/50 cursor-pointer"
        >
          <BedDouble className="h-5 w-5 text-teal-700" />
          <div className="text-xs">
            <p className="font-semibold text-slate-900">
              Room {profile.assignedRoom.roomNumber}{' '}
              {profile.assignedRoom.bedNumber ? `(${profile.assignedRoom.bedNumber})` : ''}
            </p>
            <p className="text-slate-500">{profile.assignedRoom.floor} · Click for details</p>
          </div>
        </button>
      </div>

      {showSim && (
        <SimulationControlPanel
          defaultPatientId={patientId}
          lockPatient
          runningMap={{ [patientId]: simulation }}
          onActionComplete={() => void loadDetail()}
        />
      )}

      {isMissingOrStale && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
          <Clock className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            <strong>Missing or Outdated Readings:</strong> Latest reading is older than{' '}
            {rules.staleReadingMinutes} minutes (or unavailable). Missing data is flagged for device
            check, not classified as an abnormal physiological value.
          </span>
        </div>
      )}

      {/* 4 Parameter Trend Charts */}
      <div className="grid gap-4 md:grid-cols-2">
        <TrendChart
          title="SpO₂ – Blood Oxygen Saturation"
          unit="%"
          readings={history.spo2}
          minDomain={84}
          maxDomain={100}
          thresholdValue={rules.spo2AttentionBelow}
          thresholdLabel={`Demo Limit < ${rules.spo2AttentionBelow}%`}
          accentColor="#0d9488"
        />
        <TrendChart
          title="Heart Rate"
          unit="bpm"
          readings={history.heart_rate}
          minDomain={45}
          maxDomain={145}
          thresholdValue={rules.hrAttentionAbove}
          thresholdLabel={`Demo Limit > ${rules.hrAttentionAbove}`}
          accentColor="#0284c7"
        />
        <TrendChart
          title="Respiratory Rate"
          unit="breaths/min"
          readings={history.respiratory_rate}
          minDomain={10}
          maxDomain={34}
          thresholdValue={rules.rrAttentionAbove}
          thresholdLabel={`Demo Limit > ${rules.rrAttentionAbove}`}
          accentColor="#0f766e"
        />
        <TrendChart
          title="Peak Expiratory Flow (PEF)"
          unit="L/min"
          readings={history.pef}
          minDomain={180}
          maxDomain={600}
          thresholdValue={
            pefRef ? Math.round(pefRef * (1 - rules.pefDropPercentAttention / 100)) : null
          }
          thresholdLabel={pefRef ? `Ref ${pefRef} (-${rules.pefDropPercentAttention}%)` : undefined}
          accentColor="#0369a1"
          emptyMessage="PEF not recorded for this patient. Enter a manual or simulated PEF below if configured."
        />
      </div>

      {/* Manual PEF & Configured Rules */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Record Peak Expiratory Flow (PEF)</CardTitle>
            <CardDescription>
              {pefRef
                ? `Clinician-recorded personal reference: ${pefRef} L/min`
                : 'No personal PEF baseline configured yet.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {pefSuccess && <SuccessBanner message={pefSuccess} />}
            <form onSubmit={(e) => void handleAddPef(e)} className="flex items-end gap-2.5">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="staff-pef">PEF Value (L/min)</Label>
                <Input
                  id="staff-pef"
                  type="number"
                  min={50}
                  max={900}
                  placeholder="e.g. 420"
                  value={pefInput}
                  onChange={(e) => setPefInput(e.target.value)}
                  required
                />
              </div>
              <Button type="submit">Record PEF</Button>
            </form>
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-800">Configured Demo Alert Rules</p>
              <p>
                SpO₂: Attention &lt; {rules.spo2AttentionBelow}% · High Priority &lt;{' '}
                {rules.spo2HighPriorityBelow}%
              </p>
              <p>
                Respiratory Rate: Attention &gt; {rules.rrAttentionAbove}/min · High Priority &gt;{' '}
                {rules.rrHighPriorityAbove}/min
              </p>
              <p>
                Heart Rate: {rules.hrAttentionBelow}–{rules.hrAttentionAbove} bpm (High Priority &gt;{' '}
                {rules.hrHighPriorityAbove})
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Patient-Reported Symptoms (Distinct from device readings) */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Patient-Reported Symptoms</CardTitle>
              <Badge variant="secondary">Patient Self-Report</Badge>
            </div>
            <CardDescription>
              Reported directly by the patient, kept separate from simulated device measurements.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {symptoms.length === 0 ? (
              <EmptyState
                title="No symptom reports submitted"
                description="Breathing difficulty reports or SOS requests submitted by the patient appear here."
              />
            ) : (
              symptoms.map((sym) => (
                <div
                  key={sym.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {sym.isSos && <Badge variant="destructive">SOS REQUEST</Badge>}
                      <StatusBadge
                        status={sym.reportedSeverity === 'severe' ? 'high_priority' : 'attention'}
                        label={`Severity: ${sym.reportedSeverity}`}
                      />
                    </div>
                    <span className="text-slate-400">
                      {new Date(sym.reportedAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-900">{sym.symptoms.join(', ')}</p>
                  {sym.notes && <p className="text-slate-600">{sym.notes}</p>}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Patient Alert History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="h-4.5 w-4.5 text-rose-600" />
            Patient Alert Audit History
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {alerts.length === 0 ? (
            <EmptyState title="No alerts recorded for this patient" />
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={alert.priority} />
                    <StatusBadge status={alert.status} />
                    <span className="text-xs font-semibold text-slate-900">{alert.triggeringReason}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {alert.recordedValue ? `Value: ${alert.recordedValue} · ` : ''}
                    {alert.configuredRule} · {new Date(alert.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button type="button" size="sm" variant="outline" onClick={() => setSelectedAlert(alert)}>
                    <FileText className="h-3.5 w-3.5" />
                    Details
                  </Button>
                  {alert.status === 'active' && (
                    <Button type="button" size="sm" onClick={() => void handleAcknowledge(alert.id)}>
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

      <RoomDetailDialog
        open={roomOpen}
        onOpenChange={setRoomOpen}
        patientName={profile.patientName}
        patientCode={profile.patientCode}
        departmentName={profile.departmentName}
        room={profile.assignedRoom}
      />
    </div>
  )
}
