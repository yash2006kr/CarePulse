import { isDatabaseConnected } from '../config/db.js'
import { DEMO_PATIENTS, DEMO_ROOMS } from '../data/demoSeed.js'
import {
  PatientMonitoringProfileModel,
  PatientSymptomReportModel,
  RespiratoryAlertModel,
  SensorReadingModel,
} from '../models/RespiratoryModels.js'

// In-memory mirror used automatically if MongoDB is unreachable
const memProfiles = new Map()
const memReadings = []
const memSymptoms = []
const memAlerts = []

function normalizeDoc(doc) {
  if (!doc) return null
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc }
  if (obj._id && !obj.id) {
    obj.id = String(obj._id)
  }
  return obj
}

export function buildInitialProfiles() {
  return DEMO_PATIENTS.map((p) => {
    const room = DEMO_ROOMS.find((r) => r.id === p.roomId)
    const isPefConfigured = p.id === 'pat-1' || p.id === 'pat-2'
    return {
      patientId: p.id,
      patientCode: p.patientCode,
      patientName: p.fullName,
      departmentId: p.departmentId,
      departmentName: p.departmentName,
      assignedRoom: {
        roomId: p.roomId,
        roomNumber: p.roomNumber || 'OPD-12',
        floor: p.floor || 'Ground Floor',
        wing: room?.wing || 'Outpatient Atrium',
        bedNumber: p.bedNumber || null,
      },
      monitoringStatus:
        p.monitoringStatus === 'critical'
          ? 'high_priority'
          : p.monitoringStatus === 'attention'
            ? 'attention'
            : 'normal',
      configuredMonitoringRules: {
        profileName: 'Demo Respiratory Profile (Non-Clinical)',
        isDemoProfile: true,
        spo2AttentionBelow: 94,
        spo2HighPriorityBelow: 90,
        hrAttentionAbove: 105,
        hrHighPriorityAbove: 125,
        hrAttentionBelow: 50,
        rrAttentionAbove: 22,
        rrHighPriorityAbove: 28,
        pefDropPercentAttention: 20,
        staleReadingMinutes: 30,
      },
      referenceValues: {
        pefBaselineLpm: isPefConfigured ? (p.id === 'pat-1' ? 460 : 380) : null,
        notes: isPefConfigured
          ? 'Demo clinician-entered personal peak-flow reference.'
          : 'No personal PEF baseline configured.',
        configuredBy: 'Demo Monitoring Preset',
      },
      simulationActive: false,
      activeScenario: 'normal',
    }
  })
}

export function buildInitialReadings() {
  const now = Date.now()
  const minsAgo = (m) => new Date(now - m * 60_000)

  // pat-1: Aarav Sharma (Normal demo baseline across all 4 parameters)
  // pat-2: Nandini Deshmukh (Mildly elevated RR in demo baseline)
  // pat-3: Raghavendra Bhat (Normal SpO2/HR, no PEF)
  // pat-4: Sana Khan (Intentionally stale reading > 30 mins ago to demonstrate missing/stale handling)
  // pat-5: Harishankar Gowda (Lower SpO2 demo baseline)
  return [
    // pat-1 history (last 20 mins)
    { patientId: 'pat-1', parameterType: 'spo2', value: 98, unit: '%', source: 'Simulated Pulse Oximeter', recordedAt: minsAgo(20), simulated: true },
    { patientId: 'pat-1', parameterType: 'spo2', value: 97, unit: '%', source: 'Simulated Pulse Oximeter', recordedAt: minsAgo(10), simulated: true },
    { patientId: 'pat-1', parameterType: 'spo2', value: 98, unit: '%', source: 'Simulated Pulse Oximeter', recordedAt: minsAgo(2), simulated: true },
    { patientId: 'pat-1', parameterType: 'heart_rate', value: 76, unit: 'bpm', source: 'Simulated Bedside Monitor', recordedAt: minsAgo(20), simulated: true },
    { patientId: 'pat-1', parameterType: 'heart_rate', value: 79, unit: 'bpm', source: 'Simulated Bedside Monitor', recordedAt: minsAgo(10), simulated: true },
    { patientId: 'pat-1', parameterType: 'heart_rate', value: 77, unit: 'bpm', source: 'Simulated Bedside Monitor', recordedAt: minsAgo(2), simulated: true },
    { patientId: 'pat-1', parameterType: 'respiratory_rate', value: 16, unit: 'breaths/min', source: 'Simulated Respiratory Band', recordedAt: minsAgo(20), simulated: true },
    { patientId: 'pat-1', parameterType: 'respiratory_rate', value: 17, unit: 'breaths/min', source: 'Simulated Respiratory Band', recordedAt: minsAgo(10), simulated: true },
    { patientId: 'pat-1', parameterType: 'respiratory_rate', value: 16, unit: 'breaths/min', source: 'Simulated Respiratory Band', recordedAt: minsAgo(2), simulated: true },
    { patientId: 'pat-1', parameterType: 'pef', value: 455, unit: 'L/min', source: 'Demo Peak Flow Meter', recordedAt: minsAgo(15), simulated: true },
    { patientId: 'pat-1', parameterType: 'pef', value: 450, unit: 'L/min', source: 'Demo Peak Flow Meter', recordedAt: minsAgo(3), simulated: true },

    // pat-2 history
    { patientId: 'pat-2', parameterType: 'spo2', value: 95, unit: '%', source: 'Simulated Pulse Oximeter', recordedAt: minsAgo(16), simulated: true },
    { patientId: 'pat-2', parameterType: 'spo2', value: 93, unit: '%', source: 'Simulated Pulse Oximeter', recordedAt: minsAgo(4), simulated: true },
    { patientId: 'pat-2', parameterType: 'heart_rate', value: 94, unit: 'bpm', source: 'Simulated Bedside Monitor', recordedAt: minsAgo(16), simulated: true },
    { patientId: 'pat-2', parameterType: 'heart_rate', value: 99, unit: 'bpm', source: 'Simulated Bedside Monitor', recordedAt: minsAgo(4), simulated: true },
    { patientId: 'pat-2', parameterType: 'respiratory_rate', value: 21, unit: 'breaths/min', source: 'Simulated Respiratory Band', recordedAt: minsAgo(16), simulated: true },
    { patientId: 'pat-2', parameterType: 'respiratory_rate', value: 23, unit: 'breaths/min', source: 'Simulated Respiratory Band', recordedAt: minsAgo(4), simulated: true },
    { patientId: 'pat-2', parameterType: 'pef', value: 340, unit: 'L/min', source: 'Demo Peak Flow Meter', recordedAt: minsAgo(6), simulated: true },

    // pat-3 history (partial device: SpO2 & HR only)
    { patientId: 'pat-3', parameterType: 'spo2', value: 97, unit: '%', source: 'Simulated Pulse Oximeter', recordedAt: minsAgo(5), simulated: true },
    { patientId: 'pat-3', parameterType: 'heart_rate', value: 72, unit: 'bpm', source: 'Simulated Bedside Monitor', recordedAt: minsAgo(5), simulated: true },

    // pat-4 (Sana Khan) — outdated reading (95 mins ago) to demonstrate stale-reading detection
    { patientId: 'pat-4', parameterType: 'spo2', value: 98, unit: '%', source: 'OPD Spot Oximeter', recordedAt: minsAgo(95), simulated: true },

    // pat-5 history
    { patientId: 'pat-5', parameterType: 'spo2', value: 92, unit: '%', source: 'Simulated Pulse Oximeter', recordedAt: minsAgo(12), simulated: true },
    { patientId: 'pat-5', parameterType: 'spo2', value: 89, unit: '%', source: 'Simulated Pulse Oximeter', recordedAt: minsAgo(3), simulated: true },
    { patientId: 'pat-5', parameterType: 'heart_rate', value: 112, unit: 'bpm', source: 'Simulated Bedside Monitor', recordedAt: minsAgo(3), simulated: true },
    { patientId: 'pat-5', parameterType: 'respiratory_rate', value: 25, unit: 'breaths/min', source: 'Simulated Respiratory Band', recordedAt: minsAgo(3), simulated: true },
  ]
}

function buildInitialAlerts() {
  // No permanent active critical alerts are seeded by default (Rule: clean initial state).
  return []
}

export async function seedRespiratoryData() {
  const profiles = buildInitialProfiles()
  const readings = buildInitialReadings()
  const alerts = buildInitialAlerts()

  if (isDatabaseConnected()) {
    const existingCount = await PatientMonitoringProfileModel.countDocuments()
    if (existingCount === 0) {
      await PatientMonitoringProfileModel.insertMany(profiles)
      await SensorReadingModel.insertMany(readings)
      await RespiratoryAlertModel.insertMany(alerts)
      console.info('[CarePulse Respiratory] Seeded demo monitoring profiles, readings, and alerts into MongoDB.')
    }
    return
  }

  if (memProfiles.size === 0) {
    profiles.forEach((p) => memProfiles.set(p.patientId, { ...p, id: p.patientId }))
    readings.forEach((r, idx) => memReadings.push({ ...r, id: `sr-seed-${idx + 1}` }))
    alerts.forEach((a, idx) => memAlerts.push({ ...a, id: `ralt-seed-${idx + 1}` }))
  }
}

export async function resetDemoDataToSeed() {
  const profiles = buildInitialProfiles()
  const readings = buildInitialReadings()
  const alerts = buildInitialAlerts()

  if (isDatabaseConnected()) {
    await Promise.all([
      PatientMonitoringProfileModel.deleteMany({}),
      SensorReadingModel.deleteMany({}),
      PatientSymptomReportModel.deleteMany({}),
      RespiratoryAlertModel.deleteMany({}),
    ])
    await PatientMonitoringProfileModel.insertMany(profiles)
    await SensorReadingModel.insertMany(readings)
    await RespiratoryAlertModel.insertMany(alerts)
    return
  }

  memProfiles.clear()
  memReadings.length = 0
  memSymptoms.length = 0
  memAlerts.length = 0
  profiles.forEach((p) => memProfiles.set(p.patientId, { ...p, id: p.patientId }))
  readings.forEach((r, idx) => memReadings.push({ ...r, id: `sr-seed-${idx + 1}` }))
  alerts.forEach((a, idx) => memAlerts.push({ ...a, id: `ralt-seed-${idx + 1}` }))
}

export async function getAllProfiles() {
  if (isDatabaseConnected()) {
    const docs = await PatientMonitoringProfileModel.find({}).sort({ patientCode: 1 }).lean()
    return docs.map(normalizeDoc)
  }
  return Array.from(memProfiles.values()).sort((a, b) => a.patientCode.localeCompare(b.patientCode))
}

export async function getProfileByPatientId(patientId) {
  if (isDatabaseConnected()) {
    const doc = await PatientMonitoringProfileModel.findOne({ patientId }).lean()
    return normalizeDoc(doc)
  }
  return memProfiles.get(patientId) || null
}

export async function updateProfile(patientId, patch) {
  if (isDatabaseConnected()) {
    const doc = await PatientMonitoringProfileModel.findOneAndUpdate(
      { patientId },
      { $set: patch },
      { new: true },
    ).lean()
    return normalizeDoc(doc)
  }
  const existing = memProfiles.get(patientId)
  if (!existing) return null
  const updated = { ...existing, ...patch }
  memProfiles.set(patientId, updated)
  return updated
}

export async function createReading(reading) {
  if (isDatabaseConnected()) {
    const doc = await SensorReadingModel.create(reading)
    return normalizeDoc(doc)
  }
  const item = {
    ...reading,
    id: `sr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    recordedAt: reading.recordedAt || new Date(),
  }
  memReadings.push(item)
  return item
}

export async function getReadingsForPatient(patientId, { parameterType, limit = 40 } = {}) {
  if (isDatabaseConnected()) {
    const query = { patientId }
    if (parameterType) query.parameterType = parameterType
    const docs = await SensorReadingModel.find(query).sort({ recordedAt: -1 }).limit(limit).lean()
    return docs.map(normalizeDoc)
  }
  return memReadings
    .filter((r) => r.patientId === patientId && (!parameterType || r.parameterType === parameterType))
    .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime())
    .slice(0, limit)
}

export async function createSymptomReport(report) {
  if (isDatabaseConnected()) {
    const doc = await PatientSymptomReportModel.create(report)
    return normalizeDoc(doc)
  }
  const item = {
    ...report,
    id: `sym-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    reportedAt: report.reportedAt || new Date(),
  }
  memSymptoms.unshift(item)
  return item
}

export async function getSymptomsForPatient(patientId, limit = 20) {
  if (isDatabaseConnected()) {
    const docs = await PatientSymptomReportModel.find({ patientId })
      .sort({ reportedAt: -1 })
      .limit(limit)
      .lean()
    return docs.map(normalizeDoc)
  }
  return memSymptoms
    .filter((s) => s.patientId === patientId)
    .sort((a, b) => new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime())
    .slice(0, limit)
}

export async function getAlerts({ patientId, status, limit = 100 } = {}) {
  if (isDatabaseConnected()) {
    const query = {}
    if (patientId) query.patientId = patientId
    if (status) query.status = status
    const docs = await RespiratoryAlertModel.find(query).sort({ createdAt: -1 }).limit(limit).lean()
    return docs.map(normalizeDoc)
  }
  return memAlerts
    .filter((a) => (!patientId || a.patientId === patientId) && (!status || a.status === status))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit)
}

export async function getAlertById(alertId) {
  if (isDatabaseConnected()) {
    const doc = await RespiratoryAlertModel.findById(alertId).lean().catch(() => null)
    return normalizeDoc(doc)
  }
  return memAlerts.find((a) => a.id === alertId) || null
}

export async function findActiveSensorAlert(patientId, triggerParameter, priority) {
  if (isDatabaseConnected()) {
    const doc = await RespiratoryAlertModel.findOne({
      patientId,
      alertType: 'sensor_rule',
      triggerParameter,
      priority,
      status: 'active',
    }).lean()
    return normalizeDoc(doc)
  }
  return (
    memAlerts.find(
      (a) =>
        a.patientId === patientId &&
        a.alertType === 'sensor_rule' &&
        a.triggerParameter === triggerParameter &&
        a.priority === priority &&
        a.status === 'active',
    ) || null
  )
}

export async function findActiveSensorEpisode(patientId) {
  if (isDatabaseConnected()) {
    const doc = await RespiratoryAlertModel.findOne({
      patientId,
      alertType: 'sensor_rule',
      status: { $in: ['active', 'acknowledged'] },
    })
      .sort({ createdAt: -1 })
      .lean()
    return normalizeDoc(doc)
  }
  return (
    memAlerts
      .filter(
        (a) =>
          a.patientId === patientId &&
          a.alertType === 'sensor_rule' &&
          (a.status === 'active' || a.status === 'acknowledged'),
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] || null
  )
}

export async function resolveActiveSensorEpisodes(
  patientId,
  note = 'Vitals returned to normal baseline; automated episode closed.',
) {
  const now = new Date()
  if (isDatabaseConnected()) {
    const openDocs = await RespiratoryAlertModel.find({
      patientId,
      alertType: 'sensor_rule',
      status: { $in: ['active', 'acknowledged'] },
    }).lean()
    if (!openDocs.length) return []

    await RespiratoryAlertModel.updateMany(
      { _id: { $in: openDocs.map((d) => d._id) } },
      {
        $set: { status: 'reviewed' },
        $push: {
          responseNotes: {
            author: 'Monitoring System',
            role: 'staff',
            note,
            createdAt: now,
          },
        },
      },
    )
    const updatedDocs = await RespiratoryAlertModel.find({
      _id: { $in: openDocs.map((d) => d._id) },
    }).lean()
    return updatedDocs.map(normalizeDoc)
  }

  const resolved = []
  for (const a of memAlerts) {
    if (
      a.patientId === patientId &&
      a.alertType === 'sensor_rule' &&
      (a.status === 'active' || a.status === 'acknowledged')
    ) {
      a.status = 'reviewed'
      a.updatedAt = now
      a.responseNotes = [
        ...(a.responseNotes || []),
        { author: 'Monitoring System', role: 'staff', note, createdAt: now },
      ]
      resolved.push({ ...a })
    }
  }
  return resolved
}

export async function createAlert(alertData) {
  if (isDatabaseConnected()) {
    const doc = await RespiratoryAlertModel.create(alertData)
    return normalizeDoc(doc)
  }
  const now = new Date()
  const item = {
    ...alertData,
    id: `ralt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: now,
    updatedAt: now,
  }
  memAlerts.unshift(item)
  return item
}

export async function updateAlertById(alertId, update) {
  if (isDatabaseConnected()) {
    const doc = await RespiratoryAlertModel.findByIdAndUpdate(alertId, update, { new: true }).lean()
    return normalizeDoc(doc)
  }
  const idx = memAlerts.findIndex((a) => a.id === alertId)
  if (idx === -1) return null
  const current = { ...memAlerts[idx] }
  if (update.$set) Object.assign(current, update.$set)
  if (update.$push?.responseNotes) {
    current.responseNotes = [...(current.responseNotes || []), update.$push.responseNotes]
  }
  if (update.$push?.relatedReadingIds) {
    const incoming = update.$push.relatedReadingIds?.$each || [update.$push.relatedReadingIds]
    current.relatedReadingIds = [...(current.relatedReadingIds || []), ...incoming]
  }
  current.updatedAt = new Date()
  memAlerts[idx] = current
  return current
}
