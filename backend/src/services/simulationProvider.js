import { ingestSensorReading, submitPatientSymptom } from './monitoringEngine.js'
import {
  getAllProfiles,
  getProfileByPatientId,
  resetDemoDataToSeed,
  updateProfile,
} from './respiratoryStore.js'
import { emitNewAlert, emitReadingUpdate, emitSimulationStatus } from './socketService.js'

// Controlled, repeatable scenario sequences for demonstration (never chaotic random noise)
const SCENARIO_SEQUENCES = {
  normal: [
    { spo2: 98, hr: 76, rr: 16, pef: 455 },
    { spo2: 97, hr: 78, rr: 16, pef: 452 },
    { spo2: 98, hr: 75, rr: 15, pef: 458 },
    { spo2: 98, hr: 77, rr: 17, pef: 450 },
  ],
  concerning_trend: [
    { spo2: 95, hr: 88, rr: 19, pef: 420 },
    { spo2: 93, hr: 102, rr: 23, pef: 380 },
    { spo2: 91, hr: 112, rr: 26, pef: 345 },
    { spo2: 89, hr: 126, rr: 29, pef: 300 },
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

    const seq = SCENARIO_SEQUENCES[scenario] || SCENARIO_SEQUENCES.normal
    // For concerning_trend, clamp on the final high-priority step once reached so it remains clear & repeatable
    const idx =
      scenario === 'concerning_trend'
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

    for (const item of readingsToEmit) {
      const result = await ingestSensorReading({
        patientId,
        ...item,
        simulated: true,
      })
      emitReadingUpdate({
        patientId,
        reading: result.reading,
        monitoringStatus: result.monitoringStatus,
      })
      if (result.alert && result.alertCreated) {
        emitNewAlert({
          alert: result.alert,
          monitoringStatus: result.monitoringStatus,
        })
      }
    }
  }

  async start(patientId, scenario = 'normal') {
    await this.stop(patientId, false)

    const profile = await getProfileByPatientId(patientId)
    if (!profile) throw new Error(`Unknown patient: ${patientId}`)

    await updateProfile(patientId, { simulationActive: true, activeScenario: scenario })

    const entry = {
      scenario,
      stepIndex: 0,
      timer: null,
    }
    this.timers.set(patientId, entry)

    emitSimulationStatus({
      patientId,
      running: true,
      scenario,
      tickCount: 0,
    })

    // Fire an immediate first sample so UI updates right away
    await this.runTick(patientId, scenario, entry.stepIndex++)

    entry.timer = setInterval(() => {
      void this.runTick(patientId, entry.scenario, entry.stepIndex++)
    }, 3500)

    return { patientId, running: true, scenario }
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

    if (scenario === 'normal' || scenario === 'concerning_trend') {
      return this.start(patientId, scenario)
    }

    throw new Error(`Unsupported simulation scenario: ${scenario}`)
  }
}

export const simulationProvider = new SimulatedSensorProvider()
