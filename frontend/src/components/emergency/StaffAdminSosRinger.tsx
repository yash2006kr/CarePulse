import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BellRing, Check, ExternalLink, PhoneCall, Volume2, VolumeX } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useSocket } from '@/context/SocketContext'
import {
  acknowledgeRespiratoryAlert,
  fetchRespiratoryAlerts,
} from '@/services/respiratoryService'
import type { RespiratoryAlert } from '@/types'
import {
  isSosAudioUnlocked,
  startSosRing,
  stopSosRing,
  subscribeSosAudioUnlock,
  unlockSosAudio,
} from '@/utils/sosAlarmAudio'
import { Button } from '@/components/ui/button'

function isCriticalOrSos(alert: RespiratoryAlert): boolean {
  return (
    alert.status === 'active' &&
    (alert.priority === 'high_priority' || alert.alertType === 'sos_request')
  )
}

export function StaffAdminSosRinger() {
  const { user, token } = useAuth()
  const { subscribe, connectionState } = useSocket()
  const navigate = useNavigate()

  const [ringingAlert, setRingingAlert] = useState<RespiratoryAlert | null>(null)
  const [ringMutedLocally, setRingMutedLocally] = useState(false)
  const [acknowledging, setAcknowledging] = useState(false)
  const [audioUnlocked, setAudioUnlocked] = useState(() => isSosAudioUnlocked())

  const silencedAlertIdsRef = useRef<Set<string>>(new Set())
  const isResponder = user?.role === 'staff' || user?.role === 'admin'

  // Unlock Web Audio automatically on first touch/click/keypress anywhere in app
  useEffect(() => {
    if (!isResponder) return
    const unsubAudio = subscribeSosAudioUnlock(setAudioUnlocked)
    const handleUnlockGesture = () => {
      void unlockSosAudio()
    }
    window.addEventListener('pointerdown', handleUnlockGesture, { passive: true })
    window.addEventListener('touchstart', handleUnlockGesture, { passive: true })
    window.addEventListener('keydown', handleUnlockGesture, { passive: true })

    return () => {
      unsubAudio()
      window.removeEventListener('pointerdown', handleUnlockGesture)
      window.removeEventListener('touchstart', handleUnlockGesture)
      window.removeEventListener('keydown', handleUnlockGesture)
    }
  }, [isResponder])

  const evaluateIncomingAlert = useCallback((alert: RespiratoryAlert) => {
    if (!alert) return
    if (isCriticalOrSos(alert)) {
      setRingingAlert((prev) => {
        if (!prev || prev.id === alert.id || alert.alertType === 'sos_request') {
          return alert
        }
        return prev
      })
      if (!silencedAlertIdsRef.current.has(alert.id)) {
        setRingMutedLocally(false)
        startSosRing()
      }
      return
    }

    // If the currently ringing alert was acknowledged/reviewed/resolved, stop ring on all phones
    setRingingAlert((prev) => {
      if (prev && prev.id === alert.id) {
        silencedAlertIdsRef.current.delete(alert.id)
        stopSosRing()
        return null
      }
      return prev
    })
  }, [])

  // Catch any currently active high-risk / SOS alert on mount or socket reconnect
  const syncActiveEmergencies = useCallback(async () => {
    if (!token || !isResponder) return
    try {
      const res = await fetchRespiratoryAlerts(token, { status: 'active' })
      const urgent = (res.alerts || []).find((a) => isCriticalOrSos(a))
      if (urgent) {
        evaluateIncomingAlert(urgent)
      } else {
        stopSosRing()
        setRingingAlert(null)
      }
    } catch {
      // Ignore transient network errors
    }
  }, [token, isResponder, evaluateIncomingAlert])

  useEffect(() => {
    if (!isResponder) {
      stopSosRing()
      setRingingAlert(null)
      return
    }
    void syncActiveEmergencies()
  }, [isResponder, connectionState, syncActiveEmergencies])

  useEffect(() => {
    if (!isResponder) return

    const unsubNew = subscribe<{ alert: RespiratoryAlert }>('respiratory:alert:new', (payload) => {
      if (payload?.alert) evaluateIncomingAlert(payload.alert)
    })
    const unsubSos = subscribe<{ alert: RespiratoryAlert }>('respiratory:sos:new', (payload) => {
      if (payload?.alert) {
        // Always ring immediately on explicit SOS trigger
        silencedAlertIdsRef.current.delete(payload.alert.id)
        evaluateIncomingAlert(payload.alert)
      }
    })
    const unsubUpdated = subscribe<{ alert: RespiratoryAlert }>('respiratory:alert:updated', (payload) => {
      if (payload?.alert) evaluateIncomingAlert(payload.alert)
    })

    return () => {
      unsubNew()
      unsubSos()
      unsubUpdated()
      stopSosRing()
    }
  }, [isResponder, subscribe, evaluateIncomingAlert])

  if (!isResponder || !ringingAlert) return null

  const isSos = ringingAlert.alertType === 'sos_request'

  function handleSilenceLocally() {
    if (!ringingAlert) return
    silencedAlertIdsRef.current.add(ringingAlert.id)
    setRingMutedLocally(true)
    stopSosRing()
  }

  async function handleAcknowledgeAndStop() {
    if (!token || !user || !ringingAlert) return
    setAcknowledging(true)
    try {
      silencedAlertIdsRef.current.add(ringingAlert.id)
      stopSosRing()
      await acknowledgeRespiratoryAlert(token, ringingAlert.id, {
        acknowledgedBy: user.name,
        note: 'Acknowledged via live SOS emergency ring.',
      })
      setRingingAlert(null)
    } finally {
      setAcknowledging(false)
    }
  }

  function handleOpenMonitor() {
    if (!ringingAlert || !user) return
    handleSilenceLocally()
    if (user.role === 'staff') {
      navigate(`/staff/respiratory-monitoring/${ringingAlert.patientId}`)
    } else {
      navigate('/admin/dashboard')
    }
  }

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      onClick={() => {
        if (!audioUnlocked && !ringMutedLocally) {
          void unlockSosAudio().then((ok) => {
            if (ok) startSosRing()
          })
        }
      }}
      className="fixed inset-x-3 top-20 z-50 mx-auto max-w-lg rounded-2xl border-2 border-rose-500 bg-white/95 p-4 shadow-[0_20px_50px_rgba(225,29,72,0.32)] backdrop-blur-xl ring-4 ring-rose-500/20 sm:inset-x-auto sm:right-5 sm:top-20 sm:w-[440px]"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 animate-pulse items-center justify-center rounded-xl bg-rose-600 text-white shadow-md">
          {isSos ? <PhoneCall className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-800">
              {isSos ? 'Patient SOS Ring' : 'High-Risk Respiratory Alarm'}
            </span>
            <span className="text-[11px] font-semibold text-rose-700">
              {ringMutedLocally ? 'Ring Silenced' : 'Ringing Live'}
            </span>
          </div>

          <p className="text-sm font-bold text-slate-900">
            {ringingAlert.patientName} ({ringingAlert.patientCode})
          </p>
          <p className="text-xs font-medium text-slate-700">
            {ringingAlert.departmentName} · {ringingAlert.floor} · Room {ringingAlert.roomNumber}
          </p>
          <p className="rounded-lg border border-rose-200 bg-rose-50/80 px-2.5 py-1.5 text-xs font-medium text-rose-900">
            {ringingAlert.recordedValue || ringingAlert.triggeringReason}
          </p>
          {!audioUnlocked && !ringMutedLocally && (
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700">
              <Volume2 className="h-3.5 w-3.5" />
              Tap here to enable phone speaker ringtone
            </p>
          )}
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2 border-t border-rose-100 pt-3">
        {!ringMutedLocally && (
          <Button type="button" size="sm" variant="outline" onClick={handleSilenceLocally}>
            <VolumeX className="h-3.5 w-3.5" />
            Silence Ring
          </Button>
        )}
        <Button type="button" size="sm" variant="outline" onClick={handleOpenMonitor}>
          <ExternalLink className="h-3.5 w-3.5" />
          {user?.role === 'staff' ? 'Open Monitor' : 'View Dashboard'}
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={acknowledging}
          onClick={() => void handleAcknowledgeAndStop()}
          className="bg-rose-600 text-white hover:bg-rose-700"
        >
          <Check className="h-3.5 w-3.5" />
          {acknowledging ? 'Stopping...' : 'Acknowledge & Stop'}
        </Button>
      </div>
    </div>
  )
}
