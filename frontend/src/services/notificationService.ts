import { apiRequest } from '@/services/api'
import type { AlertLanguage } from '@/utils/alertTranslations'

export interface PersistentNotificationDto {
  id: string
  notificationId: string
  eventId: string
  eventType: string
  title: string
  description: string
  priority: 'info' | 'warning' | 'critical'
  relatedPatientId: string | null
  relatedModule: string
  relatedAlertId: string | null
  targetRoles?: ('patient' | 'staff' | 'admin')[]
  linkToByRole?: Partial<Record<'patient' | 'staff' | 'admin', string>>
  linkTo?: string
  read: boolean
  isSimulated: boolean
  createdAt: string
}

export interface PatientPreferencesDto {
  patientId: string
  phone: string
  emergencyContact: string
  preferredAlertLanguage: AlertLanguage
}

export async function fetchPersistentNotifications(token: string) {
  return apiRequest<{ notifications: PersistentNotificationDto[]; unreadCount: number }>(
    '/notifications',
    {},
    token,
  )
}

export async function markPersistentNotificationRead(token: string, notificationId: string) {
  return apiRequest<{ ok: boolean; notificationId: string }>(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: 'PATCH' },
    token,
  )
}

export async function markAllPersistentNotificationsRead(token: string) {
  return apiRequest<{ ok: boolean }>('/notifications/read-all', { method: 'POST' }, token)
}

export async function fetchPatientPreferences(token: string) {
  return apiRequest<{ preferences: PatientPreferencesDto }>(
    '/dashboard/patient/preferences',
    {},
    token,
  )
}

export async function updatePatientPreferences(
  token: string,
  payload: Partial<Pick<PatientPreferencesDto, 'phone' | 'emergencyContact' | 'preferredAlertLanguage'>>,
) {
  return apiRequest<{ ok: boolean; preferences: PatientPreferencesDto }>(
    '/dashboard/patient/preferences',
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token,
  )
}
