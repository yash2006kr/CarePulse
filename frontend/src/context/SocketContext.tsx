import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { useAuth } from './AuthContext'
import { useNotifications } from './NotificationContext'
import type { CrowdAlert, RespiratoryAlert, RespiratoryReading } from '@/types'

export type SocketConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting'

interface SocketContextValue {
  connectionState: SocketConnectionState
  subscribe: <T = unknown>(event: string, handler: (payload: T) => void) => () => void
}

const SocketContext = createContext<SocketContextValue | null>(null)

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth()
  const { pushNotification } = useNotifications()
  const [connectionState, setConnectionState] = useState<SocketConnectionState>('disconnected')
  const socketRef = useRef<Socket | null>(null)
  const listenersRef = useRef<Map<string, Set<(payload: unknown) => void>>>(new Map())

  useEffect(() => {
    if (!token || !user) {
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
      }
      setConnectionState('disconnected')
      return
    }

    setConnectionState('connecting')
    const socket = io({
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
    })
    socketRef.current = socket

    const dispatch = (event: string, payload: unknown) => {
      const set = listenersRef.current.get(event)
      if (!set) return
      for (const fn of set) {
        fn(payload)
      }
    }

    socket.on('connect', () => setConnectionState('connected'))
    socket.on('disconnect', () => setConnectionState('reconnecting'))
    socket.io.on('reconnect_attempt', () => setConnectionState('reconnecting'))
    socket.io.on('reconnect', () => setConnectionState('connected'))
    socket.on('connect_error', () => setConnectionState('reconnecting'))

    socket.on('respiratory:reading:new', (payload: { patientId: string; reading: RespiratoryReading; monitoringStatus: string }) => {
      dispatch('respiratory:reading:new', payload)
    })

    socket.on('respiratory:simulation:status', (payload: unknown) => {
      dispatch('respiratory:simulation:status', payload)
    })

    socket.on('respiratory:alert:new', (payload: { alert: RespiratoryAlert; monitoringStatus: string }) => {
      dispatch('respiratory:alert:new', payload)
      const a = payload.alert
      pushNotification({
        id: `live-alert-${a.id}-${Date.now()}`,
        title: `${a.priority === 'high_priority' ? 'High Priority' : 'Attention'}: ${a.patientName}`,
        description: `${a.triggeringReason} (${a.roomNumber ? `Room ${a.roomNumber}` : a.floor})`,
        severity: a.priority === 'high_priority' ? 'critical' : 'warning',
        timestamp: new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        roles: ['staff', 'admin', 'patient'],
        linkTo:
          user.role === 'staff'
            ? `/staff/respiratory-monitoring/${a.patientId}`
            : user.role === 'admin'
              ? '/admin/respiratory-monitoring'
              : '/patient/respiratory-monitoring',
      })
    })

    socket.on('respiratory:sos:new', (payload: { alert: RespiratoryAlert; monitoringStatus: string }) => {
      dispatch('respiratory:sos:new', payload)
      const a = payload.alert
      pushNotification({
        id: `live-sos-${a.id}`,
        title: `SOS Request: ${a.patientName} (Room ${a.roomNumber})`,
        description: a.triggeringReason,
        severity: 'critical',
        timestamp: new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        roles: ['staff', 'admin', 'patient'],
        linkTo:
          user.role === 'staff'
            ? `/staff/respiratory-monitoring/${a.patientId}`
            : user.role === 'admin'
              ? '/admin/respiratory-monitoring'
              : '/patient/respiratory-monitoring',
      })
    })

    socket.on('respiratory:alert:updated', (payload: { alert: RespiratoryAlert; monitoringStatus: string }) => {
      dispatch('respiratory:alert:updated', payload)
      const a = payload.alert
      pushNotification({
        id: `live-ack-${a.id}-${a.status}-${a.responseNotes?.length || 0}`,
        title: `Alert ${a.status}: ${a.patientName}`,
        description: `${a.acknowledgedBy || 'Staff'} updated alert status to ${a.status}.`,
        severity: 'info',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        roles: ['staff', 'admin', 'patient'],
        linkTo:
          user.role === 'staff'
            ? `/staff/respiratory-monitoring/${a.patientId}`
            : user.role === 'admin'
              ? '/admin/respiratory-monitoring'
              : '/patient/respiratory-monitoring',
      })
    })

    // Part 3 Crowd Management Events (Admin & Staff)
    socket.on('crowd:occupancy:update', (payload: unknown) => {
      dispatch('crowd:occupancy:update', payload)
    })
    socket.on('crowd:camera:status', (payload: unknown) => {
      dispatch('crowd:camera:status', payload)
    })
    socket.on('crowd:alert:new', (payload: { alert: CrowdAlert }) => {
      dispatch('crowd:alert:new', payload)
      const a = payload.alert
      pushNotification({
        id: `live-crowd-${a.id}`,
        title: `Crowd ${a.priority === 'high' ? 'Congestion' : 'Warning'}: ${a.zoneName}`,
        description: `${a.peopleCount}/${a.capacity} (${Math.round(a.occupancyRatio * 100)}%) · ${a.floor}`,
        severity: a.priority === 'high' ? 'critical' : 'warning',
        timestamp: new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        roles: ['staff', 'admin'],
        linkTo: user.role === 'admin' ? '/admin/crowd-management' : '/staff/crowd-monitoring',
      })
    })
    socket.on('crowd:alert:updated', (payload: unknown) => {
      dispatch('crowd:alert:updated', payload)
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [token, user, pushNotification])

  const subscribe = useCallback(<T,>(event: string, handler: (payload: T) => void) => {
    let set = listenersRef.current.get(event)
    if (!set) {
      set = new Set()
      listenersRef.current.set(event, set)
    }
    const wrapped = handler as (payload: unknown) => void
    set.add(wrapped)
    return () => {
      set?.delete(wrapped)
    }
  }, [])

  const value = useMemo(() => ({ connectionState, subscribe }), [connectionState, subscribe])

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
}

export function useSocket() {
  const ctx = useContext(SocketContext)
  if (!ctx) throw new Error('useSocket must be used within SocketProvider')
  return ctx
}
