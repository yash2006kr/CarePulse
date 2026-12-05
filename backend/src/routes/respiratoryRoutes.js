import { Router } from 'express'
import { requireRole } from '../middleware/authMiddleware.js'
import {
  ingestSensorReading,
  refreshPatientMonitoringStatus,
  submitPatientSymptom,
  summarizeLatestParameters,
} from '../services/monitoringEngine.js'
import {
  getAlertById,
  getAlerts,
  getAllProfiles,
  getProfileByPatientId,
  getReadingsForPatient,
  getSymptomsForPatient,
  updateAlertById,
  updateProfile,
} from '../services/respiratoryStore.js'
import { simulationProvider } from '../services/simulationProvider.js'
import { createPersistentNotification } from '../services/notificationStore.js'
import {
  emitAlertUpdated,
  emitNewAlert,
  emitReadingUpdate,
  resolvePatientIdForAuth,
} from '../services/socketService.js'

const router = Router()

const VALID_PARAMS = {
  spo2: { unit: '%', min: 50, max: 100, defaultSource: 'Simulated Pulse Oximeter' },
  heart_rate: { unit: 'bpm', min: 25, max: 240, defaultSource: 'Simulated Bedside Monitor' },
  respiratory_rate: {
    unit: 'breaths/min',
    min: 4,
    max: 60,
    defaultSource: 'Simulated Respiratory Band',
  },
  pef: { unit: 'L/min', min: 50, max: 900, defaultSource: 'Manual Peak Flow Entry' },
}

function assertPatientAccess(req, res, targetPatientId) {
  if (req.auth.role === 'staff' || req.auth.role === 'admin') {
    return true
  }
  const ownPatientId = resolvePatientIdForAuth(req.auth)
  if (req.auth.role === 'patient' && ownPatientId === targetPatientId) {
    return true
  }
  res.status(403).json({ error: 'You are not authorised to access another patient’s monitoring record.' })
  return false
}

// GET /api/respiratory/patients — Staff & Admin monitoring roster
router.get('/patients', requireRole('staff', 'admin'), async (_req, res, next) => {
  try {
    const [profiles, allAlerts] = await Promise.all([getAllProfiles(), getAlerts({})])
    const simStatus = simulationProvider.getStatus()

    const items = await Promise.all(
      profiles.map(async (profile) => {
        const readings = await getReadingsForPatient(profile.patientId, { limit: 30 })
        const summary = summarizeLatestParameters(
          readings,
          profile.configuredMonitoringRules?.staleReadingMinutes || 30,
        )
        const patientActiveAlerts = allAlerts.filter(
          (a) => a.patientId === profile.patientId && a.status === 'active',
        )

        return {
          ...profile,
          latestReadings: summary.latestByParam,
          mostRecentAt: summary.mostRecentAt,
          ageMinutes: summary.ageMinutes,
          isMissingOrStale: summary.isMissingOrStale,
          activeAlertCount: patientActiveAlerts.length,
          simulation: simStatus[profile.patientId] || {
            running: false,
            scenario: profile.activeScenario || 'normal',
            tickCount: 0,
          },
        }
      }),
    )

    const overview = {
      totalMonitored: items.length,
      attentionRequired: items.filter((i) => i.monitoringStatus === 'attention').length,
      highPriorityAlerts: allAlerts.filter((a) => a.status === 'active' && a.priority === 'high_priority')
        .length,
      missingOrStaleCount: items.filter((i) => i.isMissingOrStale).length,
    }

    res.json({ isDemo: true, overview, patients: items })
  } catch (err) {
    next(err)
  }
})

// GET /api/respiratory/patients/:patientId — Detailed patient monitoring profile
router.get('/patients/:patientId', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const { patientId } = req.params
    if (!assertPatientAccess(req, res, patientId)) return

    const profile = await getProfileByPatientId(patientId)
    if (!profile) {
      return res.status(404).json({ error: 'Patient monitoring profile not found.' })
    }

    const [readings, symptoms, alerts] = await Promise.all([
      getReadingsForPatient(patientId, { limit: 60 }),
      getSymptomsForPatient(patientId, 20),
      getAlerts({ patientId, limit: 30 }),
    ])

    const summary = summarizeLatestParameters(
      readings,
      profile.configuredMonitoringRules?.staleReadingMinutes || 30,
    )
    const simStatus = simulationProvider.getStatus()[patientId] || {
      running: false,
      scenario: profile.activeScenario || 'normal',
      tickCount: 0,
    }

    res.json({
      isDemo: true,
      profile,
      latestReadings: summary.latestByParam,
      mostRecentAt: summary.mostRecentAt,
      ageMinutes: summary.ageMinutes,
      isMissingOrStale: summary.isMissingOrStale,
      history: {
        spo2: readings.filter((r) => r.parameterType === 'spo2').slice(0, 20).reverse(),
        heart_rate: readings.filter((r) => r.parameterType === 'heart_rate').slice(0, 20).reverse(),
        respiratory_rate: readings
          .filter((r) => r.parameterType === 'respiratory_rate')
          .slice(0, 20)
          .reverse(),
        pef: readings.filter((r) => r.parameterType === 'pef').slice(0, 20).reverse(),
      },
      symptoms,
      alerts,
      simulation: simStatus,
    })
  } catch (err) {
    next(err)
  }
})

// GET /api/respiratory/patients/:patientId/readings
router.get(
  '/patients/:patientId/readings',
  requireRole('patient', 'staff', 'admin'),
  async (req, res, next) => {
    try {
      const { patientId } = req.params
      if (!assertPatientAccess(req, res, patientId)) return
      const parameterType = req.query.parameterType ? String(req.query.parameterType) : undefined
      const readings = await getReadingsForPatient(patientId, { parameterType, limit: 50 })
      res.json({ patientId, readings })
    } catch (err) {
      next(err)
    }
  },
)

// GET /api/respiratory/readings/:patientId/history
router.get(
  '/readings/:patientId/history',
  requireRole('patient', 'staff', 'admin'),
  async (req, res, next) => {
    try {
      const { patientId } = req.params
      if (!assertPatientAccess(req, res, patientId)) return
      const parameterType = req.query.parameterType ? String(req.query.parameterType) : undefined
      const readings = await getReadingsForPatient(patientId, { parameterType, limit: 50 })
      res.json({ patientId, readings: readings.reverse() })
    } catch (err) {
      next(err)
    }
  },
)

// PATCH /api/respiratory/patients/:patientId/profile — Admin/Staff configure demo limits & PEF baseline
router.patch(
  '/patients/:patientId/profile',
  requireRole('staff', 'admin'),
  async (req, res, next) => {
    try {
      const { patientId } = req.params
      const profile = await getProfileByPatientId(patientId)
      if (!profile) return res.status(404).json({ error: 'Patient profile not found.' })

      const { configuredMonitoringRules, referenceValues } = req.body || {}
      const patch = {}

      if (configuredMonitoringRules && typeof configuredMonitoringRules === 'object') {
        patch.configuredMonitoringRules = {
          ...profile.configuredMonitoringRules,
          ...configuredMonitoringRules,
          isDemoProfile: true,
        }
      }

      if (referenceValues && typeof referenceValues === 'object') {
        const pefVal =
          referenceValues.pefBaselineLpm === null || referenceValues.pefBaselineLpm === ''
            ? null
            : Number(referenceValues.pefBaselineLpm)
        if (pefVal !== null && (Number.isNaN(pefVal) || pefVal < 50 || pefVal > 900)) {
          return res.status(400).json({ error: 'PEF baseline must be between 50 and 900 L/min.' })
        }
        patch.referenceValues = {
          ...profile.referenceValues,
          ...referenceValues,
          pefBaselineLpm: pefVal,
        }
      }

      const updated = await updateProfile(patientId, patch)
      res.json({ ok: true, profile: updated })
    } catch (err) {
      next(err)
    }
  },
)

// POST /api/respiratory/readings — Record simulated or manual parameter reading
router.post('/readings', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const { patientId, parameterType, value, source, simulated = true } = req.body || {}
    if (!patientId || !parameterType || value === undefined || value === null) {
      return res.status(400).json({ error: 'patientId, parameterType, and value are required.' })
    }
    if (!assertPatientAccess(req, res, patientId)) return

    const meta = VALID_PARAMS[parameterType]
    if (!meta) {
      return res.status(400).json({ error: `Unsupported parameterType: ${parameterType}` })
    }
    const numValue = Number(value)
    if (!Number.isFinite(numValue) || numValue < meta.min || numValue > meta.max) {
      return res.status(400).json({
        error: `${parameterType} value must be between ${meta.min} and ${meta.max} ${meta.unit}.`,
      })
    }

    const result = await ingestSensorReading({
      patientId,
      parameterType,
      value: numValue,
      unit: meta.unit,
      source: source || meta.defaultSource,
      simulated: Boolean(simulated),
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

    res.status(201).json({ ok: true, ...result })
  } catch (err) {
    next(err)
  }
})

// POST /api/respiratory/symptoms — Submit breathing difficulty report or direct SOS
router.post('/symptoms', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const {
      patientId: requestedPatientId,
      symptoms = [],
      reportedSeverity = 'moderate',
      notes = '',
      isSos = false,
    } = req.body || {}

    const patientId =
      req.auth.role === 'patient' ? resolvePatientIdForAuth(req.auth) : requestedPatientId

    if (!patientId) {
      return res.status(400).json({ error: 'patientId is required.' })
    }
    if (!assertPatientAccess(req, res, patientId)) return

    if (!['mild', 'moderate', 'severe'].includes(reportedSeverity)) {
      return res.status(400).json({ error: 'reportedSeverity must be mild, moderate, or severe.' })
    }
    if (!isSos && (!Array.isArray(symptoms) || symptoms.length === 0) && !String(notes).trim()) {
      return res.status(400).json({ error: 'Please select at least one symptom or add notes.' })
    }

    const result = await submitPatientSymptom({
      patientId,
      symptoms: Array.isArray(symptoms) ? symptoms : [],
      reportedSeverity: isSos ? 'severe' : reportedSeverity,
      notes: String(notes || '').trim(),
      isSos: Boolean(isSos),
    })

    emitNewAlert({
      alert: result.alert,
      monitoringStatus: result.monitoringStatus,
    })

    res.status(201).json({ ok: true, ...result })
  } catch (err) {
    next(err)
  }
})

// GET /api/respiratory/symptoms/:patientId
router.get('/symptoms/:patientId', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const { patientId } = req.params
    if (!assertPatientAccess(req, res, patientId)) return
    const symptoms = await getSymptomsForPatient(patientId, 30)
    res.json({ patientId, symptoms })
  } catch (err) {
    next(err)
  }
})

// GET /api/respiratory/alerts
router.get('/alerts', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const status = req.query.status ? String(req.query.status) : undefined
    let patientId = req.query.patientId ? String(req.query.patientId) : undefined

    if (req.auth.role === 'patient') {
      patientId = resolvePatientIdForAuth(req.auth)
    }

    const alerts = await getAlerts({ patientId, status, limit: 100 })
    res.json({ alerts })
  } catch (err) {
    next(err)
  }
})

// GET /api/respiratory/alerts/:alertId
router.get('/alerts/:alertId', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const alert = await getAlertById(req.params.alertId)
    if (!alert) return res.status(404).json({ error: 'Alert not found.' })
    if (!assertPatientAccess(req, res, alert.patientId)) return
    res.json({ alert })
  } catch (err) {
    next(err)
  }
})

// POST /api/respiratory/alerts/:alertId/acknowledge
router.post('/alerts/:alertId/acknowledge', requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const existing = await getAlertById(req.params.alertId)
    if (!existing) return res.status(404).json({ error: 'Alert not found.' })

    const { acknowledgedBy = 'Medical Staff', note } = req.body || {}
    const update = {
      $set: {
        status: 'acknowledged',
        acknowledgedAt: new Date(),
        acknowledgedBy,
      },
    }
    if (note && String(note).trim()) {
      update.$push = {
        responseNotes: {
          author: acknowledgedBy,
          role: req.auth.role,
          note: String(note).trim(),
          createdAt: new Date(),
        },
      }
    }

    const updated = await updateAlertById(req.params.alertId, update)
    const monitoringStatus = await refreshPatientMonitoringStatus(existing.patientId)
    emitAlertUpdated({ alert: updated, monitoringStatus })

    await createPersistentNotification({
      eventId: `resp-ack-${updated.id}-${existing.priority}`,
      eventType: 'respiratory_acknowledged',
      title: `Alert Acknowledged — ${updated.patientCode}`,
      description: `${acknowledgedBy} acknowledged ${existing.priority === 'high_priority' ? 'critical' : 'warning'} respiratory episode for ${updated.patientName}.`,
      priority: 'info',
      relatedPatientId: updated.patientId,
      relatedModule: 'respiratory',
      relatedAlertId: updated.id,
      targetRoles: ['patient'],
      isSimulated: true,
    })

    res.json({ ok: true, alert: updated, monitoringStatus })
  } catch (err) {
    next(err)
  }
})

// POST /api/respiratory/alerts/:alertId/notes
router.post('/alerts/:alertId/notes', requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const existing = await getAlertById(req.params.alertId)
    if (!existing) return res.status(404).json({ error: 'Alert not found.' })

    const { author = 'Medical Staff', note, markReviewed = false } = req.body || {}
    if (!note || !String(note).trim()) {
      return res.status(400).json({ error: 'Response note cannot be empty.' })
    }

    const update = {
      $push: {
        responseNotes: {
          author,
          role: req.auth.role,
          note: String(note).trim(),
          createdAt: new Date(),
        },
      },
    }
    if (markReviewed) {
      update.$set = {
        status: 'reviewed',
        acknowledgedAt: existing.acknowledgedAt || new Date(),
        acknowledgedBy: existing.acknowledgedBy || author,
      }
    }

    const updated = await updateAlertById(req.params.alertId, update)
    const monitoringStatus = await refreshPatientMonitoringStatus(existing.patientId)
    emitAlertUpdated({ alert: updated, monitoringStatus })

    await createPersistentNotification({
      eventId: `resp-ack-${updated.id}-${existing.priority}`,
      eventType: 'respiratory_acknowledged',
      title: `Alert Acknowledged — ${updated.patientCode}`,
      description: `${acknowledgedBy} acknowledged ${existing.priority === 'high_priority' ? 'critical' : 'warning'} respiratory episode for ${updated.patientName}.`,
      priority: 'info',
      relatedPatientId: updated.patientId,
      relatedModule: 'respiratory',
      relatedAlertId: updated.id,
      targetRoles: ['patient'],
      isSimulated: true,
    })

    res.json({ ok: true, alert: updated, monitoringStatus })
  } catch (err) {
    next(err)
  }
})

// Simulation controls
router.get('/simulation/status', requireRole('patient', 'staff', 'admin'), (_req, res) => {
  res.json({ active: simulationProvider.getStatus() })
})

router.post('/simulation/start', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const requestedPatientId = req.body?.patientId || 'pat-1'
    const patientId =
      req.auth.role === 'patient' ? resolvePatientIdForAuth(req.auth) : requestedPatientId
    if (!patientId) {
      return res.status(403).json({ error: 'Patient identity unavailable.' })
    }
    const scenario = req.body?.scenario || 'auto_episode'
    const result = await simulationProvider.start(patientId, scenario)
    res.json({ ok: true, ...result })
  } catch (err) {
    next(err)
  }
})

router.post('/simulation/stop', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const requestedPatientId = req.body?.patientId || 'pat-1'
    const patientId =
      req.auth.role === 'patient' ? resolvePatientIdForAuth(req.auth) : requestedPatientId
    if (!patientId) {
      return res.status(403).json({ error: 'Patient identity unavailable.' })
    }
    const result = await simulationProvider.stop(patientId)
    res.json({ ok: true, ...result })
  } catch (err) {
    next(err)
  }
})

router.post(
  '/simulation/scenario',
  requireRole('patient', 'staff', 'admin'),
  async (req, res, next) => {
    try {
      const { patientId: requestedPatientId = 'pat-1', scenario = 'normal' } = req.body || {}
      const patientId =
        req.auth.role === 'patient' && scenario !== 'reset'
          ? resolvePatientIdForAuth(req.auth)
          : requestedPatientId
      const result = await simulationProvider.triggerScenario(patientId, scenario)
      res.json(result)
    } catch (err) {
      next(err)
    }
  },
)

// GET /api/respiratory/admin/overview — Role-scoped aggregate summary for Hospital Administrator
router.get('/admin/overview', requireRole('admin'), async (_req, res, next) => {
  try {
    const [profiles, alerts] = await Promise.all([getAllProfiles(), getAlerts({ limit: 100 })])
    const deptMap = new Map()

    for (const p of profiles) {
      const cur = deptMap.get(p.departmentId) || {
        departmentId: p.departmentId,
        departmentName: p.departmentName,
        enrolledPatients: 0,
        attentionCount: 0,
        highPriorityCount: 0,
      }
      cur.enrolledPatients += 1
      if (p.monitoringStatus === 'attention') cur.attentionCount += 1
      if (p.monitoringStatus === 'high_priority') cur.highPriorityCount += 1
      deptMap.set(p.departmentId, cur)
    }

    const statusDistribution = {
      active: alerts.filter((a) => a.status === 'active').length,
      acknowledged: alerts.filter((a) => a.status === 'acknowledged').length,
      reviewed: alerts.filter((a) => a.status === 'reviewed').length,
    }

    res.json({
      isDemo: true,
      enrolledPatients: profiles.length,
      activeAlertsCount: statusDistribution.active,
      statusDistribution,
      departmentOverview: Array.from(deptMap.values()),
      recentAlertActivity: alerts.slice(0, 8).map((a) => ({
        id: a.id,
        patientCode: a.patientCode,
        departmentName: a.departmentName,
        roomNumber: a.roomNumber,
        alertType: a.alertType,
        priority: a.priority,
        status: a.status,
        createdAt: a.createdAt,
        acknowledgedBy: a.acknowledgedBy,
      })),
      profilesSummary: profiles.map((p) => ({
        patientId: p.patientId,
        patientCode: p.patientCode,
        departmentName: p.departmentName,
        roomNumber: p.assignedRoom.roomNumber,
        configuredMonitoringRules: p.configuredMonitoringRules,
        referenceValues: p.referenceValues,
      })),
    })
  } catch (err) {
    next(err)
  }
})

export default router
