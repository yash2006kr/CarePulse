import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { Alert, UserRole } from '@/types'

export interface AppNotification {
  id: string
  title: string
  description: string
  severity: 'info' | 'warning' | 'critical'
  timestamp: string
  read: boolean
  roles: UserRole[]
  linkTo?: string
}

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n-1',
    title: 'CarePulse Real-Time Ready',
    description: 'Part 2 respiratory monitoring and alert delivery are active.',
    severity: 'info',
    timestamp: 'System',
    read: false,
    roles: ['patient', 'staff', 'admin'],
  },
  {
    id: 'n-2',
    title: 'Ward 2B Rounding Schedule',
    description: 'Morning pulmonary follow-up rounds begin at 09:30 AM (Demo).',
    severity: 'info',
    timestamp: '15m ago',
    read: false,
    roles: ['patient', 'staff'],
    linkTo: '/staff/respiratory-monitoring',
  },
]

interface NotificationContextValue {
  notificationsForRole: (role: UserRole) => AppNotification[]
  unreadCountForRole: (role: UserRole) => number
  markAsRead: (id: string) => void
  markAllAsRead: (role: UserRole) => void
  pushNotification: (alert: Omit<AppNotification, 'id' | 'read'> & { id?: string }) => void
  syncFromAlerts: (alerts: Alert[]) => void
}

const NotificationContext = createContext<NotificationContextValue | null>(null)

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS)

  const notificationsForRole = useCallback(
    (role: UserRole) => items.filter((n) => n.roles.includes(role)),
    [items],
  )

  const unreadCountForRole = useCallback(
    (role: UserRole) => items.filter((n) => n.roles.includes(role) && !n.read).length,
    [items],
  )

  const markAsRead = useCallback((id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
  }, [])

  const markAllAsRead = useCallback((role: UserRole) => {
    setItems((prev) => prev.map((n) => (n.roles.includes(role) ? { ...n, read: true } : n)))
  }, [])

  const pushNotification = useCallback(
    (alert: Omit<AppNotification, 'id' | 'read'> & { id?: string }) => {
      setItems((prev) => {
        const nextId = alert.id || `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
        if (prev.some((p) => p.id === nextId)) return prev
        return [{ ...alert, id: nextId, read: false }, ...prev].slice(0, 30)
      })
    },
    [],
  )

  const syncFromAlerts = useCallback((alerts: Alert[]) => {
    setItems((prev) => {
      const existingIds = new Set(prev.map((x) => x.id))
      const incoming = alerts
        .filter((a) => !existingIds.has(a.id))
        .map<AppNotification>((a) => ({
          id: a.id,
          title: a.title,
          description: a.description,
          severity: a.severity,
          timestamp: a.timestamp,
          read: a.status !== 'active',
          roles: a.targetRoles,
        }))
      return incoming.length ? [...incoming, ...prev].slice(0, 30) : prev
    })
  }, [])

  const value = useMemo(
    () => ({
      notificationsForRole,
      unreadCountForRole,
      markAsRead,
      markAllAsRead,
      pushNotification,
      syncFromAlerts,
    }),
    [notificationsForRole, unreadCountForRole, markAsRead, markAllAsRead, pushNotification, syncFromAlerts],
  )

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

export function useNotifications() {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider')
  return ctx
}
