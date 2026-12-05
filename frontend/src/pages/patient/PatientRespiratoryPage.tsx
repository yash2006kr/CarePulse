import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, AlertTriangle, CheckCircle2, HeartPulse, Play, Square, Wind } from 'lucide-react'
import { StatusBadge } from '@/components/common/StatusBadge'
import { TrendChart } from '@/components/respiratory/TrendChart'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/context/AuthContext'
import { useNotifications } from '@/context/NotificationContext'
import { useSocket } from '@/context/SocketContext'
import { getPatientAlertUiStrings, localizeAlertReason } from '@/utils/alertTranslations'
import {
  fetchPatientMonitoringDetail,
  startSimulation,
  stopSimulation,
} from '@/services/respiratoryService'
import type {
  PatientMonitoringDetailResponse,
  RespiratoryAlert,
  RespiratoryParameterType,
  RespiratoryReading,
} from '@/types'
import { cn } from '@/utils/cn'

const PARAM_TABS: {
  key: RespiratoryParameterType
  label: string
  unit: string
  minDomain: number
  maxDomain: number
  accentColor: string
}[] = [
  { key: 'spo2', label: 'SpO₂', unit: '%', minDomain: 84, maxDomain: 100, accentColor: '#0d9488' },
  { key: 'heart_rate', label: 'Heart Rate', unit: 'bpm', minDomain: 50, maxDomain: 145, accentColor: '#0284c7' },
  {
    key: 'respiratory_rate',
    label: 'Respiratory Rate',
    unit: 'breaths/min',
    minDomain: 10,
    maxDomain: 34,
    accentColor: '#0f766e',
  },
  { key: 'pef', label: 'PEF', unit: 'L/min', minDomain: 240, maxDomain: 520, accentColor: '#1d4ed8' },
]

function getVitalStatus(
  param: RespiratoryParameterType,
  value: number | null,
  profile: PatientMonitoringDetailResponse['profile'],
): 'normal' | 'attention' | 'high_priority' {
  if (value === null) return 'normal'
  const rules = profile.configuredMonitoringRules
  if (param === 'spo2') {
    if (value < rules.spo2HighPriorityBelow) return 'high_priority'
    if (value < rules.spo2AttentionBelow) return 'attention'
    return 'normal'
  }
  if (param === 'heart_rate') {
    if (value > rules.hrHighPriorityAbove) return 'high_priority'
    if (value > rules.hrAttentionAbove || value < rules.hrAttentionBelow) return 'attention'
    return 'normal'
  }
  if (param === 'respiratory_rate') {
    if (value > rules.rrHighPriorityAbove) return 'high_priority'
    if (value > rules.rrAttentionAbove) return 'attention'
    return 'normal'
  }
  const base = profile.referenceValues.pefBaselineLpm
  if (base) {
    const dropPct = ((base - value) / base) * 100
    if (dropPct >= 35) return 'high_priority'
    if (dropPct >= rules.pefDropPercentAttention) return 'attention'
  }
  return 'normal'
}

function getTrendArrow(series: RespiratoryReading[]): string {
  if (series.length < 2) return '→ Stable'
  const prev = series[series.length - 2].value
  const curr = series[series.length - 1].value
  const diff = curr - prev
  if (Math.abs(diff) < 0.5) return '→ Steady'
  return diff > 0 ? `↑ +${Number(diff.toFixed(1))}` : `↓ ${Number(diff.toFixed(1))}`
}

export function PatientRespiratoryPage() {
  const { user, token } = useAuth()
  const patientSelfId = user?.linkedPatientId || (user?.isDemo ? 'pat-1' : '')
  const { preferredAlertLanguage } = useNotifications()
  const { subscribe } = useSocket()
  const alertStrings = getPatientAlertUiStrings(preferredAlertLanguage)

  const [detail, setDetail] = useState<PatientMonitoringDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [unassigned, setUnassigned] = useState(false)
  const [simPending, setSimPending] = useState(false)
  const [simStageLabel, setSimStageLabel] = useState<string | null>(null)
  const [activeChartParam, setActiveChartParam] = useState<RespiratoryParameterType>('spo2')

  const loadDetail = useCallback(async () => {
    if (!token) return
    if (!patientSelfId) {
      setUnassigned(true)
      setLoading(false)
      return
    }
    try {
      const res = await fetchPatientMonitoringDetail(token, patientSelfId)
      setDetail(res)
      setUnassigned(false)
      setError(null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load respiratory monitoring.'
      if (msg.toLowerCase().includes('not found') || msg.includes('404')) {
        setUnassigned(true)
        setError(null)
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }, [token, patientSelfId])

  useEffect(() => {
    void loadDetail()
  }, [loadDetail])

  useEffect(() => {
    const unsubReading = subscribe<{ patientId: string; reading: RespiratoryReading; monitoringStatus: string }>(
      'respiratory:reading:new',
      (payload) => {
        if (!patientSelfId || payload.patientId !== patientSelfId) return
        setDetail((prev) => {
          if (!prev) return prev
          const param = payload.reading.parameterType
          const existingSeries = prev.history[param] || []
          const nextSeries = [...existingSeries.slice(-19), payload.reading]
          return {
            ...prev,
            profile: {
              ...prev.profile,
              monitoringStatus: payload.monitoringStatus as PatientMonitoringDetailResponse['profile']['monitoringStatus'],
            },
            latestReadings: { ...prev.latestReadings, [param]: payload.reading },
            history: { ...prev.history, [param]: nextSeries },
          }
        })
      },
    )

    const upsertAlert = (payload: { alert: RespiratoryAlert; monitoringStatus: string }) => {
      if (!patientSelfId || payload.alert.patientId !== patientSelfId) return
      setDetail((prev) => {
        if (!prev) return prev
        const filtered = prev.alerts.filter((a) => a.id !== payload.alert.id)
        return {
          ...prev,
          profile: {
            ...prev.profile,
            monitoringStatus: payload.monitoringStatus as PatientMonitoringDetailResponse['profile']['monitoringStatus'],
          },
          alerts: [payload.alert, ...filtered],
        }
      })
    }

    const unsubAlertNew = subscribe<{ alert: RespiratoryAlert; monitoringStatus: string }>(
      'respiratory:alert:new',
      upsertAlert,
    )
    const unsubAlertUpdated = subscribe<{ alert: RespiratoryAlert; monitoringStatus: string }>(
      'respiratory:alert:updated',
      upsertAlert,
    )
    const unsubSim = subscribe<{ patientId: string; running: boolean; stage?: string }>(
      'respiratory:simulation:status',
      (payload) => {
        if (!patientSelfId || payload.patientId !== patientSelfId) return
        if (!payload.running) {
          setSimStageLabel(null)
        } else if (payload.stage) {
          setSimStageLabel(
            payload.stage === 'critical'
              ? 'Stage 3 · Critical Distress'
              : payload.stage === 'attention'
                ? 'Stage 2 · Early Warning'
                : 'Stage 1 · Normal Baseline',
          )
        }
        setDetail((prev) =>
          prev ? { ...prev, simulation: { ...prev.simulation, running: payload.running } } : prev,
        )
      },
    )

    return () => {
      unsubReading()
      unsubAlertNew()
      unsubAlertUpdated()
      unsubSim()
    }
  }, [subscribe, patientSelfId])

  const handleToggleSimulation = async () => {
    if (!token || !detail || !patientSelfId) return
    setSimPending(true)
    setError(null)
    try {
      if (detail.simulation.running) {
        await stopSimulation(token, patientSelfId)
        setSimStageLabel(null)
      } else {
        setSimStageLabel('Stage 1 · Normal Baseline')
        await startSimulation(token, patientSelfId, 'auto_episode')
      }
      await loadDetail()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to toggle respiratory simulation.')
    } finally {
      setSimPending(false)
    }
  }

  const activeEpisodeAlert = useMemo(() => {
    if (!detail) return null
    return (
      detail.alerts.find((a) => a.status === 'active' || a.status === 'acknowledged') ||
      detail.alerts[0] ||
      null
    )
  }, [detail])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl bg-white border border-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="h-28 animate-pulse rounded-xl bg-white border border-slate-200" />
          <div className="h-28 animate-pulse rounded-xl bg-white border border-slate-200" />
          <div className="h-28 animate-pulse rounded-xl bg-white border border-slate-200" />
          <div className="h-28 animate-pulse rounded-xl bg-white border border-slate-200" />
        </div>
      </div>
    )
  }

  if (unassigned) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 border border-teal-200 text-teal-700">
            <Activity className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">
            Respiratory Monitoring Not Configured Yet
          </h2>
          <p className="mx-auto max-w-md text-sm text-slate-600">
            Your bedside respiratory monitoring profile has not been assigned yet. Once a clinician or hospital administrator verifies your account and assigns a care team, live respiratory telemetry will appear here.
          </p>
        </CardContent>
      </Card>
    )
  }

  if (!detail) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-rose-700">
          {error || 'Respiratory monitoring profile unavailable.'}
        </CardContent>
      </Card>
    )
  }

  const { profile, latestReadings, history, simulation } = detail
  const currentTab = PARAM_TABS.find((t) => t.key === activeChartParam) || PARAM_TABS[0]
  const thresholdForTab =
    activeChartParam === 'spo2'
      ? profile.configuredMonitoringRules.spo2AttentionBelow
      : activeChartParam === 'heart_rate'
        ? profile.configuredMonitoringRules.hrAttentionAbove
        : activeChartParam === 'respiratory_rate'
          ? profile.configuredMonitoringRules.rrAttentionAbove
          : profile.referenceValues.pefBaselineLpm
            ? Math.round(
                profile.referenceValues.pefBaselineLpm *
                  (1 - profile.configuredMonitoringRules.pefDropPercentAttention / 100),
              )
            : null

  return (
    <div className="space-y-5">
      {/* Compact Patient Clinical Header + Single Simulation Control */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{profile.patientName}</h1>
              <StatusBadge status={profile.monitoringStatus} />
              <Badge variant="info">SIMULATED DATA</Badge>
              {simStageLabel && simulation.running && (
                <Badge variant="default" className="bg-teal-50 text-teal-800 border border-teal-200">
                  {simStageLabel}
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {profile.patientCode} · {profile.departmentName} · Room {profile.assignedRoom.roomNumber} (
              {profile.assignedRoom.floor}) · {profile.configuredMonitoringRules.profileName}
            </p>
          </div>

          <Button
            type="button"
            size="lg"
            disabled={simPending}
            variant={simulation.running ? 'destructive' : 'default'}
            onClick={() => void handleToggleSimulation()}
            className="shrink-0 font-semibold"
          >
            {simulation.running ? (
              <>
                <Square className="h-4 w-4" />
                STOP SIMULATION
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                START RESPIRATORY SIMULATION
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* 4 Compact Vital Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PARAM_TABS.map((meta) => {
          const reading = latestReadings[meta.key]
          const series = history[meta.key] || []
          const val = reading ? reading.value : null
          const vitalStatus = getVitalStatus(meta.key, val, profile)
          const trendText = getTrendArrow(series)
          const Icon =
            meta.key === 'heart_rate' ? HeartPulse : meta.key === 'respiratory_rate' ? Wind : Activity

          return (
            <Card
              key={meta.key}
              className={cn(
                'transition-colors',
                vitalStatus === 'high_priority' && 'border-rose-300/90 bg-rose-50/70',
                vitalStatus === 'attention' && 'border-amber-300/90 bg-amber-50/70',
              )}
            >
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Icon className="h-3.5 w-3.5 text-teal-600" />
                    {meta.label}
                  </span>
                  <StatusBadge status={vitalStatus} />
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-2xl font-bold text-slate-900">
                    {val !== null ? val : '—'}{' '}
                    <span className="text-xs font-medium text-slate-500">{meta.unit}</span>
                  </p>
                  <span className="text-xs font-medium text-slate-600">{trendText}</span>
                </div>

                <p className="text-[11px] text-slate-400">
                  {reading
                    ? `SIMULATED · ${new Date(reading.recordedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}`
                    : 'No simulated reading yet'}
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Switchable Trend Chart (1 chart at a time) + Consolidated Alert Episode Status */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col justify-between gap-3 pb-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle className="text-base">Live Vital Trend (SIMULATED DATA)</CardTitle>
              <CardDescription>Select a respiratory metric to inspect live trajectory.</CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PARAM_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveChartParam(t.key)}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                    activeChartParam === t.key
                      ? 'border-teal-600 bg-teal-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <TrendChart
              title={`${currentTab.label} Trend`}
              unit={currentTab.unit}
              readings={history[activeChartParam] || []}
              minDomain={currentTab.minDomain}
              maxDomain={currentTab.maxDomain}
              thresholdValue={thresholdForTab}
              thresholdLabel={thresholdForTab ? `Threshold: ${thresholdForTab} ${currentTab.unit}` : undefined}
              accentColor={currentTab.accentColor}
            />
          </CardContent>
        </Card>

        {/* Consolidated Automated Alert Episode Panel */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{alertStrings.panelTitle}</CardTitle>
            <CardDescription>{alertStrings.panelSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            {activeEpisodeAlert ? (
              <div
                className={cn(
                  'rounded-xl border p-4 space-y-3',
                  activeEpisodeAlert.status === 'reviewed'
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : activeEpisodeAlert.priority === 'high_priority'
                      ? 'border-rose-300 bg-rose-50/70'
                      : 'border-amber-300 bg-amber-50/70',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge status={activeEpisodeAlert.priority} />
                  <StatusBadge status={activeEpisodeAlert.status} />
                </div>

                <div className="space-y-1">
                  <div className="flex items-start gap-2">
                    {activeEpisodeAlert.status === 'reviewed' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle
                        className={cn(
                          'mt-0.5 h-4 w-4 shrink-0',
                          activeEpisodeAlert.priority === 'high_priority' ? 'text-rose-600' : 'text-amber-600',
                        )}
                      />
                    )}
                    <p className="text-sm font-semibold text-slate-900">
                      {localizeAlertReason(activeEpisodeAlert.triggeringReason, preferredAlertLanguage)}
                    </p>
                  </div>
                  <p className="text-xs text-slate-600">Snapshot: {activeEpisodeAlert.recordedValue}</p>
                </div>

                <div className="border-t border-slate-200/80 pt-2.5 text-[11px] text-slate-500 space-y-0.5">
                  <p>{alertStrings.ruleLabel}: {activeEpisodeAlert.configuredRule}</p>
                  <p>
                    {alertStrings.openedLabel}: {new Date(activeEpisodeAlert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </p>
                  {activeEpisodeAlert.acknowledgedBy && (
                    <p className="font-medium text-teal-800">
                      {alertStrings.acknowledgedBy(activeEpisodeAlert.acknowledgedBy)}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 text-center space-y-1.5">
                <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600" />
                <p className="text-sm font-semibold text-slate-900">{alertStrings.allNormalTitle}</p>
                <p className="text-xs text-slate-500">
                  {alertStrings.allNormalDesc}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
