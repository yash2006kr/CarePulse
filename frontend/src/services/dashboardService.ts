import type {
  AdminDashboardPayload,
  PatientDashboardPayload,
  StaffDashboardPayload,
} from '@/types'
import { apiRequest } from './api'

export function fetchPatientDashboard(token: string) {
  return apiRequest<PatientDashboardPayload>('/dashboard/patient', {}, token)
}

export function triggerPatientSos(token: string, location: string, note: string) {
  return apiRequest<{ ok: boolean }>('/dashboard/patient/sos', {
    method: 'POST',
    body: JSON.stringify({ location, note }),
  }, token)
}

export function fetchStaffDashboard(token: string) {
  return apiRequest<StaffDashboardPayload>('/dashboard/staff', {}, token)
}

export function fetchAdminDashboard(token: string) {
  return apiRequest<AdminDashboardPayload>('/dashboard/admin', {}, token)
}

export function acknowledgeAlert(token: string, alertId: string) {
  return apiRequest<{ ok: boolean }>(`/dashboard/alerts/${alertId}/acknowledge`, {
    method: 'PATCH',
  }, token)
}
