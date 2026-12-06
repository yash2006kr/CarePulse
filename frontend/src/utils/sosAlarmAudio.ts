// Synthesized hospital emergency telephone / SOS ringer using Web Audio API + Android vibration

let sharedCtx: AudioContext | null = null
let ringIntervalId: number | null = null
let activeStopFns: (() => void)[] = []
let unlocked = false
const unlockListeners = new Set<(state: boolean) => void>()

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  )
}

function notifyUnlockState(state: boolean) {
  if (unlocked === state) return
  unlocked = state
  for (const listener of unlockListeners) {
    listener(state)
  }
}

export function isSosAudioUnlocked(): boolean {
  return unlocked && sharedCtx?.state === 'running'
}

export function subscribeSosAudioUnlock(listener: (state: boolean) => void): () => void {
  unlockListeners.add(listener)
  listener(isSosAudioUnlocked())
  return () => {
    unlockListeners.delete(listener)
  }
}

export async function unlockSosAudio(): Promise<boolean> {
  const AC = getAudioContextClass()
  if (!AC) return false
  if (!sharedCtx) {
    sharedCtx = new AC()
  }
  if (sharedCtx.state === 'suspended') {
    try {
      await sharedCtx.resume()
    } catch {
      // Autoplay blocked until next explicit user gesture
    }
  }
  const running = sharedCtx.state === 'running'
  notifyUnlockState(running)
  return running
}

function playSingleRingBurst(durationSec = 0.34) {
  const ctx = sharedCtx
  if (!ctx || ctx.state !== 'running') return

  const now = ctx.currentTime
  const master = ctx.createGain()
  master.gain.setValueAtTime(0.001, now)
  master.gain.exponentialRampToValueAtTime(0.32, now + 0.025)
  master.gain.setValueAtTime(0.3, now + durationSec - 0.04)
  master.gain.exponentialRampToValueAtTime(0.001, now + durationSec)

  const oscPrimary = ctx.createOscillator()
  const oscHarmony = ctx.createOscillator()
  oscPrimary.type = 'triangle'
  oscHarmony.type = 'sine'

  // Dual-tone clinical phone ring cadence
  oscPrimary.frequency.setValueAtTime(932, now)
  oscHarmony.frequency.setValueAtTime(1174, now)

  oscPrimary.connect(master)
  oscHarmony.connect(master)
  master.connect(ctx.destination)

  oscPrimary.start(now)
  oscHarmony.start(now)
  oscPrimary.stop(now + durationSec + 0.02)
  oscHarmony.stop(now + durationSec + 0.02)

  const cleanup = () => {
    try {
      oscPrimary.disconnect()
      oscHarmony.disconnect()
      master.disconnect()
    } catch {
      // Already disconnected
    }
  }
  oscPrimary.onended = cleanup
  activeStopFns.push(() => {
    try {
      oscPrimary.stop()
      oscHarmony.stop()
    } catch {
      // Ignore already stopped
    }
    cleanup()
  })
}

function triggerRingCadence() {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([320, 120, 320, 120, 420])
    } catch {
      // Ignore vibrate restrictions
    }
  }

  void unlockSosAudio().then((ready) => {
    if (!ready) return
    playSingleRingBurst(0.32)
    window.setTimeout(() => {
      if (ringIntervalId !== null) {
        playSingleRingBurst(0.32)
      }
    }, 420)
  })
}

export function startSosRing() {
  if (ringIntervalId !== null) return
  triggerRingCadence()
  ringIntervalId = window.setInterval(triggerRingCadence, 2100)
}

export function stopSosRing() {
  if (ringIntervalId !== null) {
    window.clearInterval(ringIntervalId)
    ringIntervalId = null
  }
  for (const fn of activeStopFns) fn()
  activeStopFns = []

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0)
    } catch {
      // Ignore
    }
  }
}

export async function playTestRing(): Promise<boolean> {
  const ready = await unlockSosAudio()
  if (!ready) return false
  playSingleRingBurst(0.24)
  window.setTimeout(() => playSingleRingBurst(0.24), 320)
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([180, 90, 180])
    } catch {
      // Ignore
    }
  }
  return true
}
