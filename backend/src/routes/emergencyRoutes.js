import { Router } from 'express'
import { requireRole } from '../middleware/authMiddleware.js'
import { listZones } from '../services/crowdStore.js'
import {
  getFloor,
  getRoom,
  listActiveVisitorLocationsForEmergency,
  listFloors,
  listNavNodes,
  listRooms,
} from '../services/hospitalStore.js'
import { getAllProfiles } from '../services/respiratoryStore.js'
import {
  addSimulationOccupant,
  createAcknowledgement,
  getEmergencyIncident,
  getEvacuationScenario,
  listAcknowledgements,
  listEmergencyExits,
  listEmergencyIncidents,
  listEvacuationProgress,
  listEvacuationScenarios,
  listSimulationOccupants,
  updateEmergencyExit,
  updateEvacuationScenario,
  createEvacuationScenario,
} from '../services/emergencyStore.js'
import {
  buildScenarioRoutesSummary,
  buildScenarioRoutingContext,
  getScenarioStatusPayload,
  pauseScenarioSimulation,
  recomputeScenarioPlan,
  resetScenarioSimulation,
  resumeScenarioSimulation,
  routeOccupantWithContext,
  startScenarioSimulation,
} from '../services/evacuationEngine.js'
import { emitRealtimeEvent } from '../services/socketService.js'

const router = Router()

// =========================================================================
// 1. SCENARIOS MANAGEMENT (/api/emergency/scenarios*)
// =========================================================================
router.get('/emergency/scenarios', requireRole('admin', 'staff'), async (_req, res, next) => {
  try {
    const scenarios = await listEvacuationScenarios()
    res.json({ scenarios })
  } catch (err) {
    next(err)
  }
})

router.post('/emergency/scenarios', requireRole('admin'), async (req, res, next) => {
  try {
    const {
      scenarioName,
      incidentType = 'custom',
      incidentLocationRoomId,
      affectedZones = [],
      blockedPaths = [],
      blockedExits = [],
      approveEvacuationLift = false,
      simulationSpeed = 1,
    } = req.body || {}

    if (!scenarioName || !incidentLocationRoomId) {
      return res.status(400).json({ error: 'scenarioName and incidentLocationRoomId are required.' })
    }

    const rm = await getRoom(incidentLocationRoomId)
    if (!rm) return res.status(404).json({ error: 'Selected hospital room not found.' })
    const floor = await getFloor(rm.floorId)

    const scenarioId = `SCN-${Date.now().toString().slice(-5)}`
    const created = await createEvacuationScenario({
      scenarioId,
      scenarioName: String(scenarioName).trim(),
      incidentType,
      incidentLocationRoomId: rm.roomId,
      incidentLocationLabel: `${rm.roomName} (${rm.roomNumber})`,
      affectedFloor: rm.floorId,
      affectedFloorNumber: floor?.floorNumber ?? rm.floorNumber,
      affectedDepartment: rm.departmentName,
      affectedZones: Array.from(new Set([rm.roomId, ...affectedZones])),
      blockedPaths: Array.isArray(blockedPaths) ? blockedPaths : [],
      blockedExits: Array.isArray(blockedExits) ? blockedExits : [],
      approveEvacuationLift: Boolean(approveEvacuationLift),
      simulationSpeed: Math.max(0.5, Math.min(4, Number(simulationSpeed) || 1)),
      scenarioStatus: 'draft',
      elapsedSeconds: 0,
      isDemo: true,
      createdBy: req.auth.userId || 'usr-admin-1',
    })

    const summary = await buildScenarioRoutesSummary(created.scenarioId)
    res.status(201).json({ ok: true, scenario: created, summary })
  } catch (err) {
    next(err)
  }
})

router.get('/emergency/scenarios/:id', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const scenario = await getEvacuationScenario(req.params.id)
    if (!scenario) return res.status(404).json({ error: 'Evacuation scenario not found.' })
    const summary = await buildScenarioRoutesSummary(req.params.id)
    res.json(summary)
  } catch (err) {
    next(err)
  }
})

router.patch('/emergency/scenarios/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const existing = await getEvacuationScenario(req.params.id)
    if (!existing) return res.status(404).json({ error: 'Evacuation scenario not found.' })

    const patch = {}
    if (req.body.scenarioName) patch.scenarioName = String(req.body.scenarioName)
    if (req.body.incidentLocationRoomId) {
      const rm = await getRoom(req.body.incidentLocationRoomId)
      if (!rm) return res.status(404).json({ error: 'Incident room not found.' })
      const floor = await getFloor(rm.floorId)
      patch.incidentLocationRoomId = rm.roomId
      patch.incidentLocationLabel = `${rm.roomName} (${rm.roomNumber})`
      patch.affectedFloor = rm.floorId
      patch.affectedFloorNumber = floor?.floorNumber ?? rm.floorNumber
      patch.affectedDepartment = rm.departmentName
    }
    if (Array.isArray(req.body.affectedZones)) patch.affectedZones = req.body.affectedZones
    if (Array.isArray(req.body.blockedPaths)) patch.blockedPaths = req.body.blockedPaths
    if (Array.isArray(req.body.blockedExits)) patch.blockedExits = req.body.blockedExits
    if (typeof req.body.approveEvacuationLift === 'boolean') {
      patch.approveEvacuationLift = req.body.approveEvacuationLift
    }
    if (req.body.simulationSpeed !== undefined) {
      patch.simulationSpeed = Math.max(0.5, Math.min(4, Number(req.body.simulationSpeed) || 1))
    }

    await updateEvacuationScenario(req.params.id, patch)
    const summary = await buildScenarioRoutesSummary(req.params.id)
    emitRealtimeEvent('emergency:routes_updated', { scenarioId: req.params.id, summary })
    res.json({ ok: true, ...summary })
  } catch (err) {
    next(err)
  }
})

router.post('/emergency/scenarios/:id/start', requireRole('admin'), async (req, res, next) => {
  try {
    const result = await startScenarioSimulation(req.params.id, { userId: req.auth.userId })
    res.json({ ok: true, ...result })
  } catch (err) {
    next(err)
  }
})

router.post('/emergency/scenarios/:id/pause', requireRole('admin'), async (req, res, next) => {
  try {
    const scenario = await pauseScenarioSimulation(req.params.id)
    if (!scenario) return res.status(404).json({ error: 'Scenario not found.' })
    res.json({ ok: true, scenario })
  } catch (err) {
    next(err)
  }
})

router.post('/emergency/scenarios/:id/resume', requireRole('admin'), async (req, res, next) => {
  try {
    const scenario = await resumeScenarioSimulation(req.params.id)
    res.json({ ok: true, scenario })
  } catch (err) {
    next(err)
  }
})

router.post('/emergency/scenarios/:id/reset', requireRole('admin'), async (req, res, next) => {
  try {
    const result = await resetScenarioSimulation(req.params.id)
    res.json({ ok: true, ...result })
  } catch (err) {
    next(err)
  }
})

router.post('/emergency/scenarios/:id/occupants', requireRole('admin'), async (req, res, next) => {
  try {
    const scenario = await getEvacuationScenario(req.params.id)
    if (!scenario) return res.status(404).json({ error: 'Scenario not found.' })

    const { occupantCategory = 'mobile_patient', startingRoomId, count = 1, label } = req.body || {}
    const validCategories = ['mobile_patient', 'wheelchair_user', 'bedridden_patient', 'icu_patient', 'visitor', 'staff']
    if (!validCategories.includes(occupantCategory)) {
      return res.status(400).json({ error: 'Invalid occupant category.' })
    }
    const rm = await getRoom(startingRoomId || 'rm-201')
    if (!rm) return res.status(404).json({ error: 'Starting room not found.' })

    const ctx = await buildScenarioRoutingContext(scenario)
    const existing = await listSimulationOccupants(scenario.scenarioId)
    const nCount = Math.max(1, Math.min(10, Number(count) || 1))
    const added = []

    for (let i = 0; i < nCount; i++) {
      const occId = `SIM-OCC-${Date.now().toString().slice(-4)}-${i + 1}`
      const baseOcc = {
        simulationOccupantId: occId,
        scenarioId: scenario.scenarioId,
        displayLabel: label || `Demo ${occupantCategory.replace('_', ' ')} (${rm.roomNumber})`,
        occupantCategory,
        startingRoom: rm.roomId,
        startingRoomNumber: rm.roomNumber,
        startingNodeId: rm.navNodeId,
        floorId: rm.floorId,
        floorNumber: rm.floorNumber,
        progressRatio: 0,
        notes: 'Admin-configured simulated occupant',
        isDemo: true,
      }
      const routed = routeOccupantWithContext(baseOcc, ctx, scenario, new Map())
      const saved = await addSimulationOccupant(scenario.scenarioId, routed)
      added.push(saved)
    }

    const summary = await recomputeScenarioPlan(scenario.scenarioId, { regenerateOccupants: false })
    res.status(201).json({ ok: true, added, total: existing.length + added.length, ...summary })
  } catch (err) {
    next(err)
  }
})

// =========================================================================
// 2. EVACUATION ROUTING & EXITS (/api/emergency/routes*, /api/emergency/exits*)
// =========================================================================
router.get('/emergency/routes/:scenarioId', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const summary = await buildScenarioRoutesSummary(req.params.scenarioId)
    res.json(summary)
  } catch (err) {
    next(err)
  }
})

router.get('/emergency/exits', requireRole('admin', 'staff', 'patient'), async (_req, res, next) => {
  try {
    const exits = await listEmergencyExits()
    res.json({ exits })
  } catch (err) {
    next(err)
  }
})

router.patch('/emergency/exits/:exitId', requireRole('admin'), async (req, res, next) => {
  try {
    const { availabilityStatus, accessibility } = req.body || {}
    const patch = {}
    if (['available', 'restricted', 'blocked'].includes(availabilityStatus)) {
      patch.availabilityStatus = availabilityStatus
    }
    if (typeof accessibility === 'boolean') {
      patch.accessibility = accessibility
    }
    const updated = await updateEmergencyExit(req.params.exitId, patch)
    if (!updated) return res.status(404).json({ error: 'Emergency exit not found.' })
    emitRealtimeEvent('emergency:exit_updated', { exit: updated })
    res.json({ ok: true, exit: updated })
  } catch (err) {
    next(err)
  }
})

router.get('/emergency/affected-zones/:scenarioId', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const scenario = await getEvacuationScenario(req.params.scenarioId)
    if (!scenario) return res.status(404).json({ error: 'Scenario not found.' })
    const summary = await buildScenarioRoutesSummary(req.params.scenarioId)
    res.json({
      scenarioId: scenario.scenarioId,
      affectedFloor: scenario.affectedFloor,
      affectedDepartment: scenario.affectedDepartment,
      affectedRoomIds: summary.affectedRoomIds,
      blockedNodeIds: summary.blockedNodeIds,
    })
  } catch (err) {
    next(err)
  }
})

// =========================================================================
// 3. SIMULATION LIFECYCLE & PROGRESS
// =========================================================================
router.post('/emergency/simulation/start', requireRole('admin'), async (req, res, next) => {
  try {
    const { scenarioId } = req.body || {}
    if (!scenarioId) return res.status(400).json({ error: 'scenarioId is required.' })
    const result = await startScenarioSimulation(scenarioId, { userId: req.auth.userId })
    res.json({ ok: true, ...result })
  } catch (err) {
    next(err)
  }
})

router.post('/emergency/simulation/stop', requireRole('admin'), async (req, res, next) => {
  try {
    const { scenarioId } = req.body || {}
    if (!scenarioId) return res.status(400).json({ error: 'scenarioId is required.' })
    const scenario = await pauseScenarioSimulation(scenarioId)
    res.json({ ok: true, scenario })
  } catch (err) {
    next(err)
  }
})

router.get('/emergency/simulation/:scenarioId/status', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const status = await getScenarioStatusPayload(req.params.scenarioId)
    if (!status) return res.status(404).json({ error: 'Scenario not found.' })
    res.json(status)
  } catch (err) {
    next(err)
  }
})

router.get('/emergency/progress/:scenarioId', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const [occupants, floorProgress] = await Promise.all([
      listSimulationOccupants(req.params.scenarioId),
      listEvacuationProgress(req.params.scenarioId),
    ])
    const totalOccupants = occupants.length
    const evacuatedCount = occupants.filter((o) => o.movementStatus === 'reached_safe_exit').length
    const evacuatingCount = occupants.filter((o) => o.movementStatus === 'evacuating').length
    const assistanceRequiredCount = occupants.filter(
      (o) => o.assistanceRequired && o.movementStatus !== 'reached_safe_exit',
    ).length
    const noRouteCount = occupants.filter((o) => o.routeStatus === 'no_route_intervention_required').length
    res.json({
      scenarioId: req.params.scenarioId,
      totals: {
        totalOccupants,
        evacuatedCount,
        evacuatingCount,
        stillInsideCount: totalOccupants - evacuatedCount,
        assistanceRequiredCount,
        noRouteCount,
      },
      floorProgress,
    })
  } catch (err) {
    next(err)
  }
})

router.get('/emergency/progress/:scenarioId/floors', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const floorProgress = await listEvacuationProgress(req.params.scenarioId)
    res.json({ scenarioId: req.params.scenarioId, floorProgress })
  } catch (err) {
    next(err)
  }
})

// =========================================================================
// 4. EMERGENCY ALERTS & STAFF ACKNOWLEDGEMENTS (/api/emergency/alerts*)
// =========================================================================
router.get('/emergency/alerts', requireRole('admin', 'staff'), async (_req, res, next) => {
  try {
    const [incidents, acks] = await Promise.all([
      listEmergencyIncidents(),
      listAcknowledgements(),
    ])
    const enriched = incidents.map((inc) => ({
      ...inc,
      acknowledgements: acks.filter((a) => a.incidentId === inc.incidentId),
    }))
    res.json({ incidents: enriched, acknowledgements: acks })
  } catch (err) {
    next(err)
  }
})

router.post('/emergency/alerts/:id/acknowledge', requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const incident = await getEmergencyIncident(req.params.id)
    if (!incident) return res.status(404).json({ error: 'Emergency incident record not found.' })

    const { acknowledgementStatus = 'acknowledged', responseNotes = '' } = req.body || {}
    const valid = ['acknowledged', 'en_route', 'assisting_patients', 'sector_cleared']
    const ack = await createAcknowledgement({
      ackId: `ACK-${Date.now().toString().slice(-6)}`,
      incidentId: incident.incidentId,
      scenarioId: incident.scenarioId,
      staffId: req.auth.userId || 'usr-staff-1',
      staffName: req.auth.role === 'admin' ? 'Vikram Menon (Admin)' : 'Dr. Priya Nair (Medical Staff)',
      staffRole: req.auth.role,
      acknowledgementStatus: valid.includes(acknowledgementStatus) ? acknowledgementStatus : 'acknowledged',
      responseNotes: String(responseNotes).trim() || 'Responding per hospital evacuation procedure.',
      acknowledgedAt: new Date(),
    })

    emitRealtimeEvent('emergency:alert_acknowledged', { incidentId: incident.incidentId, acknowledgement: ack })
    res.status(201).json({ ok: true, acknowledgement: ack })
  } catch (err) {
    next(err)
  }
})

// =========================================================================
// 5. INTEGRATIONS CONTEXT (PART 2/3/4 READ-ONLY COMMAND VIEW)
// =========================================================================
router.get('/emergency/integrations/context', requireRole('admin', 'staff'), async (_req, res, next) => {
  try {
    const [crowdZones, visitorLocations, patients, floors, rooms, nodes] = await Promise.all([
      listZones(),
      listActiveVisitorLocationsForEmergency(),
      getAllProfiles(),
      listFloors(),
      listRooms(),
      listNavNodes(),
    ])

    const crowdByFloor = floors.map((f) => {
      const floorZones = crowdZones.filter((z) => z.floor === f.floorName)
      const totalOccupancy = floorZones.reduce((acc, z) => acc + (z.currentOccupancy || 0), 0)
      const congestedZones = floorZones.filter((z) => z.crowdStatus === 'high' || z.crowdStatus === 'medium')
      const oldestMs = floorZones.reduce((min, z) => {
        const ms = z.lastUpdatedAt ? new Date(z.lastUpdatedAt).getTime() : 0
        return ms > 0 ? Math.min(min, ms) : min
      }, Date.now())
      const ageMin = Math.round((Date.now() - oldestMs) / 60000)
      return {
        floorId: f.floorId,
        floorName: f.floorName,
        totalReportedCrowd: totalOccupancy,
        congestedZones: congestedZones.map((z) => ({
          zoneId: z.zoneId,
          zoneName: z.zoneName,
          crowdStatus: z.crowdStatus,
          occupancy: `${z.currentOccupancy}/${z.capacity}`,
        })),
        isStale: floorZones.length === 0 || ageMin > 10,
        lastUpdatedMinutesAgo: floorZones.length === 0 ? null : ageMin,
        safetyNote: 'Low reported crowd does NOT make a route fire-safe; fire/blocked plan always takes precedence.',
      }
    })

    const respiratorySupportCount = patients.filter((p) => p.monitoringStatus !== 'normal').length

    res.json({
      crowdByFloor,
      visitorLocations,
      respiratoryAttentionSummary: {
        attentionPatientsCount: respiratorySupportCount,
        note: 'Derived from Part 2 monitoring summary; medical staff should prioritize oxygen-dependent wards during coordination.',
      },
      sharedHospitalLayout: {
        floorCount: floors.length,
        roomCount: rooms.length,
        navNodeCount: nodes.length,
      },
    })
  } catch (err) {
    next(err)
  }
})

export default router
