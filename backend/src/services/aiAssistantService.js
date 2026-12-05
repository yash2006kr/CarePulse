import { GoogleGenAI } from '@google/genai'
import { listCrowdAlerts, listZones } from './crowdStore.js'
import { listEmergencyExits, listEvacuationScenarios } from './emergencyStore.js'
import {
  listAppointments,
  listDepartments,
  listDoctors,
  listFloors,
  listRooms,
} from './hospitalStore.js'
import { summarizeLatestParameters } from './monitoringEngine.js'
import { getPatientPreferences } from './notificationStore.js'
import {
  getAlerts,
  getAllProfiles,
  getProfileByPatientId,
  getReadingsForPatient,
} from './respiratoryStore.js'
import { resolvePatientIdForAuth } from './socketService.js'

const DEFAULT_MODEL = 'gemini-3.8-flash'

let cachedClient = null
let cachedKey = null

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the CarePulse backend.')
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey })
    cachedKey = apiKey
  }
  return cachedClient
}

async function buildRoleContextSnapshot(auth) {
  const [floors, departments, rooms, doctors, zones, exits] = await Promise.all([
    listFloors(),
    listDepartments(),
    listRooms(),
    listDoctors(),
    listZones(),
    listEmergencyExits(),
  ])

  const floorSummary = floors
    .map((f) => `${f.floorName} (${f.floorCode})`)
    .join(', ')

  const deptSummary = departments
    .slice(0, 12)
    .map((d) => `${d.departmentName} (${d.floorId})`)
    .join(', ')

  const crowdSummary = zones
    .map(
      (z) =>
        `${z.zoneName} [${z.floor}]: ${z.currentOccupancy}/${z.capacity} (${Math.round((z.occupancyRatio || 0) * 100)}%, status=${z.crowdStatus})`,
    )
    .join('; ')

  const exitSummary = exits
    .map((e) => `${e.exitName} -> ${e.assemblyPointName} [${e.exitStatus}]`)
    .join('; ')

  const doctorSummary = doctors
    .slice(0, 12)
    .map(
      (d) =>
        `${d.fullName} (${d.specialization}, ${d.departmentName || d.departmentId || 'Hospital'}, room=${d.roomNumber || d.roomId || 'OPD'})`,
    )
    .join('; ')

  const baseHospitalInfo = [
    `Hospital Floors: ${floorSummary || 'Ground Floor, Floor 1, Floor 2'}`,
    `Departments: ${deptSummary}`,
    `Doctors: ${doctorSummary}`,
    `Live Zone Crowd Occupancy: ${crowdSummary}`,
    `Emergency Exits & Assembly Points: ${exitSummary}`,
    `Sample Rooms: ${rooms
      .slice(0, 15)
      .map((r) => `Room ${r.roomNumber} (${r.roomName}, ${r.floorId})`)
      .join('; ')}`,
  ]

  if (auth.role === 'patient') {
    const patientId = resolvePatientIdForAuth(auth) || 'pat-1'
    const [profile, readings, respAlerts, appts, prefs] = await Promise.all([
      getProfileByPatientId(patientId),
      getReadingsForPatient(patientId, { limit: 20 }),
      getAlerts({ patientId, limit: 5 }),
      listAppointments({ patientId }),
      getPatientPreferences(patientId),
    ])

    const { latestByParam } = summarizeLatestParameters(readings)
    const vitalsText = ['spo2', 'heart_rate', 'respiratory_rate', 'pef']
      .map((k) => (latestByParam[k] ? `${k}: ${latestByParam[k].value} ${latestByParam[k].unit} (SIMULATED)` : null))
      .filter(Boolean)
      .join(', ')

    return [
      `Active User Role: PATIENT (${profile?.patientName || 'Aarav Sharma'}, ${profile?.patientCode || 'PT-2048'}, Room ${profile?.assignedRoom?.roomNumber || '204'})`,
      `Preferred Alert Language: ${prefs?.preferredAlertLanguage || 'English'} (respond/summarize alerts in this language when appropriate or requested)`,
      `Monitoring Status: ${profile?.monitoringStatus || 'normal'}`,
      `Latest Respiratory Readings: ${vitalsText || 'No simulated readings yet'}`,
      `Recent Patient Alerts: ${respAlerts.map((a) => `${a.priority}/${a.status}: ${a.triggeringReason}`).join(' | ') || 'None'}`,
      `Patient Appointments: ${appts.map((a) => `${a.appointmentDate} ${a.startTime} w/ ${a.doctorName} (${a.departmentName}, ${a.status})`).join(' | ') || 'None'}`,
      ...baseHospitalInfo,
    ].join('\n')
  }

  if (auth.role === 'staff') {
    const [profiles, activeRespAlerts, crowdAlerts] = await Promise.all([
      getAllProfiles(),
      getAlerts({ status: 'active', limit: 20 }),
      listCrowdAlerts({ status: 'active' }),
    ])

    return [
      `Active User Role: MEDICAL STAFF (Nurse/Doctor Shift Portal)`,
      `Monitored Patients: ${profiles.map((p) => `${p.patientName} (${p.patientCode}, Room ${p.assignedRoom?.roomNumber}, status=${p.monitoringStatus})`).join('; ')}`,
      `Active Respiratory Alerts (${activeRespAlerts.length}): ${activeRespAlerts.map((a) => `${a.patientName} [${a.priority}]: ${a.triggeringReason}`).join(' | ') || 'None'}`,
      `Active Crowd Alerts (${crowdAlerts.length}): ${crowdAlerts.map((c) => `${c.zoneName}: ${c.triggeringReason}`).join(' | ') || 'None'}`,
      ...baseHospitalInfo,
    ].join('\n')
  }

  // Hospital Administrator scope (facility operations, crowd management, 3D layout & 3D evacuation — no clinical respiratory triage)
  const [crowdAlerts, scenarios] = await Promise.all([
    listCrowdAlerts({ status: 'active' }),
    listEvacuationScenarios(),
  ])

  return [
    `Active User Role: HOSPITAL ADMINISTRATOR (Facility, Crowd & 3D Fire Evacuation Operations)`,
    `Active Crowd Alerts (${crowdAlerts.length}): ${crowdAlerts.map((c) => `${c.zoneName}: ${c.triggeringReason}`).join(' | ') || 'None'}`,
    `3D Evacuation Scenarios: ${scenarios.map((s) => `${s.scenarioName} (${s.scenarioStatus}, floor=${s.affectedFloorNumber})`).join('; ') || 'Default Hospital Clinical Block H'}`,
    ...baseHospitalInfo,
  ].join('\n')
}

function buildSystemInstruction(role, contextSnapshot) {
  const scopeNote =
    role === 'patient'
      ? 'Assist the patient/visitor with hospital wayfinding (suggesting the 3D Hospital Map), appointment scheduling info, crowd waiting areas, emergency exit guidance, and explaining their SIMULATED respiratory metrics in plain, reassuring language. Never give definitive medical diagnoses or prescribe medication; advise contacting their nurse/doctor or seeking immediate care for urgent symptoms.'
      : role === 'staff'
        ? 'Assist clinical staff (doctors/nurses) with patient respiratory monitoring summaries, triage prioritization, zone crowding, doctor/room locations, and evacuation readiness. Clearly note that demo vital telemetry is simulated and support clinical workflow without replacing clinical judgment.'
        : 'Assist the hospital administrator with facility occupancy, department coordination, crowd congestion management, 3D Hospital Map/Layout, and 3D Fire Evacuation Simulation scenarios/exits. Focus strictly on hospital operations, crowd density, layout, and emergency simulation.'

  return [
    'You are CarePulse AI, the built-in smart hospital assistant inside CarePulse.',
    scopeNote,
    'Rules: Be concise, accurate, structured (short bullets when helpful), and grounded ONLY in the live CarePulse snapshot below plus general healthcare/safety guidance. If data is simulated, keep that clear when asked. Mention specific CarePulse routes when useful (e.g. /hospital/3d-map, /patient/appointments, /patient/respiratory-monitoring, /staff/respiratory-monitoring, /staff/crowd-monitoring, /admin/crowd-management, /admin/emergency-simulation).',
    '',
    '--- LIVE CAREPULSE CONTEXT SNAPSHOT ---',
    contextSnapshot,
  ].join('\n')
}

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY?.trim())
}

export function getGeminiModelName() {
  return DEFAULT_MODEL
}

async function callInteractionSafe(client, params) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await client.interactions.create(params)
    } catch (err) {
      const msg = String(err?.cause?.message || err?.message || '')
      // Guard against @google/genai + Node 22 Undici Request.clone() retry bug
      if (attempt === 0 && (msg.includes('unusable') || msg.includes('APIConnectionError'))) {
        continue
      }
      throw err
    }
  }
  throw new Error('Failed to reach Gemini Interactions API.')
}

export async function generateAssistantReply({ auth, message, previousInteractionId = null }) {
  const client = getGeminiClient()
  const contextSnapshot = await buildRoleContextSnapshot(auth)
  const systemInstruction = buildSystemInstruction(auth.role, contextSnapshot)

  const requestParams = {
    model: DEFAULT_MODEL,
    input: message,
    system_instruction: systemInstruction,
  }
  if (previousInteractionId) {
    requestParams.previous_interaction_id = previousInteractionId
  }

  try {
    const interaction = await callInteractionSafe(client, requestParams)
    return {
      reply:
        interaction.output_text ||
        'I received your message, but no response text was returned. Please try rephrasing.',
      interactionId: interaction.id || null,
      model: DEFAULT_MODEL,
      createdAt: new Date().toISOString(),
    }
  } catch (err) {
    // Retry once without previous_interaction_id if session expired or invalid
    if (previousInteractionId) {
      const retry = await callInteractionSafe(client, {
        model: DEFAULT_MODEL,
        input: message,
        system_instruction: systemInstruction,
      })
      return {
        reply:
          retry.output_text ||
          'I received your message, but no response text was returned. Please try rephrasing.',
        interactionId: retry.id || null,
        model: DEFAULT_MODEL,
        createdAt: new Date().toISOString(),
      }
    }
    throw err
  }
}
