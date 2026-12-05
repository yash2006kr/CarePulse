import { isDatabaseConnected } from '../config/db.js'
import {
  EmergencyAcknowledgementModel,
  EmergencyExitModel,
  EmergencyIncidentModel,
  EvacuationProgressModel,
  EvacuationScenarioModel,
  SimulationOccupantModel,
} from '../models/EmergencyModels.js'

const memScenarios = new Map()
const memExits = new Map()
const memOccupants = new Map() // key: scenarioId -> array
const memProgress = new Map() // key: scenarioId -> array
const memIncidents = new Map()
const memAcks = new Map() // key: ackId -> obj

function norm(doc) {
  if (!doc) return null
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc }
  if (obj._id && !obj.id) obj.id = String(obj._id)
  return obj
}

function buildInitialExits() {
  return [
    {
      exitId: 'EXT-G-MAIN',
      floorId: 'floor-0',
      floorNumber: 0,
      exitName: 'Main South Entrance Plaza Exit',
      location: 'Ground Floor South Atrium (Accessible Ramp)',
      navNodeId: 'node-entrance',
      coordinates: { x: 0, y: 0.4, z: 13.5 },
      accessibility: true,
      availabilityStatus: 'available',
      assemblyPointId: 'ASM-NORTH',
      assemblyPointName: 'Assembly Point A — South Lawn Plaza',
      assemblyCoordinates: { x: 0, y: 0.2, z: 24.5 },
      capacityFlow: 3.2,
    },
    {
      exitId: 'EXT-G-WEST',
      floorId: 'floor-0',
      floorNumber: 0,
      exitName: 'West Emergency Exit & Fire Stair',
      location: 'Ground Floor West Wing (Step-Free Ground Ramp)',
      navNodeId: 'node-g-stair-w',
      coordinates: { x: -23, y: 0.4, z: 4.5 },
      accessibility: true,
      availabilityStatus: 'available',
      assemblyPointId: 'ASM-WEST',
      assemblyPointName: 'Assembly Point B — West Courtyard',
      assemblyCoordinates: { x: -36, y: 0.2, z: 4.5 },
      capacityFlow: 2.4,
    },
    {
      exitId: 'EXT-G-EAST',
      floorId: 'floor-0',
      floorNumber: 0,
      exitName: 'East Emergency Exit & Fire Stair',
      location: 'Ground Floor East Wing',
      navNodeId: 'node-g-stair-e',
      coordinates: { x: 24, y: 0.4, z: -3.5 },
      accessibility: true,
      availabilityStatus: 'available',
      assemblyPointId: 'ASM-EAST',
      assemblyPointName: 'Assembly Point C — East Ambulance Apron',
      assemblyCoordinates: { x: 36, y: 0.2, z: -3.5 },
      capacityFlow: 2.2,
    },
    {
      exitId: 'EXT-G-ER',
      floorId: 'floor-0',
      floorNumber: 0,
      exitName: 'Emergency Bay Rollout Exit',
      location: 'Ground Floor Emergency Triage Bay',
      navNodeId: 'node-g02',
      coordinates: { x: 18, y: 0.4, z: 9 },
      accessibility: true,
      availabilityStatus: 'available',
      assemblyPointId: 'ASM-EAST',
      assemblyPointName: 'Assembly Point C — East Ambulance Apron',
      assemblyCoordinates: { x: 36, y: 0.2, z: -3.5 },
      capacityFlow: 2.5,
    },
  ]
}

function buildInitialScenarios() {
  return [
    {
      scenarioId: 'SCN-PHARM-01',
      scenarioName: 'Fire in Ground Floor Pharmacy',
      incidentType: 'pharmacy_fire',
      incidentLocationRoomId: 'rm-g03',
      incidentLocationLabel: 'Hospital Pharmacy (G03)',
      affectedFloor: 'floor-0',
      affectedFloorNumber: 0,
      affectedDepartment: 'Pharmacy',
      affectedZones: ['rm-g03'],
      blockedPaths: ['node-g-corr-m'],
      blockedExits: [],
      approveEvacuationLift: false,
      simulationSpeed: 1,
      scenarioStatus: 'draft',
      elapsedSeconds: 0,
      isDemo: true,
      createdBy: 'usr-admin-1',
    },
    {
      scenarioId: 'SCN-OPD-02',
      scenarioName: 'Smoke Incident in OPD Waiting Area',
      incidentType: 'opd_waiting_fire',
      incidentLocationRoomId: 'rm-101',
      incidentLocationLabel: 'OPD Waiting Area (101)',
      affectedFloor: 'floor-1',
      affectedFloorNumber: 1,
      affectedDepartment: 'General Medicine',
      affectedZones: ['rm-101'],
      blockedPaths: ['node-1-corr-sw'],
      blockedExits: [],
      approveEvacuationLift: false,
      simulationSpeed: 1,
      scenarioStatus: 'draft',
      elapsedSeconds: 0,
      isDemo: true,
      createdBy: 'usr-admin-1',
    },
    {
      scenarioId: 'SCN-WARD-03',
      scenarioName: 'Fire in Second Floor Patient Ward 2A',
      incidentType: 'ward_fire',
      incidentLocationRoomId: 'rm-206',
      incidentLocationLabel: 'General Patient Ward 2A (206)',
      affectedFloor: 'floor-2',
      affectedFloorNumber: 2,
      affectedDepartment: 'General Patient Wards',
      affectedZones: ['rm-206'],
      blockedPaths: ['node-2-corr-m'],
      blockedExits: [],
      approveEvacuationLift: false,
      simulationSpeed: 1,
      scenarioStatus: 'draft',
      elapsedSeconds: 0,
      isDemo: true,
      createdBy: 'usr-admin-1',
    },
    {
      scenarioId: 'SCN-CORR-04',
      scenarioName: 'Electrical Smoke Near First Floor Central Corridor',
      incidentType: 'corridor_smoke',
      incidentLocationRoomId: 'rm-102',
      incidentLocationLabel: 'First Floor Central Corridor & Rm 102',
      affectedFloor: 'floor-1',
      affectedFloorNumber: 1,
      affectedDepartment: 'General Medicine',
      affectedZones: ['rm-102'],
      blockedPaths: ['node-1-corr-c', 'node-1-corr-m'],
      blockedExits: [],
      approveEvacuationLift: false,
      simulationSpeed: 1,
      scenarioStatus: 'draft',
      elapsedSeconds: 0,
      isDemo: true,
      createdBy: 'usr-admin-1',
    },
    {
      scenarioId: 'SCN-LAB-05',
      scenarioName: 'Chemical Fire in Clinical Laboratories',
      incidentType: 'lab_chemical_fire',
      incidentLocationRoomId: 'rm-106',
      incidentLocationLabel: 'Clinical Laboratories (106)',
      affectedFloor: 'floor-1',
      affectedFloorNumber: 1,
      affectedDepartment: 'Laboratories',
      affectedZones: ['rm-106'],
      blockedPaths: ['node-1-corr-e'],
      blockedExits: ['EXT-G-EAST'],
      approveEvacuationLift: false,
      simulationSpeed: 1,
      scenarioStatus: 'draft',
      elapsedSeconds: 0,
      isDemo: true,
      createdBy: 'usr-admin-1',
    },
  ]
}

export async function seedEmergencyData() {
  const exits = buildInitialExits()
  const scenarios = buildInitialScenarios()

  if (isDatabaseConnected()) {
    const exitCount = await EmergencyExitModel.countDocuments()
    if (exitCount === 0) {
      await EmergencyExitModel.insertMany(exits)
    }
    const scnCount = await EvacuationScenarioModel.countDocuments()
    if (scnCount === 0) {
      await EvacuationScenarioModel.insertMany(scenarios)
    }
    console.log('[CarePulse Emergency] Seeded emergency exits, assembly points, and demo fire scenarios.')
    return
  }

  if (memExits.size === 0) {
    for (const e of exits) memExits.set(e.exitId, e)
  }
  if (memScenarios.size === 0) {
    for (const s of scenarios) memScenarios.set(s.scenarioId, { ...s, createdAt: new Date().toISOString() })
  }
}

// ---------- Exits ----------
export async function listEmergencyExits() {
  if (isDatabaseConnected()) {
    const docs = await EmergencyExitModel.find().sort({ floorNumber: 1, exitId: 1 })
    return docs.map(norm)
  }
  return Array.from(memExits.values())
}

export async function updateEmergencyExit(exitId, patch) {
  if (isDatabaseConnected()) {
    const doc = await EmergencyExitModel.findOneAndUpdate({ exitId }, { $set: patch }, { new: true })
    return norm(doc)
  }
  const cur = memExits.get(exitId)
  if (!cur) return null
  const updated = { ...cur, ...patch }
  memExits.set(exitId, updated)
  return updated
}

// ---------- Scenarios ----------
export async function listEvacuationScenarios() {
  if (isDatabaseConnected()) {
    const docs = await EvacuationScenarioModel.find().sort({ createdAt: -1 })
    return docs.map(norm)
  }
  return Array.from(memScenarios.values())
}

export async function getEvacuationScenario(scenarioId) {
  if (isDatabaseConnected()) {
    return norm(await EvacuationScenarioModel.findOne({ scenarioId }))
  }
  return memScenarios.get(scenarioId) || null
}

export async function createEvacuationScenario(data) {
  if (isDatabaseConnected()) {
    return norm(await EvacuationScenarioModel.create(data))
  }
  const obj = { ...data, createdAt: new Date().toISOString() }
  memScenarios.set(data.scenarioId, obj)
  return obj
}

export async function updateEvacuationScenario(scenarioId, patch) {
  if (isDatabaseConnected()) {
    return norm(await EvacuationScenarioModel.findOneAndUpdate({ scenarioId }, { $set: patch }, { new: true }))
  }
  const cur = memScenarios.get(scenarioId)
  if (!cur) return null
  const updated = { ...cur, ...patch }
  memScenarios.set(scenarioId, updated)
  return updated
}

const writeQueues = new Map()

function runSerialized(key, fn) {
  const prev = writeQueues.get(key) || Promise.resolve()
  const next = prev.then(fn, fn)
  writeQueues.set(
    key,
    next.catch(() => {}),
  )
  return next
}

// ---------- Occupants ----------
export async function listSimulationOccupants(scenarioId) {
  if (isDatabaseConnected()) {
    const docs = await SimulationOccupantModel.find({ scenarioId }).sort({ floorNumber: 1, simulationOccupantId: 1 })
    return docs.map(norm)
  }
  return memOccupants.get(scenarioId) || []
}

export async function replaceSimulationOccupants(scenarioId, occupants) {
  if (isDatabaseConnected()) {
    return runSerialized(`occ:${scenarioId}`, async () => {
      const keepIds = occupants.map((o) => o.simulationOccupantId)
      await SimulationOccupantModel.deleteMany({
        scenarioId,
        simulationOccupantId: { $nin: keepIds },
      })
      if (occupants.length > 0) {
        await SimulationOccupantModel.bulkWrite(
          occupants.map((o) => {
            const clean = { ...o }
            delete clean._id
            delete clean.id
            delete clean.createdAt
            delete clean.updatedAt
            return {
              updateOne: {
                filter: { scenarioId, simulationOccupantId: o.simulationOccupantId },
                update: { $set: clean },
                upsert: true,
              },
            }
          }),
          { ordered: false },
        )
      }
      return listSimulationOccupants(scenarioId)
    })
  }
  memOccupants.set(scenarioId, occupants.map((o) => ({ ...o })))
  return memOccupants.get(scenarioId)
}

export async function addSimulationOccupant(scenarioId, occupant) {
  if (isDatabaseConnected()) {
    return runSerialized(`occ:${scenarioId}`, async () =>
      norm(
        await SimulationOccupantModel.findOneAndUpdate(
          { scenarioId, simulationOccupantId: occupant.simulationOccupantId },
          { $set: occupant },
          { upsert: true, new: true },
        ),
      ),
    )
  }
  const arr = memOccupants.get(scenarioId) || []
  arr.push(occupant)
  memOccupants.set(scenarioId, arr)
  return occupant
}

// ---------- Floor Progress ----------
export async function listEvacuationProgress(scenarioId) {
  if (isDatabaseConnected()) {
    const docs = await EvacuationProgressModel.find({ scenarioId }).sort({ floorNumber: 1 })
    return docs.map(norm)
  }
  return memProgress.get(scenarioId) || []
}

export async function replaceEvacuationProgress(scenarioId, rows) {
  if (isDatabaseConnected()) {
    return runSerialized(`prog:${scenarioId}`, async () => {
      if (rows.length > 0) {
        await EvacuationProgressModel.bulkWrite(
          rows.map((r) => {
            const clean = { ...r }
            delete clean._id
            delete clean.id
            delete clean.createdAt
            delete clean.updatedAt
            return {
              updateOne: {
                filter: { scenarioId, floorId: r.floorId },
                update: { $set: clean },
                upsert: true,
              },
            }
          }),
          { ordered: false },
        )
      }
      return listEvacuationProgress(scenarioId)
    })
  }
  memProgress.set(scenarioId, rows.map((r) => ({ ...r })))
  return memProgress.get(scenarioId)
}

// ---------- Incidents & Acknowledgements ----------
export async function listEmergencyIncidents() {
  if (isDatabaseConnected()) {
    const docs = await EmergencyIncidentModel.find().sort({ createdAt: -1 }).limit(30)
    return docs.map(norm)
  }
  return Array.from(memIncidents.values()).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

export async function getEmergencyIncident(incidentId) {
  if (isDatabaseConnected()) {
    return norm(await EmergencyIncidentModel.findOne({ incidentId }))
  }
  return memIncidents.get(incidentId) || null
}

export async function upsertIncidentForScenario(scenarioId, data) {
  if (isDatabaseConnected()) {
    const existing = await EmergencyIncidentModel.findOne({ scenarioId, status: { $in: ['active', 'paused'] } })
    if (existing) {
      return norm(await EmergencyIncidentModel.findOneAndUpdate({ incidentId: existing.incidentId }, { $set: data }, { new: true }))
    }
    return norm(await EmergencyIncidentModel.create(data))
  }
  const existing = Array.from(memIncidents.values()).find((i) => i.scenarioId === scenarioId && i.status !== 'resolved')
  if (existing) {
    const updated = { ...existing, ...data }
    memIncidents.set(existing.incidentId, updated)
    return updated
  }
  const created = { ...data, createdAt: new Date().toISOString() }
  memIncidents.set(data.incidentId, created)
  return created
}

export async function resolveIncidentsForScenario(scenarioId) {
  if (isDatabaseConnected()) {
    await EmergencyIncidentModel.updateMany(
      { scenarioId, status: { $in: ['active', 'paused'] } },
      { $set: { status: 'resolved', closedAt: new Date() } },
    )
    return
  }
  for (const [k, v] of memIncidents.entries()) {
    if (v.scenarioId === scenarioId && v.status !== 'resolved') {
      memIncidents.set(k, { ...v, status: 'resolved', closedAt: new Date().toISOString() })
    }
  }
}

export async function listAcknowledgements(incidentId = null) {
  if (isDatabaseConnected()) {
    const q = incidentId ? { incidentId } : {}
    const docs = await EmergencyAcknowledgementModel.find(q).sort({ acknowledgedAt: -1 }).limit(50)
    return docs.map(norm)
  }
  const all = Array.from(memAcks.values())
  const filtered = incidentId ? all.filter((a) => a.incidentId === incidentId) : all
  return filtered.sort((a, b) => new Date(b.acknowledgedAt) - new Date(a.acknowledgedAt))
}

export async function createAcknowledgement(data) {
  if (isDatabaseConnected()) {
    return norm(await EmergencyAcknowledgementModel.create(data))
  }
  const obj = { ...data, acknowledgedAt: new Date().toISOString() }
  memAcks.set(data.ackId, obj)
  return obj
}
