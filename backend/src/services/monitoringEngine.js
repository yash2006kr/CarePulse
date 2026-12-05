import {
  createAlert,
  createReading,
  createSymptomReport,
  findActiveSensorAlert,
  getAlerts,
  getProfileByPatientId,
  getReadingsForPatient,
  updateAlertById,
  updateProfile,
} from './respiratoryStore.js'

const PRIORITY_RANK = { normal: 0, attention: 1, high_priority: 2 }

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
  let alert = null
  let alertCreated = false

  if (evaluation) {
    const existingActive = await findActiveSensorAlert(patientId, parameterType, evaluation.priority)
    if (existingActive) {
      alert = await updateAlertById(existingActive.id, {
        $set: {
          recordedValue: evaluation.recordedValue,
          triggeringReason: evaluation.reason,
        },
        $push: { relatedReadingIds: savedReading.id },
      })
    } else {
      alert = await createAlert({
        patientId: profile.patientId,
        patientCode: profile.patientCode,
        patientName: profile.patientName,
        departmentName: profile.departmentName,
        roomId: profile.assignedRoom.roomId,
        roomNumber: profile.assignedRoom.roomNumber,
        floor: profile.assignedRoom.floor,
        alertType: 'sensor_rule',
        priority: evaluation.priority,
        triggeringReason: evaluation.reason,
        triggerParameter: parameterType,
        recordedValue: evaluation.recordedValue,
        configuredRule: evaluation.configuredRule,
        relatedReadingIds: [savedReading.id],
        status: 'active',
        acknowledgedAt: null,
        acknowledgedBy: null,
        responseNotes: [],
      })
      alertCreated = true
    }
  }

  // Note: Existing alerts are NEVER deleted or resolved automatically when a new normal reading arrives.
  const monitoringStatus = await refreshPatientMonitoringStatus(patientId)
  return { reading: savedReading, alert, alertCreated, monitoringStatus }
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
