import type {
  EmergencyAcknowledgement,
  EmergencyExit,
  EmergencyIncident,
  EmergencyIntegrationContext,
  HospitalEvacuationScenario,
  OccupantCategory,
  ScenarioPlanSummary,
} from '@/types'
import { apiRequest } from './api'

export function fetchEmergencyScenarios(token: string) {
  return apiRequest<{ scenarios: HospitalEvacuationScenario[] }>('/emergency/scenarios', {}, token)
}

export function fetchScenarioDetails(token: string, scenarioId: string) {
  return apiRequest<ScenarioPlanSummary>(`/emergency/scenarios/${scenarioId}`, {}, token)
}

export function createEmergencyScenario(
  token: string,
  payload: {
    scenarioName: string
    incidentType?: string
    incidentLocationRoomId: string
    affectedZones?: string[]
    blockedPaths?: string[]
    blockedExits?: string[]
    approveEvacuationLift?: boolean
    simulationSpeed?: number
  },
) {
  return apiRequest<{ ok: boolean; scenario: HospitalEvacuationScenario; summary: ScenarioPlanSummary }>(
    '/emergency/scenarios',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function updateEmergencyScenarioConfig(
  token: string,
  scenarioId: string,
  patch: Partial<{
    scenarioName: string
    incidentLocationRoomId: string
    affectedZones: string[]
    blockedPaths: string[]
    blockedExits: string[]
    approveEvacuationLift: boolean
    simulationSpeed: number
  }>,
) {
  return apiRequest<{ ok: boolean } & ScenarioPlanSummary>(
    `/emergency/scenarios/${scenarioId}`,
    { method: 'PATCH', body: JSON.stringify(patch) },
    token,
  )
}

export function startScenario(token: string, scenarioId: string) {
  return apiRequest<{ ok: boolean; incident: EmergencyIncident } & ScenarioPlanSummary>(
    `/emergency/scenarios/${scenarioId}/start`,
    { method: 'POST' },
    token,
  )
}

export function pauseScenario(token: string, scenarioId: string) {
  return apiRequest<{ ok: boolean; scenario: HospitalEvacuationScenario }>(
    `/emergency/scenarios/${scenarioId}/pause`,
    { method: 'POST' },
    token,
  )
}

export function resumeScenario(token: string, scenarioId: string) {
  return apiRequest<{ ok: boolean; scenario: HospitalEvacuationScenario }>(
    `/emergency/scenarios/${scenarioId}/resume`,
    { method: 'POST' },
    token,
  )
}

export function resetScenario(token: string, scenarioId: string) {
  return apiRequest<{ ok: boolean } & ScenarioPlanSummary>(
    `/emergency/scenarios/${scenarioId}/reset`,
    { method: 'POST' },
    token,
  )
}

export function addDemoOccupantsToScenario(
  token: string,
  scenarioId: string,
  payload: {
    occupantCategory: OccupantCategory
    startingRoomId: string
    count?: number
    label?: string
  },
) {
  return apiRequest<{ ok: boolean; total: number; scenario: HospitalEvacuationScenario }>(
    `/emergency/scenarios/${scenarioId}/occupants`,
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function fetchEmergencyExits(token: string) {
  return apiRequest<{ exits: EmergencyExit[] }>('/emergency/exits', {}, token)
}

export function updateEmergencyExitStatus(
  token: string,
  exitId: string,
  patch: Partial<{ availabilityStatus: EmergencyExit['availabilityStatus']; accessibility: boolean }>,
) {
  return apiRequest<{ ok: boolean; exit: EmergencyExit }>(
    `/emergency/exits/${exitId}`,
    { method: 'PATCH', body: JSON.stringify(patch) },
    token,
  )
}

export function fetchEmergencyAlerts(token: string) {
  return apiRequest<{
    incidents: EmergencyIncident[]
    acknowledgements: EmergencyAcknowledgement[]
  }>('/emergency/alerts', {}, token)
}

export function acknowledgeEmergencyIncident(
  token: string,
  incidentId: string,
  payload: {
    acknowledgementStatus: EmergencyAcknowledgement['acknowledgementStatus']
    responseNotes?: string
  },
) {
  return apiRequest<{ ok: boolean; acknowledgement: EmergencyAcknowledgement }>(
    `/emergency/alerts/${incidentId}/acknowledge`,
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function fetchEmergencyIntegrationsContext(token: string) {
  return apiRequest<EmergencyIntegrationContext>('/emergency/integrations/context', {}, token)
}
