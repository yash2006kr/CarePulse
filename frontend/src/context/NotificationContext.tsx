import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import {
  fetchPatientPreferences,
  fetchPersistentNotifications,
  markAllPersistentNotificationsRead,
  markPersistentNotificationRead,
  type PersistentNotificationDto,
} from '@/services/notificationService'
import { localizeNotificationText, type AlertLanguage } from '@/utils/alertTranslations'
import type { UserRole } from '@/types'

export interface AppNotification {
  id: string
  eventId?: string
  title: string
  description: string
  severity: 'info' | 'warning' | 'critical'
  timestamp: string
  read: boolean
  roles: UserRole[]
  linkTo?: string
  relatedModule?: string
  relatedAlertId?: string | null
}

function formatNotifTimestamp(iso?: string): string {
  if (!iso) return 'Recent'
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return 'Recent'
  return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function mapDto(dto: PersistentNotificationDto, role: UserRole): AppNotification {
  const severity: AppNotification['severity'] =
    dto.priority === 'critical' ? 'critical' : dto.priority === 'warning' ? 'warning' : 'info'

  const fallbackLink =
    dto.relatedModule === 'crowd'
      ? role === 'admin'
        ? '/admin/crowd-management'
        : '/staff/crowd-monitoring'
      : dto.relatedModule === 'emergency'
        ? role === 'admin'
          ? '/admin/emergency-simulation'
          : role === 'staff'
            ? '/staff/emergency-alerts'
            : '/patient/dashboard'
        : role === 'staff'
          ? `/staff/respiratory-monitoring/${dto.relatedPatientId || 'pat-1'}`
          : role === 'admin'
            ? '/admin/dashboard'
            : '/patient/respiratory-monitoring'

  const safeRoles = Array.isArray(dto.targetRoles) && dto.targetRoles.length ? dto.targetRoles : [role]

  return {
    id: dto.notificationId,
    eventId: dto.eventId,
    title: dto.title,
    description: dto.description,
    severity,
    timestamp: formatNotifTimestamp(dto.createdAt),
    read: Boolean(dto.read),
    roles: safeRoles,
    linkTo: dto.linkTo || dto.linkToByRole?.[role] || fallbackLink,
    relatedModule: dto.relatedModule,
    relatedAlertId: dto.relatedAlertId,
  }
}

interface NotificationContextValue {
  preferredAlertLanguage: AlertLanguage
  setPreferredAlertLanguage: (lang: AlertLanguage) => void
  notificationsForRole: (role: UserRole) => AppNotification[]
  unreadCountForRole: (role: UserRole) => number
  markAsRead: (id: string) => void
  markAllAsRead: (role: UserRole) => void
  upsertNotification: (dto: PersistentNotificationDto) => void
  refreshNotifications: () => Promise<void>
}

const NotificationContext = createContext<NotificationContextValue | null>(null)

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth()
  const [items, setItems] = useState<AppNotification[]>([])
  const [preferredAlertLanguage, setPreferredAlertLanguage] = useState<AlertLanguage>('English')

  const refreshNotifications = useCallback(async () => {
    if (!token || !user) {
      setItems([])
      setPreferredAlertLanguage('English')
      return
    }
    try {
      const [res, prefRes] = await Promise.all([
        fetchPersistentNotifications(token),
        user.role === 'patient'
          ? fetchPatientPreferences(token).catch(() => null)
          : Promise.resolve(null),
      ])
      if (prefRes?.preferences?.preferredAlertLanguage) {
        setPreferredAlertLanguage(prefRes.preferences.preferredAlertLanguage)
      }
      const mapped = (res.notifications || []).map((dto) => mapDto(dto, user.role))
      setItems(mapped)
    } catch {
      // Keep current list on transient offline errors; next reconnect refreshes cleanly
    }
  }, [token, user])

  useEffect(() => {
    void refreshNotifications()
  }, [refreshNotifications])

  const upsertNotification = useCallback(
    (dto: PersistentNotificationDto) => {
      if (!user || !dto?.notificationId) return
      const roles = Array.isArray(dto.targetRoles) ? dto.targetRoles : []
      if (roles.length && !roles.includes(user.role)) return
      const mapped = mapDto(dto, user.role)
      setItems((prev) => {
        const idx = prev.findIndex(
          (item) => item.id === mapped.id || (mapped.eventId && item.eventId === mapped.eventId),
        )
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = { ...mapped, read: prev[idx].read || mapped.read }
          return next
        }
        return [mapped, ...prev].slice(0, 40)
      })
    },
    [user],
  )

  const markAsRead = useCallback(
    (id: string) => {
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)))
      if (token) {
        void markPersistentNotificationRead(token, id).catch(() => {})
      }
    },
    [token],
  )

  const markAllAsRead = useCallback(
    (role: UserRole) => {
      setItems((prev) =>
        prev.map((item) =>
          Array.isArray(item.roles) && item.roles.includes(role) ? { ...item, read: true } : item,
        ),
      )
      if (token) {
        void markAllPersistentNotificationsRead(token).catch(() => {})
      }
    },
    [token],
  )

  const notificationsForRole = useCallback(
    (role: UserRole) =>
      items
        .filter((item) => Array.isArray(item.roles) && item.roles.includes(role))
        .map((item) => {
          if (role !== 'patient' || preferredAlertLanguage === 'English') return item
          const loc = localizeNotificationText(item.title, item.description, preferredAlertLanguage)
          return { ...item, title: loc.title, description: loc.description }
        }),
    [items, preferredAlertLanguage],
  )

  const unreadCountForRole = useCallback(
    (role: UserRole) =>
      items.filter((item) => Array.isArray(item.roles) && item.roles.includes(role) && !item.read).length,
    [items],
  )

  const value = useMemo(
    () => ({
      preferredAlertLanguage,
      setPreferredAlertLanguage,
      notificationsForRole,
      unreadCountForRole,
      markAsRead,
      markAllAsRead,
      upsertNotification,
      refreshNotifications,
    }),
    [
      preferredAlertLanguage,
      notificationsForRole,
      unreadCountForRole,
      markAsRead,
      markAllAsRead,
      upsertNotification,
      refreshNotifications,
    ],
  )

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

export function useNotifications() {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider')
  return ctx
}
