import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { useAuth } from './AuthContext'
import { useNotifications } from './NotificationContext'
import { SOCKET_URL } from '@/services/api'
import type { PersistentNotificationDto } from '@/services/notificationService'
import type { CrowdAlert, RespiratoryAlert, RespiratoryReading } from '@/types'

export type SocketConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting'

interface SocketContextValue {
  connectionState: SocketConnectionState
  subscribe: <T = unknown>(event: string, handler: (payload: T) => void) => () => void
}

const SocketContext = createContext<SocketContextValue | null>(null)

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth()
  const { upsertNotification, refreshNotifications } = useNotifications()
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
    const socketOptions = {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
    }
    const socket = SOCKET_URL ? io(SOCKET_URL, socketOptions) : io(socketOptions)
    socketRef.current = socket

    const dispatch = (event: string, payload: unknown) => {
      const set = listenersRef.current.get(event)
      if (!set) return
      for (const fn of set) {
        fn(payload)
      }
    }

    socket.on('connect', () => {
      setConnectionState('connected')
      void refreshNotifications()
    })
    socket.on('disconnect', () => setConnectionState('reconnecting'))
    socket.io.on('reconnect_attempt', () => setConnectionState('reconnecting'))
    socket.io.on('reconnect', () => {
      setConnectionState('connected')
      void refreshNotifications()
    })
    socket.on('connect_error', () => setConnectionState('reconnecting'))

    // Persistent Notifications (Single Source of Truth from Backend)
    socket.on('notification:new', (payload: { notification: PersistentNotificationDto }) => {
      if (payload?.notification) {
        upsertNotification(payload.notification)
      }
    })

    // Part 2 Respiratory Events (live charts & status updates only — never pushes ephemeral notifications)
    socket.on('respiratory:reading:new', (payload: { patientId: string; reading: RespiratoryReading; monitoringStatus: string }) => {
      dispatch('respiratory:reading:new', payload)
    })
    socket.on('respiratory:simulation:status', (payload: unknown) => {
      dispatch('respiratory:simulation:status', payload)
    })
    socket.on('respiratory:alert:new', (payload: { alert: RespiratoryAlert; monitoringStatus: string }) => {
      dispatch('respiratory:alert:new', payload)
    })
    socket.on('respiratory:sos:new', (payload: { alert: RespiratoryAlert; monitoringStatus: string }) => {
      dispatch('respiratory:sos:new', payload)
    })
    socket.on('respiratory:alert:updated', (payload: { alert: RespiratoryAlert; monitoringStatus: string }) => {
      dispatch('respiratory:alert:updated', payload)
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
    })
    socket.on('crowd:alert:updated', (payload: unknown) => {
      dispatch('crowd:alert:updated', payload)
    })

    // Part 5 Emergency Evacuation Simulation Events (Admin & Staff)
    socket.on('emergency:simulation_tick', (payload: unknown) => {
      dispatch('emergency:simulation_tick', payload)
    })
    socket.on('emergency:simulation_status', (payload: unknown) => {
      dispatch('emergency:simulation_status', payload)
    })
    socket.on('emergency:exit_updated', (payload: unknown) => {
      dispatch('emergency:exit_updated', payload)
    })
    socket.on('emergency:routes_updated', (payload: unknown) => {
      dispatch('emergency:routes_updated', payload)
    })
    socket.on('emergency:alert_acknowledged', (payload: unknown) => {
      dispatch('emergency:alert_acknowledged', payload)
    })
    socket.on('emergency:incident_started', (payload: unknown) => {
      dispatch('emergency:incident_started', payload)
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [token, user, upsertNotification, refreshNotifications])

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
