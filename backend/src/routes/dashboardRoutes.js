import { Router } from 'express'
import {
  DEMO_ACTIVITY,
  DEMO_ALERTS,
  DEMO_APPOINTMENTS,
  DEMO_DEPARTMENTS,
  DEMO_EVACUATION_SCENARIOS,
  DEMO_PATIENTS,
  DEMO_ROOMS,
  DEMO_STAFF,
} from '../data/demoSeed.js'
import { requireRole } from '../middleware/authMiddleware.js'
import { listZones } from '../services/crowdStore.js'
import { submitPatientSymptom } from '../services/monitoringEngine.js'
import { getAlerts, getReadingsForPatient } from '../services/respiratoryStore.js'
import { emitNewAlert, resolvePatientIdForAuth } from '../services/socketService.js'

const router = Router()

const alertsStore = [...DEMO_ALERTS]

router.get('/patient', requireRole('patient'), async (req, res, next) => {
  try {
    const patientId = resolvePatientIdForAuth(req.auth) || 'pat-1'
    const patient = DEMO_PATIENTS.find((p) => p.id === patientId) || DEMO_PATIENTS[0]
    const appointments = DEMO_APPOINTMENTS.filter((a) => a.patientId === patient.id)
    const room = DEMO_ROOMS.find((r) => r.id === patient.roomId) || null
    const assignedDoctor = DEMO_STAFF.find((s) => s.id === patient.assignedDoctorId) || DEMO_STAFF[0]
    const department = DEMO_DEPARTMENTS.find((d) => d.id === patient.departmentId) || DEMO_DEPARTMENTS[0]

    const [readings, respAlerts] = await Promise.all([
      getReadingsForPatient(patient.id, { limit: 10 }),
      getAlerts({ patientId: patient.id, limit: 10 }),
    ])

    res.json({
      isDemo: true,
      patient,
      assignedDoctor,
      department,
      room,
      appointments,
      monitoringOverview: {
        status: respAlerts.some((a) => a.status === 'active' && a.priority === 'high_priority')
          ? 'critical'
          : respAlerts.some((a) => a.status === 'active')
            ? 'attention'
            : 'normal',
        sensorState: readings.length ? 'simulated-active' : 'missing',
        note: 'Simulated respiratory monitoring is active (Part 2). Values are marked SIMULATED for demonstration.',
      },
      notifications: alertsStore.filter((a) => a.targetRoles.includes('patient')),
    })
  } catch (err) {
    next(err)
  }
})

router.post('/patient/sos', requireRole('patient'), async (req, res, next) => {
  try {
    const patientId = resolvePatientIdForAuth(req.auth) || 'pat-1'
    const {
      location = 'Floor 2 · Room 204',
      note = 'Patient requested immediate bedside assistance.',
      symptoms = ['Difficulty breathing'],
    } = req.body || {}

    const legacyAlert = {
      id: `alt-sos-${Date.now()}`,
      title: 'Patient SOS Assistance Requested (Demo)',
      description: note,
      category: 'sos',
      severity: 'critical',
      status: 'active',
      location,
      patientId,
      targetRoles: ['patient', 'staff', 'admin'],
      timestamp: 'Just now',
      isDemo: true,
    }
    alertsStore.unshift(legacyAlert)

    const result = await submitPatientSymptom({
      patientId,
      symptoms: Array.isArray(symptoms) && symptoms.length ? symptoms : ['Difficulty breathing'],
      reportedSeverity: 'severe',
      notes: note,
      isSos: true,
    })

    emitNewAlert({ alert: result.alert, monitoringStatus: result.monitoringStatus })

    res.status(201).json({ ok: true, alert: result.alert })
  } catch (err) {
    next(err)
  }
})

function mapZonesToLegacyCrowdCards(zones) {
  return zones.slice(0, 4).map((z) => ({
    id: z.zoneId,
    zoneCode: z.zoneId.toUpperCase(),
    name: z.zoneName,
    floor: z.floor,
    currentCount: z.currentOccupancy,
    maxCapacity: z.capacity,
    densityLevel: z.crowdStatus === 'high' ? 'high' : z.crowdStatus === 'medium' ? 'moderate' : 'low',
    cameraFeedStatus: z.isSimulated ? 'standby' : 'active',
    isDemo: z.isSimulated,
  }))
}

router.get('/staff', requireRole('staff'), async (_req, res, next) => {
  try {
    const staffMember = DEMO_STAFF[0]
    const [respAlerts, zones] = await Promise.all([
      getAlerts({ status: 'active', limit: 50 }),
      listZones(),
    ])
    const legacyActive = alertsStore.filter((a) => a.status === 'active' && a.targetRoles.includes('staff'))

    res.json({
      isDemo: true,
      staffMember,
      appointmentsToday: DEMO_APPOINTMENTS.filter((a) => a.scheduledAt === 'Today'),
      patients: DEMO_PATIENTS,
      alerts: alertsStore.filter((a) => a.targetRoles.includes('staff')),
      activeAlertCount: Math.max(respAlerts.length, legacyActive.length),
      respiratoryAlertCount: respAlerts.length,
      crowdZones: mapZonesToLegacyCrowdCards(zones),
      recentActivity: DEMO_ACTIVITY,
    })
  } catch (err) {
    next(err)
  }
})

router.get('/admin', requireRole('admin'), async (_req, res, next) => {
  try {
    const totalBeds = DEMO_DEPARTMENTS.reduce((sum, d) => sum + d.totalBeds, 0)
    const occupiedBeds = DEMO_DEPARTMENTS.reduce((sum, d) => sum + d.occupiedBeds, 0)
    const [respAlerts, zones] = await Promise.all([
      getAlerts({ status: 'active', limit: 50 }),
      listZones(),
    ])

    res.json({
      isDemo: true,
      kpis: {
        totalPatients: 1248,
        availableDoctors: DEMO_STAFF.filter((s) => s.availability !== 'off_duty').length + 26,
        appointmentsToday: 142,
        occupancyPercent: Math.round((occupiedBeds / totalBeds) * 100),
        occupiedBeds,
        totalBeds,
        activeAlertsCount: respAlerts.length,
      },
      departments: DEMO_DEPARTMENTS,
      crowdZones: mapZonesToLegacyCrowdCards(zones),
      alerts: alertsStore,
      recentActivity: DEMO_ACTIVITY,
      evacuationScenarios: DEMO_EVACUATION_SCENARIOS,
    })
  } catch (err) {
    next(err)
  }
})

router.patch('/alerts/:id/acknowledge', requireRole('staff', 'admin'), (req, res) => {
  const alert = alertsStore.find((a) => a.id === req.params.id)
  if (!alert) {
    return res.status(404).json({ error: 'Alert not found.' })
  }
  alert.status = 'acknowledged'
  return res.json({ ok: true, alert })
})

export default router
