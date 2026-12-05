import type {
  AdminDashboardPayload,
  Patient,
  PatientDashboardPayload,
  PatientVerificationStatus,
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

export function fetchPatientDirectory(
  token: string,
  verificationStatus?: PatientVerificationStatus,
) {
  const qs = verificationStatus ? `?verificationStatus=${encodeURIComponent(verificationStatus)}` : ''
  return apiRequest<{ patients: Patient[] }>(`/dashboard/patients/directory${qs}`, {}, token)
}

export interface VerifyPatientPayload {
  verificationStatus: PatientVerificationStatus
  departmentId?: string | null
  departmentName?: string | null
  roomId?: string | null
  roomNumber?: string | null
  floor?: string | null
  assignedDoctorId?: string | null
  assignedDoctorName?: string | null
  admissionStatus?: 'outpatient' | 'admitted' | 'observation' | 'discharged'
}

export function verifyPatientAccount(
  token: string,
  patientId: string,
  payload: VerifyPatientPayload,
) {
  return apiRequest<{ ok: boolean; patient: Patient }>(
    `/dashboard/patients/${encodeURIComponent(patientId)}/verify`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token,
  )
}
