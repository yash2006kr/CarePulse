import { ingestReadingBatch, submitPatientSymptom } from './monitoringEngine.js'
import {
  getAllProfiles,
  getProfileByPatientId,
  resetDemoDataToSeed,
  updateProfile,
} from './respiratoryStore.js'
import {
  emitAlertUpdated,
  emitNewAlert,
  emitReadingUpdate,
  emitSimulationStatus,
} from './socketService.js'

// Controlled, repeatable 3-stage scenario sequence (Normal -> Attention -> Critical)
const SCENARIO_SEQUENCES = {
  auto_episode: [
    // Stage 1: Normal Baseline (ticks 0-1)
    { spo2: 98, hr: 76, rr: 16, pef: 455, stage: 'normal' },
    { spo2: 96, hr: 82, rr: 18, pef: 440, stage: 'normal' },
    // Stage 2: Attention / Warning (ticks 2-3)
    { spo2: 93, hr: 102, rr: 23, pef: 385, stage: 'attention' },
    { spo2: 92, hr: 112, rr: 25, pef: 355, stage: 'attention' },
    // Stage 3: Critical Respiratory Distress (ticks 4+, clamped to deduplicate episode)
    { spo2: 89, hr: 126, rr: 29, pef: 300, stage: 'critical' },
    { spo2: 88, hr: 129, rr: 30, pef: 290, stage: 'critical' },
  ],
  normal: [
    { spo2: 98, hr: 76, rr: 16, pef: 455, stage: 'normal' },
    { spo2: 98, hr: 75, rr: 15, pef: 458, stage: 'normal' },
  ],
}

class SimulatedSensorProvider {
  constructor() {
    this.timers = new Map() // patientId -> { timer, stepIndex, scenario }
  }

  getStatus() {
    const active = {}
    for (const [patientId, entry] of this.timers.entries()) {
      active[patientId] = {
        running: true,
        scenario: entry.scenario,
        tickCount: entry.stepIndex,
      }
    }
    return active
  }

  async runTick(patientId, scenario, stepIndex) {
    const profile = await getProfileByPatientId(patientId)
    if (!profile) return

    const effectiveScenario = scenario === 'concerning_trend' ? 'auto_episode' : scenario
    const seq = SCENARIO_SEQUENCES[effectiveScenario] || SCENARIO_SEQUENCES.auto_episode
    const idx =
      effectiveScenario === 'auto_episode'
        ? Math.min(stepIndex, seq.length - 1)
        : stepIndex % seq.length
    const sample = seq[idx]

    const readingsToEmit = [
      { parameterType: 'spo2', value: sample.spo2, unit: '%', source: 'Simulated Pulse Oximeter' },
      { parameterType: 'heart_rate', value: sample.hr, unit: 'bpm', source: 'Simulated Bedside Monitor' },
      {
        parameterType: 'respiratory_rate',
        value: sample.rr,
        unit: 'breaths/min',
        source: 'Simulated Respiratory Band',
      },
    ]

    if (profile.referenceValues?.pefBaselineLpm) {
      readingsToEmit.push({
        parameterType: 'pef',
        value: sample.pef,
        unit: 'L/min',
        source: 'Simulated Peak Flow Meter',
      })
    }

    const result = await ingestReadingBatch({
      patientId,
      readings: readingsToEmit,
      simulated: true,
      resolveImmediatelyOnNormal: effectiveScenario === 'normal',
    })

    for (const r of result.readings) {
      emitReadingUpdate({
        patientId,
        reading: r,
        monitoringStatus: result.monitoringStatus,
      })
    }

    if (result.alert && result.alertCreated) {
      emitNewAlert({
        alert: result.alert,
        monitoringStatus: result.monitoringStatus,
      })
    } else if (result.alert && result.alertUpdated) {
      emitAlertUpdated({
        alert: result.alert,
        monitoringStatus: result.monitoringStatus,
      })
    }

    emitSimulationStatus({
      patientId,
      running: true,
      scenario: effectiveScenario,
      tickCount: stepIndex + 1,
      stage: sample.stage,
    })
  }

  async start(patientId, scenario = 'auto_episode') {
    await this.stop(patientId, false)

    const effectiveScenario = scenario === 'concerning_trend' ? 'auto_episode' : scenario
    const profile = await getProfileByPatientId(patientId)
    if (!profile) throw new Error(`Unknown patient: ${patientId}`)

    await updateProfile(patientId, {
      simulationActive: true,
      activeScenario: effectiveScenario,
    })

    const entry = {
      scenario: effectiveScenario,
      stepIndex: 0,
      timer: null,
    }
    this.timers.set(patientId, entry)

    emitSimulationStatus({
      patientId,
      running: true,
      scenario: effectiveScenario,
      tickCount: 0,
      stage: effectiveScenario === 'normal' ? 'normal' : 'normal',
    })

    // Fire an immediate first sample so UI updates right away
    await this.runTick(patientId, effectiveScenario, entry.stepIndex++)

    entry.timer = setInterval(() => {
      void this.runTick(patientId, entry.scenario, entry.stepIndex++)
    }, 3000)

    return { patientId, running: true, scenario: effectiveScenario }
  }

  async stop(patientId, emitEvent = true) {
    const existing = this.timers.get(patientId)
    if (existing?.timer) {
      clearInterval(existing.timer)
    }
    this.timers.delete(patientId)
    await updateProfile(patientId, { simulationActive: false })

    if (emitEvent) {
      emitSimulationStatus({
        patientId,
        running: false,
        scenario: existing?.scenario || 'normal',
        tickCount: existing?.stepIndex || 0,
      })
    }
    return { patientId, running: false }
  }

  async stopAll() {
    for (const patientId of Array.from(this.timers.keys())) {
      await this.stop(patientId, true)
    }
  }

  async triggerScenario(patientId, scenario) {
    if (scenario === 'reset') {
      await this.stopAll()
      await resetDemoDataToSeed()
      const profiles = await getAllProfiles()
      for (const p of profiles) {
        emitSimulationStatus({
          patientId: p.patientId,
          running: false,
          scenario: 'normal',
          reset: true,
        })
      }
      return { ok: true, scenario: 'reset' }
    }

    if (scenario === 'patient_sos') {
      const result = await submitPatientSymptom({
        patientId,
        symptoms: ['Difficulty breathing', 'Chest tightness'],
        reportedSeverity: 'severe',
        notes: 'Simulated Scenario 3: Patient reported acute breathing difficulty via SOS.',
        isSos: true,
      })
      emitNewAlert({
        alert: result.alert,
        monitoringStatus: result.monitoringStatus,
      })
      return { ok: true, scenario: 'patient_sos', alert: result.alert }
    }

    if (scenario === 'normal' || scenario === 'concerning_trend' || scenario === 'auto_episode') {
      return this.start(patientId, scenario)
    }

    if (scenario === 'recovery') {
      await this.stop(patientId, false)
      await this.runTick(patientId, 'normal', 0)
      await this.stop(patientId, true)
      return { ok: true, scenario: 'recovery', running: false }
    }

    throw new Error(`Unsupported simulation scenario: ${scenario}`)
  }
}

export const simulationProvider = new SimulatedSensorProvider()
