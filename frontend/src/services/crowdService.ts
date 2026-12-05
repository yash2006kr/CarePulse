import type {
  CameraSource,
  CrowdAlert,
  CrowdOccupancyResponse,
  CrowdRecommendation,
  CrowdSnapshot,
  CrowdZoneDetail,
} from '@/types'
import { API_BASE, apiRequest } from './api'

export function fetchCrowdOccupancy(token: string) {
  return apiRequest<CrowdOccupancyResponse>('/crowd/occupancy', {}, token)
}

export function fetchZoneDetail(token: string, zoneId: string) {
  return apiRequest<{
    zone: CrowdZoneDetail
    camera: CameraSource | null
    history: CrowdSnapshot[]
  }>(`/crowd/occupancy/${zoneId}`, {}, token)
}

export function fetchCrowdCameras(token: string) {
  return apiRequest<{ cameras: CameraSource[] }>('/crowd/cameras', {}, token)
}

export function createCrowdCamera(token: string, payload: Partial<CameraSource>) {
  return apiRequest<{ ok: boolean; camera: CameraSource }>(
    '/crowd/cameras',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function deleteCrowdCamera(token: string, cameraId: string) {
  return apiRequest<{ ok: boolean }>(`/crowd/cameras/${cameraId}`, { method: 'DELETE' }, token)
}

export function createCrowdZone(token: string, payload: Partial<CrowdZoneDetail>) {
  return apiRequest<{ ok: boolean; zone: CrowdZoneDetail }>(
    '/crowd/zones',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function updateCrowdZone(token: string, zoneId: string, payload: Partial<CrowdZoneDetail>) {
  return apiRequest<{ ok: boolean; zone: CrowdZoneDetail }>(
    `/crowd/zones/${zoneId}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    token,
  )
}

export function deleteCrowdZone(token: string, zoneId: string) {
  return apiRequest<{ ok: boolean }>(`/crowd/zones/${zoneId}`, { method: 'DELETE' }, token)
}

export function fetchCrowdAlerts(token: string, status?: string) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : ''
  return apiRequest<{ alerts: CrowdAlert[] }>(`/crowd/alerts${qs}`, {}, token)
}

export function acknowledgeCrowdAlert(
  token: string,
  alertId: string,
  payload: { acknowledgedBy: string; note?: string },
) {
  return apiRequest<{ ok: boolean; alert: CrowdAlert }>(
    `/crowd/alerts/${alertId}/acknowledge`,
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function addCrowdAlertNote(
  token: string,
  alertId: string,
  payload: { author: string; note: string; markReviewed?: boolean },
) {
  return apiRequest<{ ok: boolean; alert: CrowdAlert }>(
    `/crowd/alerts/${alertId}/notes`,
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function fetchCrowdRecommendations(token: string) {
  return apiRequest<{
    disclaimer: string
    activeAlertCount: number
    recommendations: CrowdRecommendation[]
  }>('/crowd/recommendations', {}, token)
}

export function fetchProcessingStatus(token: string, cameraId?: string) {
  const qs = cameraId ? `?cameraId=${encodeURIComponent(cameraId)}` : ''
  return apiRequest<{
    visionOnline: boolean
    error?: string
    modelBackend?: string
    sessions?: Record<string, {
      cameraId: string
      zoneId: string
      sourceType: string
      running: boolean
      status: string
      error?: string | null
      peopleCount: number
      totalDetected: number
      framesProcessed: number
    }>
  }>(`/crowd/processing/status${qs}`, {}, token)
}

export async function startVideoProcessing(
  token: string,
  formData: FormData,
): Promise<{ ok: boolean; cameraId: string; zoneId: string; status: string; modelBackend?: string }> {
  const res = await fetch(`${API_BASE}/crowd/processing/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Failed to start processing.')
  return data
}

export async function analyzeBrowserWebcamFrame(
  token: string,
  formData: FormData,
): Promise<{
  cameraId: string
  zoneId: string
  peopleCount: number
  totalDetected: number
  framesProcessed: number
  modelBackend: string
  annotatedImageBase64?: string
}> {
  const res = await fetch(`${API_BASE}/crowd/processing/analyze-frame`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Frame analysis failed.')
  return data
}

export function stopVideoProcessing(token: string, cameraId: string) {
  return apiRequest<{ ok: boolean; status: string }>(
    '/crowd/processing/stop',
    { method: 'POST', body: JSON.stringify({ cameraId }) },
    token,
  )
}

export function updateProcessingOptions(
  token: string,
  payload: {
    cameraId: string
    showBoxes?: boolean
    showLabels?: boolean
    roiPoints?: { x: number; y: number }[]
  },
) {
  return apiRequest<{ ok: boolean }>(
    '/crowd/processing/options',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  )
}

export function simulateCrowdStep(token: string, zoneId: string, peopleCount: number) {
  return apiRequest<{ ok: boolean; zone: CrowdZoneDetail }>(
    '/crowd/simulate-step',
    { method: 'POST', body: JSON.stringify({ zoneId, peopleCount }) },
    token,
  )
}
