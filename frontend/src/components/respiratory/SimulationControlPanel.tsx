import { useState } from 'react'
import { AlertTriangle, Play, RotateCcw, ShieldAlert, Square, Wrench } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import {
  postSensorReading,
  startSimulation,
  stopSimulation,
  triggerSimulationScenario,
} from '@/services/respiratoryService'
import type { RespiratoryParameterType, SimulationScenario } from '@/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { SuccessBanner } from '@/components/common/StateViews'

const DEMO_PATIENT_OPTIONS = [
  { id: 'pat-1', label: 'Aarav Sharma (PT-2048 · Room 204)' },
  { id: 'pat-2', label: 'Nandini Deshmukh (PT-2053 · Room 208)' },
  { id: 'pat-3', label: 'Raghavendra Bhat (PT-2061 · Room 301)' },
  { id: 'pat-4', label: 'Sana Khan (PT-2074 · OPD-12)' },
  { id: 'pat-5', label: 'Harishankar Gowda (PT-2080 · Room 105)' },
]

interface SimulationControlPanelProps {
  defaultPatientId?: string
  lockPatient?: boolean
  runningMap?: Record<string, { running: boolean; scenario: string }>
  onActionComplete?: () => void
}

export function SimulationControlPanel({
  defaultPatientId = 'pat-1',
  lockPatient = false,
  runningMap = {},
  onActionComplete,
}: SimulationControlPanelProps) {
  const { token } = useAuth()
  const [patientId, setPatientId] = useState(defaultPatientId)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [manualParam, setManualParam] = useState<RespiratoryParameterType>('spo2')
  const [manualValue, setManualValue] = useState('96')

  const isRunning = Boolean(runningMap[patientId]?.running)

  async function runScenario(scenario: SimulationScenario) {
    if (!token) return
    setBusy(true)
    setError(null)
    setFeedback(null)
    try {
      await triggerSimulationScenario(token, patientId, scenario)
      if (scenario === 'reset') {
        setFeedback('All simulated sensors and demo alert baselines reset cleanly.')
      } else if (scenario === 'normal') {
        setFeedback(`Started Scenario 1 (Normal SIMULATED monitoring) for ${patientId}.`)
      } else if (scenario === 'concerning_trend') {
        setFeedback(`Started Scenario 2 (Concerning respiratory trend) for ${patientId}.`)
      } else if (scenario === 'patient_sos') {
        setFeedback(`Triggered Scenario 3 (Simulated breathing difficulty & SOS alert) for ${patientId}.`)
      }
      onActionComplete?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation request failed.')
    } finally {
      setBusy(false)
    }
  }

  async function handleToggleStream() {
    if (!token) return
    setBusy(true)
    setError(null)
    try {
      if (isRunning) {
        await stopSimulation(token, patientId)
        setFeedback(`Stopped simulated sensor stream for ${patientId}.`)
      } else {
        await startSimulation(token, patientId, 'normal')
        setFeedback(`Started simulated sensor stream for ${patientId}.`)
      }
      onActionComplete?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to toggle simulation.')
    } finally {
      setBusy(false)
    }
  }

  async function handleManualReading() {
    if (!token) return
    setBusy(true)
    setError(null)
    setFeedback(null)
    try {
      await postSensorReading(token, {
        patientId,
        parameterType: manualParam,
        value: Number(manualValue),
        source: `Manual Demo Simulator (${manualParam})`,
        simulated: true,
      })
      setFeedback(`Injected SIMULATED ${manualParam} = ${manualValue} for ${patientId}.`)
      onActionComplete?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid simulated value.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="border-sky-200/90 bg-sky-50/30">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wrench className="h-4.5 w-4.5 text-sky-700" />
            <CardTitle className="text-base">Simulated Sensor Data Generator (Demo)</CardTitle>
          </div>
          <Badge variant="info">ALL READINGS MARKED SIMULATED</Badge>
        </div>
        <CardDescription>
          Controlled, repeatable scenarios demonstrating normal telemetry, rule-based respiratory
          alerts, and patient SOS escalation without physical hardware.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {feedback && <SuccessBanner message={feedback} />}
        {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

        <div className="grid gap-3 md:grid-cols-12 md:items-end">
          {!lockPatient && (
            <div className="space-y-1.5 md:col-span-5">
              <Label htmlFor="sim-patient-select">Select Sample Patient</Label>
              <select
                id="sim-patient-select"
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                {DEMO_PATIENT_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={`flex flex-wrap gap-2 ${lockPatient ? 'md:col-span-12' : 'md:col-span-7'}`}>
            <Button
              type="button"
              size="sm"
              variant={isRunning ? 'destructive' : 'default'}
              disabled={busy}
              onClick={() => void handleToggleStream()}
            >
              {isRunning ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isRunning ? 'Stop Simulation' : 'Start Normal Stream'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void runScenario('normal')}
            >
              Scenario 1: Normal
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              className="border-amber-300 text-amber-800 hover:bg-amber-50"
              onClick={() => void runScenario('concerning_trend')}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Scenario 2: Concerning Trend
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              className="border-rose-300 text-rose-700 hover:bg-rose-50"
              onClick={() => void runScenario('patient_sos')}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Scenario 3: Breathing SOS
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => void runScenario('reset')}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </Button>
          </div>
        </div>

        {/* Manual simulated parameter injection */}
        <div className="flex flex-wrap items-end gap-3 border-t border-slate-200/80 pt-3">
          <div className="space-y-1">
            <Label htmlFor="manual-param" className="text-xs">
              Single Simulated Reading
            </Label>
            <select
              id="manual-param"
              value={manualParam}
              onChange={(e) => {
                const next = e.target.value as RespiratoryParameterType
                setManualParam(next)
                setManualValue(
                  next === 'spo2' ? '92' : next === 'heart_rate' ? '115' : next === 'respiratory_rate' ? '26' : '320',
                )
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
            >
              <option value="spo2">SpO₂ (%)</option>
              <option value="heart_rate">Heart Rate (bpm)</option>
              <option value="respiratory_rate">Respiratory Rate (breaths/min)</option>
              <option value="pef">Peak Flow PEF (L/min)</option>
            </select>
          </div>
          <div className="w-28 space-y-1">
            <Label htmlFor="manual-val" className="text-xs">
              Value
            </Label>
            <Input
              id="manual-val"
              type="number"
              value={manualValue}
              onChange={(e) => setManualValue(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void handleManualReading()}>
            Send Simulated Reading
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
