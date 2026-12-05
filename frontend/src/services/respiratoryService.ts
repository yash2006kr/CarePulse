import type {
  AdminRespiratoryOverviewResponse,
  MonitoringRules,
  PatientMonitoringDetailResponse,
  PatientMonitoringProfile,
  PatientSymptomReport,
  RespiratoryAlert,
  RespiratoryParameterType,
  RespiratoryReading,
  SimulationScenario,
  StaffRespiratoryRosterResponse,
} from '@/types'
import { apiRequest } from './api'

export function fetchMonitoredPatients(token: string) {
  return apiRequest<StaffRespiratoryRosterResponse>('/respiratory/patients', {}, token)
}

export function fetchPatientMonitoringDetail(token: string, patientId: string) {
  return apiRequest<PatientMonitoringDetailResponse>(`/respiratory/patients/${patientId}`, {}, token)
}

export function updatePatientMonitoringProfile(
  token: string,
  patientId: string,
  payload: {
    configuredMonitoringRules?: Partial<MonitoringRules>
    referenceValues?: { pefBaselineLpm?: number | null; notes?: string; configuredBy?: string }
  },
) {
  return apiRequest<{ ok: boolean; profile: PatientMonitoringProfile }>(
    `/respiratory/patients/${patientId}/profile`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token,
  )
}

export function postSensorReading(
  token: string,
  payload: {
    patientId: string
    parameterType: RespiratoryParameterType
    value: number
    source?: string
    simulated?: boolean
  },
) {
  return apiRequest<{
    ok: boolean
    reading: RespiratoryReading
    alert: RespiratoryAlert | null
    monitoringStatus: string
  }>(
    '/respiratory/readings',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
}

export function submitSymptomReport(
  token: string,
  payload: {
    patientId?: string
    symptoms: string[]
    reportedSeverity: 'mild' | 'moderate' | 'severe'
    notes?: string
    isSos?: boolean
  },
) {
  return apiRequest<{
    ok: boolean
    report: PatientSymptomReport
    alert: RespiratoryAlert
    monitoringStatus: string
  }>(
    '/respiratory/symptoms',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
}

export function fetchRespiratoryAlerts(token: string, params?: { status?: string; patientId?: string }) {
  const qs = new URLSearchParams()
  if (params?.status) qs.set('status', params.status)
  if (params?.patientId) qs.set('patientId', params.patientId)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return apiRequest<{ alerts: RespiratoryAlert[] }>(`/respiratory/alerts${suffix}`, {}, token)
}

export function acknowledgeRespiratoryAlert(
  token: string,
  alertId: string,
  payload: { acknowledgedBy: string; note?: string },
) {
  return apiRequest<{ ok: boolean; alert: RespiratoryAlert }>(
    `/respiratory/alerts/${alertId}/acknowledge`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
}

export function addAlertResponseNote(
  token: string,
  alertId: string,
  payload: { author: string; note: string; markReviewed?: boolean },
) {
  return apiRequest<{ ok: boolean; alert: RespiratoryAlert }>(
    `/respiratory/alerts/${alertId}/notes`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
}

export function startSimulation(
  token: string,
  patientId: string,
  scenario: 'auto_episode' | 'normal' | 'concerning_trend' = 'auto_episode',
) {
  return apiRequest<{ ok: boolean; patientId: string; running: boolean; scenario: string }>(
    '/respiratory/simulation/start',
    {
      method: 'POST',
      body: JSON.stringify({ patientId, scenario }),
    },
    token,
  )
}

export function stopSimulation(token: string, patientId: string) {
  return apiRequest<{ ok: boolean; patientId: string; running: boolean }>(
    '/respiratory/simulation/stop',
    {
      method: 'POST',
      body: JSON.stringify({ patientId }),
    },
    token,
  )
}

export function triggerSimulationScenario(
  token: string,
  patientId: string,
  scenario: SimulationScenario,
) {
  return apiRequest<{ ok: boolean; scenario: string; alert?: RespiratoryAlert }>(
    '/respiratory/simulation/scenario',
    {
      method: 'POST',
      body: JSON.stringify({ patientId, scenario }),
    },
    token,
  )
}

export function fetchAdminRespiratoryOverview(token: string) {
  return apiRequest<AdminRespiratoryOverviewResponse>('/respiratory/admin/overview', {}, token)
}
