import {
  createAlert,
  createReading,
  createSymptomReport,
  findActiveSensorEpisode,
  getAlerts,
  getProfileByPatientId,
  getReadingsForPatient,
  resolveActiveSensorEpisodes,
  updateAlertById,
  updateProfile,
} from './respiratoryStore.js'
import { createPersistentNotification } from './notificationStore.js'

const PRIORITY_RANK = { normal: 0, attention: 1, high_priority: 2 }
const cleanStreakByPatient = new Map()

function highestPriority(alerts) {
  let max = 'normal'
  for (const a of alerts) {
    if (a.status === 'active' && PRIORITY_RANK[a.priority] > PRIORITY_RANK[max]) {
      max = a.priority
    }
  }
  return max
}

export async function refreshPatientMonitoringStatus(patientId) {
  const activeAlerts = await getAlerts({ patientId, status: 'active' })
  const nextStatus = highestPriority(activeAlerts)
  await updateProfile(patientId, { monitoringStatus: nextStatus })
  return nextStatus
}

function evaluateReadingAgainstRules(reading, recentSameParam, profile) {
  const rules = profile.configuredMonitoringRules || {}
  const ref = profile.referenceValues || {}
  const val = Number(reading.value)

  if (reading.parameterType === 'spo2') {
    if (val < rules.spo2HighPriorityBelow) {
      return {
        priority: 'high_priority',
        reason: `${reading.simulated ? 'Simulated ' : ''}SpO₂ dropped below configured high-priority limit`,
        recordedValue: `${val} %`,
        configuredRule: `${rules.profileName}: SpO₂ < ${rules.spo2HighPriorityBelow}%`,
      }
    }
    if (val < rules.spo2AttentionBelow) {
      return {
        priority: 'attention',
        reason: `${reading.simulated ? 'Simulated ' : ''}SpO₂ below configured attention range`,
        recordedValue: `${val} %`,
        configuredRule: `${rules.profileName}: SpO₂ < ${rules.spo2AttentionBelow}%`,
      }
    }
    // Check trend drop >= 4% over recent 3 readings
    if (recentSameParam.length >= 2) {
      const oldest = Number(recentSameParam[recentSameParam.length - 1].value)
      if (oldest - val >= 4) {
        return {
          priority: 'attention',
          reason: `Downward SpO₂ trend (-${(oldest - val).toFixed(1)}%) detected across recent readings`,
          recordedValue: `${val} % (was ${oldest} %)`,
          configuredRule: `${rules.profileName}: SpO₂ drop ≥ 4% over recent window`,
        }
      }
    }
  }

  if (reading.parameterType === 'respiratory_rate') {
    if (val > rules.rrHighPriorityAbove) {
      return {
        priority: 'high_priority',
        reason: `${reading.simulated ? 'Simulated ' : ''}Respiratory rate exceeded configured high-priority limit`,
        recordedValue: `${val} breaths/min`,
        configuredRule: `${rules.profileName}: RR > ${rules.rrHighPriorityAbove} breaths/min`,
      }
    }
    if (val > rules.rrAttentionAbove) {
      return {
        priority: 'attention',
        reason: `${reading.simulated ? 'Simulated ' : ''}Respiratory rate above configured attention limit`,
        recordedValue: `${val} breaths/min`,
        configuredRule: `${rules.profileName}: RR > ${rules.rrAttentionAbove} breaths/min`,
      }
    }
  }

  if (reading.parameterType === 'heart_rate') {
    if (val > rules.hrHighPriorityAbove) {
      return {
        priority: 'high_priority',
        reason: `${reading.simulated ? 'Simulated ' : ''}Heart rate exceeded configured high-priority limit`,
        recordedValue: `${val} bpm`,
        configuredRule: `${rules.profileName}: HR > ${rules.hrHighPriorityAbove} bpm`,
      }
    }
    if (val > rules.hrAttentionAbove || val < rules.hrAttentionBelow) {
      return {
        priority: 'attention',
        reason: `${reading.simulated ? 'Simulated ' : ''}Heart rate outside configured attention range`,
        recordedValue: `${val} bpm`,
        configuredRule: `${rules.profileName}: HR ${rules.hrAttentionBelow}–${rules.hrAttentionAbove} bpm`,
      }
    }
  }

  if (reading.parameterType === 'pef' && ref.pefBaselineLpm) {
    const dropPct = ((ref.pefBaselineLpm - val) / ref.pefBaselineLpm) * 100
    if (dropPct >= rules.pefDropPercentAttention) {
      return {
        priority: dropPct >= 35 ? 'high_priority' : 'attention',
        reason: `Peak Expiratory Flow dropped ${Math.round(dropPct)}% below personal reference (${ref.pefBaselineLpm} L/min)`,
        recordedValue: `${val} L/min`,
        configuredRule: `Personal PEF Reference Drop ≥ ${rules.pefDropPercentAttention}%`,
      }
    }
  }

  return null
}

export async function ingestSensorReading({
  patientId,
  parameterType,
  value,
  unit,
  source,
  simulated = true,
  recordedAt = new Date(),
}) {
  const profile = await getProfileByPatientId(patientId)
  if (!profile) {
    throw new Error(`Unknown patient monitoring profile: ${patientId}`)
  }

  const recentSameParam = await getReadingsForPatient(patientId, { parameterType, limit: 3 })
  const savedReading = await createReading({
    patientId,
    parameterType,
    value: Number(value),
    unit,
    source,
    simulated,
    recordedAt,
  })

  const evaluation = evaluateReadingAgainstRules(savedReading, recentSameParam, profile)
  const { alert, alertCreated, alertUpdated } = await applyEpisodeEvaluation(profile, {
    evaluations: evaluation ? [{ ...evaluation, parameterType, reading: savedReading }] : [],
    savedReadings: [savedReading],
  })

  const monitoringStatus = await refreshPatientMonitoringStatus(patientId)
  return { reading: savedReading, alert, alertCreated, alertUpdated, monitoringStatus }
}

function buildVitalSummary(savedReadings) {
  const byParam = new Map(savedReadings.map((r) => [r.parameterType, r]))
  const parts = []
  if (byParam.has('spo2')) parts.push(`SpO₂ ${byParam.get('spo2').value}%`)
  if (byParam.has('heart_rate')) parts.push(`HR ${byParam.get('heart_rate').value} bpm`)
  if (byParam.has('respiratory_rate')) parts.push(`RR ${byParam.get('respiratory_rate').value}/min`)
  if (byParam.has('pef')) parts.push(`PEF ${byParam.get('pef').value} L/min`)
  return parts.join(' · ')
}

async function applyEpisodeEvaluation(
  profile,
  { evaluations, savedReadings, resolveImmediatelyOnNormal = false },
) {
  const patientId = profile.patientId
  const batchIds = savedReadings.map((r) => r.id).filter(Boolean)
  const existingEpisode = await findActiveSensorEpisode(patientId)

  if (!evaluations.length) {
    const nextStreak = (cleanStreakByPatient.get(patientId) || 0) + 1
    cleanStreakByPatient.set(patientId, nextStreak)

    if (existingEpisode && (resolveImmediatelyOnNormal || nextStreak >= 2)) {
      const resolvedList = await resolveActiveSensorEpisodes(
        patientId,
        'Vitals returned to normal range; automated monitoring episode resolved.',
      )
      return { alert: resolvedList[0] || null, alertCreated: false, alertUpdated: resolvedList.length > 0 }
    }
    return { alert: null, alertCreated: false, alertUpdated: false }
  }

  cleanStreakByPatient.set(patientId, 0)

  // Choose highest-severity breach across the batch (prefer SpO2 on ties)
  const sorted = [...evaluations].sort((a, b) => {
    const rankDiff = (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0)
    if (rankDiff !== 0) return rankDiff
    if (a.parameterType === 'spo2') return -1
    if (b.parameterType === 'spo2') return 1
    return 0
  })
  const primary = sorted[0]
  const vitalSummary = buildVitalSummary(savedReadings) || primary.recordedValue
  const isCritical = primary.priority === 'high_priority'
  const reason = isCritical
    ? `CRITICAL RESPIRATORY ALERT — AUTOMATICALLY GENERATED: ${primary.reason} (${vitalSummary})`
    : `Respiratory Warning (SIMULATED): ${primary.reason} (${vitalSummary})`

  if (existingEpisode) {
    const existingRank = PRIORITY_RANK[existingEpisode.priority] || 0
    const nextRank = PRIORITY_RANK[primary.priority] || 0

    // Upgrade Warning -> Critical inside the same active episode (re-opens alert for Nurse review)
    if (nextRank > existingRank) {
      const escalated = await updateAlertById(existingEpisode.id, {
        $set: {
          priority: primary.priority,
          status: 'active',
          acknowledgedAt: null,
          acknowledgedBy: null,
          triggerParameter: primary.parameterType,
          triggeringReason: reason,
          recordedValue: vitalSummary,
          configuredRule: primary.configuredRule,
        },
        $push: { relatedReadingIds: { $each: batchIds } },
      })
      await createPersistentNotification({
        eventId: `resp-critical-${escalated.id}`,
        eventType: 'respiratory_critical',
        title: 'CRITICAL RESPIRATORY ALERT — AUTOMATICALLY GENERATED',
        description: `${profile.patientName} (${profile.assignedRoom?.roomNumber || 'Room'}): ${vitalSummary}`,
        priority: 'critical',
        relatedPatientId: patientId,
        relatedModule: 'respiratory',
        relatedAlertId: escalated.id,
        targetRoles: ['patient', 'staff', 'admin'],
        isSimulated: true,
      })
      return { alert: escalated, alertCreated: false, alertUpdated: true }
    }

    // Same or lower priority within an open episode -> deduplicate without creating duplicate notifications
    const updateSet = { recordedValue: vitalSummary }
    if (nextRank === existingRank) {
      updateSet.triggeringReason = reason
    }
    const updated = await updateAlertById(existingEpisode.id, {
      $set: updateSet,
      $push: { relatedReadingIds: { $each: batchIds } },
    })
    return { alert: updated, alertCreated: false, alertUpdated: true }
  }

  // Start a brand-new episode alert
  const created = await createAlert({
    patientId: profile.patientId,
    patientCode: profile.patientCode,
    patientName: profile.patientName,
    departmentName: profile.departmentName,
    roomId: profile.assignedRoom.roomId,
    roomNumber: profile.assignedRoom.roomNumber,
    floor: profile.assignedRoom.floor,
    alertType: 'sensor_rule',
    priority: primary.priority,
    triggeringReason: reason,
    triggerParameter: primary.parameterType,
    recordedValue: vitalSummary,
    configuredRule: primary.configuredRule,
    relatedReadingIds: batchIds,
    status: 'active',
    acknowledgedAt: null,
    acknowledgedBy: null,
    responseNotes: [],
  })

  await createPersistentNotification({
    eventId: isCritical ? `resp-critical-${created.id}` : `resp-attention-${created.id}`,
    eventType: isCritical ? 'respiratory_critical' : 'respiratory_warning',
    title: isCritical
      ? 'CRITICAL RESPIRATORY ALERT — AUTOMATICALLY GENERATED'
      : `Respiratory Warning — ${profile.patientCode}`,
    description: `${profile.patientName} (${profile.assignedRoom?.roomNumber || 'Room'}): ${vitalSummary}`,
    priority: isCritical ? 'critical' : 'warning',
    relatedPatientId: patientId,
    relatedModule: 'respiratory',
    relatedAlertId: created.id,
    targetRoles: isCritical ? ['patient', 'staff', 'admin'] : ['patient', 'staff'],
    isSimulated: true,
  })

  return { alert: created, alertCreated: true, alertUpdated: false }
}

export async function ingestReadingBatch({
  patientId,
  readings,
  simulated = true,
  recordedAt = new Date(),
  resolveImmediatelyOnNormal = false,
}) {
  const profile = await getProfileByPatientId(patientId)
  if (!profile) {
    throw new Error(`Unknown patient monitoring profile: ${patientId}`)
  }

  const recentSpo2 = await getReadingsForPatient(patientId, { parameterType: 'spo2', limit: 3 })
  const savedReadings = []
  const evaluations = []

  for (const item of readings) {
    const saved = await createReading({
      patientId,
      parameterType: item.parameterType,
      value: Number(item.value),
      unit: item.unit,
      source: item.source,
      simulated,
      recordedAt,
    })
    savedReadings.push(saved)
    const evalResult = evaluateReadingAgainstRules(
      saved,
      item.parameterType === 'spo2' ? recentSpo2 : [],
      profile,
    )
    if (evalResult) {
      evaluations.push({ ...evalResult, parameterType: item.parameterType, reading: saved })
    }
  }

  const { alert, alertCreated, alertUpdated } = await applyEpisodeEvaluation(profile, {
    evaluations,
    savedReadings,
    resolveImmediatelyOnNormal,
  })

  const monitoringStatus = await refreshPatientMonitoringStatus(patientId)
  return { readings: savedReadings, alert, alertCreated, alertUpdated, monitoringStatus }
}

export async function submitPatientSymptom({
  patientId,
  symptoms,
  reportedSeverity,
  notes = '',
  isSos = false,
}) {
  const profile = await getProfileByPatientId(patientId)
  if (!profile) {
    throw new Error(`Unknown patient monitoring profile: ${patientId}`)
  }

  const savedReport = await createSymptomReport({
    patientId,
    symptoms,
    reportedSeverity,
    notes,
    isSos,
    reportedAt: new Date(),
    status: 'submitted',
  })

  const isHighPriority =
    isSos ||
    reportedSeverity === 'severe' ||
    (symptoms.includes('Difficulty breathing') && symptoms.includes('Chest tightness'))

  const priority = isHighPriority ? 'high_priority' : 'attention'
  const symptomSummary = symptoms.length ? symptoms.join(', ') : 'Breathing discomfort reported'

  const alert = await createAlert({
    patientId: profile.patientId,
    patientCode: profile.patientCode,
    patientName: profile.patientName,
    departmentName: profile.departmentName,
    roomId: profile.assignedRoom.roomId,
    roomNumber: profile.assignedRoom.roomNumber,
    floor: profile.assignedRoom.floor,
    alertType: isSos ? 'sos_request' : 'symptom_report',
    priority,
    triggeringReason: isSos
      ? `Patient SOS Request: ${symptomSummary}`
      : `Patient-reported symptoms (${reportedSeverity}): ${symptomSummary}`,
    triggerParameter: 'patient_symptom',
    recordedValue: `${reportedSeverity.toUpperCase()} · ${symptomSummary}`,
    configuredRule: isSos
      ? 'Direct Patient SOS Escalation (Independent of Sensor Telemetry)'
      : 'Patient Symptom Report Review Rule',
    relatedReadingIds: [],
    status: 'active',
    acknowledgedAt: null,
    acknowledgedBy: null,
    responseNotes: notes
      ? [{ author: profile.patientName, role: 'patient', note: notes, createdAt: new Date() }]
      : [],
  })

  const monitoringStatus = await refreshPatientMonitoringStatus(patientId)
  await createPersistentNotification({
    eventId: `resp-symp-${alert.id}`,
    eventType: isSos ? 'sos_request' : 'symptom_report',
    title: isSos ? `Patient SOS Request — ${profile.patientCode}` : `Symptom Report — ${profile.patientCode}`,
    description: `${profile.patientName}: ${symptomSummary}`,
    priority: priority === 'high_priority' ? 'critical' : 'warning',
    relatedPatientId: patientId,
    relatedModule: 'respiratory',
    relatedAlertId: alert.id,
    targetRoles: isSos || priority === 'high_priority' ? ['patient', 'staff', 'admin'] : ['patient', 'staff'],
    isSimulated: true,
  })
  return { report: savedReport, alert, monitoringStatus }
}

export function summarizeLatestParameters(readings, staleMinutes = 30) {
  const latestByParam = {
    spo2: null,
    heart_rate: null,
    respiratory_rate: null,
    pef: null,
  }

  for (const r of readings) {
    if (!latestByParam[r.parameterType]) {
      latestByParam[r.parameterType] = r
    }
  }

  const latestTimestamps = Object.values(latestByParam)
    .filter(Boolean)
    .map((r) => new Date(r.recordedAt).getTime())

  const mostRecentTs = latestTimestamps.length ? Math.max(...latestTimestamps) : null
  const ageMinutes = mostRecentTs ? (Date.now() - mostRecentTs) / 60_000 : null
  const isMissingOrStale = mostRecentTs === null || ageMinutes > staleMinutes

  return {
    latestByParam,
    mostRecentAt: mostRecentTs ? new Date(mostRecentTs).toISOString() : null,
    ageMinutes: ageMinutes !== null ? Math.round(ageMinutes) : null,
    isMissingOrStale,
  }
}
