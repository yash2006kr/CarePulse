import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Activity, BedDouble, Clock, SlidersHorizontal } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useNotifications } from '@/context/NotificationContext'
import { useSocket } from '@/context/SocketContext'
import {
  fetchPatientMonitoringDetail,
  postSensorReading,
  submitSymptomReport,
} from '@/services/respiratoryService'
import type { PatientMonitoringDetailResponse } from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState, SuccessBanner } from '@/components/common/StateViews'
import { RoomDetailDialog } from '@/components/respiratory/RoomDetailDialog'
import { SimulationControlPanel } from '@/components/respiratory/SimulationControlPanel'
import { SymptomReportForm } from '@/components/respiratory/SymptomReportForm'
import { TrendChart } from '@/components/respiratory/TrendChart'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'

const OWN_PATIENT_ID = 'pat-1'

export function PatientRespiratoryPage() {
  const { token } = useAuth()
  const { pushNotification } = useNotifications()
  const { connectionState, subscribe } = useSocket()

  const [detail, setDetail] = useState<PatientMonitoringDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [roomOpen, setRoomOpen] = useState(false)
  const [showSim, setShowSim] = useState(true)

  const [pefValue, setPefValue] = useState('')
  const [pefSaved, setPefSaved] = useState<string | null>(null)

  const loadOwnMonitoring = useCallback(async () => {
    if (!token) return
    try {
      const res = await fetchPatientMonitoringDetail(token, OWN_PATIENT_ID)
      setDetail(res)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your health monitoring.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadOwnMonitoring()
  }, [loadOwnMonitoring])

  useEffect(() => {
    const unsubs = [
      subscribe('respiratory:reading:new', () => void loadOwnMonitoring()),
      subscribe('respiratory:alert:new', () => void loadOwnMonitoring()),
      subscribe('respiratory:sos:new', () => void loadOwnMonitoring()),
      subscribe('respiratory:alert:updated', () => void loadOwnMonitoring()),
      subscribe('respiratory:simulation:status', () => void loadOwnMonitoring()),
    ]
    return () => unsubs.forEach((u) => u())
  }, [subscribe, loadOwnMonitoring])

  useEffect(() => {
    if (connectionState === 'connected') return
    const timer = setInterval(() => void loadOwnMonitoring(), 6000)
    return () => clearInterval(timer)
  }, [connectionState, loadOwnMonitoring])

  async function handleSubmitSymptom(payload: {
    symptoms: string[]
    reportedSeverity: 'mild' | 'moderate' | 'severe'
    notes: string
    isSos: boolean
  }) {
    if (!token) return
    await submitSymptomReport(token, {
      patientId: OWN_PATIENT_ID,
      ...payload,
    })
    pushNotification({
      title: payload.isSos ? 'SOS Assistance Dispatched' : 'Symptom Report Submitted',
      description: 'Your medical team has received your update.',
      severity: payload.isSos ? 'critical' : 'warning',
      timestamp: 'Just now',
      roles: ['patient'],
    })
    await loadOwnMonitoring()
  }

  async function handleManualPef(e: FormEvent) {
    e.preventDefault()
    if (!token || !pefValue.trim()) return
    setPefSaved(null)
    await postSensorReading(token, {
      patientId: OWN_PATIENT_ID,
      parameterType: 'pef',
      value: Number(pefValue),
      source: 'Patient Self-Entered Peak Flow',
      simulated: true,
    })
    setPefSaved(`Recorded peak flow reading of ${pefValue} L/min.`)
    setPefValue('')
    await loadOwnMonitoring()
  }

  if (loading) return <LoadingState message="Loading your health monitoring..." />
  if (error || !detail) return <ErrorState message={error || 'Unable to load monitoring.'} onRetry={() => void loadOwnMonitoring()} />

  const { profile, latestReadings, history, alerts, simulation } = detail
  const rules = profile.configuredMonitoringRules
  const pefRef = profile.referenceValues.pefBaselineLpm

  return (
    <div className="space-y-6">
      <DemoBanner note="This portal shows only your own monitoring records. Demo sensor readings are marked SIMULATED and are not clinical advice." />

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              My Health Monitoring · {profile.patientCode}
            </span>
            <StatusBadge status={profile.monitoringStatus} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {profile.patientName}
          </h1>
          <p className="text-sm text-slate-600">
            View your latest respiratory readings, log symptoms, or request immediate help.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setRoomOpen(true)}>
            <BedDouble className="h-4 w-4 text-teal-700" />
            Room {profile.assignedRoom.roomNumber}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setShowSim((v) => !v)}>
            <SlidersHorizontal className="h-4 w-4" />
            {showSim ? 'Hide Demo Simulator' : 'Demo Simulator'}
          </Button>
        </div>
      </div>

      {/* Prominent Symptom Reporting & SOS */}
      <SymptomReportForm onSubmitReport={handleSubmitSymptom} />

      {/* Latest Available Readings Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'SpO₂ Oxygen', reading: latestReadings.spo2, unit: '%' },
          { label: 'Heart Rate', reading: latestReadings.heart_rate, unit: 'bpm' },
          { label: 'Respiratory Rate', reading: latestReadings.respiratory_rate, unit: 'breaths/min' },
          { label: 'Peak Flow (PEF)', reading: latestReadings.pef, unit: 'L/min' },
        ].map((card) => (
          <Card key={card.label}>
            <CardContent className="p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                {card.reading?.simulated && (
                  <Badge variant="info" className="px-1.5 py-0 text-[10px]">
                    SIMULATED
                  </Badge>
                )}
              </div>
              <p className="text-2xl font-bold text-slate-900">
                {card.reading ? `${card.reading.value} ${card.unit}` : 'No reading'}
              </p>
              <p className="flex items-center gap-1 text-[11px] text-slate-500">
                <Clock className="h-3 w-3" />
                {card.reading
                  ? new Date(card.reading.recordedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })
                  : 'Awaiting measurement'}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Historical Measurement Trends */}
      <div className="grid gap-4 md:grid-cols-2">
        <TrendChart
          title="SpO₂ History"
          unit="%"
          readings={history.spo2}
          minDomain={85}
          maxDomain={100}
          thresholdValue={rules.spo2AttentionBelow}
          thresholdLabel={`Demo Target ≥ ${rules.spo2AttentionBelow}%`}
        />
        <TrendChart
          title="Heart Rate History"
          unit="bpm"
          readings={history.heart_rate}
          minDomain={50}
          maxDomain={140}
          accentColor="#0284c7"
        />
        <TrendChart
          title="Respiratory Rate History"
          unit="breaths/min"
          readings={history.respiratory_rate}
          minDomain={10}
          maxDomain={32}
          accentColor="#0f766e"
        />
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4.5 w-4.5 text-teal-700" />
              Log Peak Expiratory Flow (PEF)
            </CardTitle>
            <CardDescription>
              {pefRef
                ? `Your recorded reference value: ${pefRef} L/min`
                : 'Enter a manual peak-flow measurement.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {pefSaved && <SuccessBanner message={pefSaved} />}
            <form onSubmit={(e) => void handleManualPef(e)} className="flex items-end gap-2">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="patient-pef">Peak Flow Reading (L/min)</Label>
                <Input
                  id="patient-pef"
                  type="number"
                  min={50}
                  max={900}
                  placeholder="e.g. 440"
                  value={pefValue}
                  onChange={(e) => setPefValue(e.target.value)}
                  required
                />
              </div>
              <Button type="submit">Log PEF</Button>
            </form>
            {history.pef.length > 0 && (
              <p className="text-xs text-slate-600">
                Latest logged PEF: <strong>{history.pef[history.pef.length - 1].value} L/min</strong>
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Patient Alert & Request Status */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">My Alert &amp; Assistance Request Status</CardTitle>
          <CardDescription>Live acknowledgement status from your care team</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {alerts.length === 0 ? (
            <EmptyState
              title="No active alerts"
              description="Your recent requests and monitoring status are clear."
            />
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={alert.priority} />
                    <StatusBadge status={alert.status} />
                    <span className="text-xs font-semibold text-slate-900">{alert.triggeringReason}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {new Date(alert.createdAt).toLocaleString()}
                    {alert.acknowledgedBy ? ` · Reviewed by ${alert.acknowledgedBy}` : ' · Waiting for nurse review'}
                  </p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {showSim && (
        <SimulationControlPanel
          defaultPatientId={OWN_PATIENT_ID}
          lockPatient
          runningMap={{ [OWN_PATIENT_ID]: simulation }}
          onActionComplete={() => void loadOwnMonitoring()}
        />
      )}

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
