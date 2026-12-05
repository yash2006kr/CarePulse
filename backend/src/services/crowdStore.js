import { isDatabaseConnected } from '../config/db.js'
import {
  CameraSourceModel,
  CrowdAlertModel,
  CrowdSnapshotModel,
  CrowdZoneModel,
} from '../models/CrowdModels.js'

const memCameras = new Map()
const memZones = new Map()
const memSnapshots = []
const memAlerts = []

function norm(doc) {
  if (!doc) return null
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc }
  if (obj._id && !obj.id) obj.id = String(obj._id)
  return obj
}

const DEFAULT_ROI = [
  { x: 0.08, y: 0.12 },
  { x: 0.92, y: 0.12 },
  { x: 0.92, y: 0.92 },
  { x: 0.08, y: 0.92 },
]

function buildInitialCameras() {
  const now = new Date()
  return [
    {
      cameraId: 'CAM-GRD-REG',
      cameraName: 'Registration Hall Cam 01',
      departmentId: 'dept-gen',
      departmentName: 'General Medicine & OPD',
      floor: 'Ground Floor',
      sourceType: 'demo_video',
      connectionStatus: 'online',
      zoneIds: ['zone-registration', 'zone-reception'],
      rtspUrlPlaceholder: 'rtsp://hospital-nvr.local/cam-grd-reg (Future RTSP)',
      lastUpdatedAt: now,
    },
    {
      cameraId: 'CAM-GRD-PHM',
      cameraName: 'Pharmacy Counter Cam 02',
      departmentId: 'dept-gen',
      departmentName: 'Pharmacy & Dispensary',
      floor: 'Ground Floor',
      sourceType: 'simulated',
      connectionStatus: 'online',
      zoneIds: ['zone-pharmacy'],
      rtspUrlPlaceholder: 'rtsp://hospital-nvr.local/cam-grd-phm (Future RTSP)',
      lastUpdatedAt: now,
    },
    {
      cameraId: 'CAM-GRD-ER',
      cameraName: 'Emergency Triage Cam 03',
      departmentId: 'dept-er',
      departmentName: 'Emergency & Triage',
      floor: 'Ground Floor',
      sourceType: 'simulated',
      connectionStatus: 'online',
      zoneIds: ['zone-er-waiting'],
      rtspUrlPlaceholder: 'rtsp://hospital-nvr.local/cam-grd-er (Future RTSP)',
      lastUpdatedAt: now,
    },
    {
      cameraId: 'CAM-1F-OPD',
      cameraName: 'First Floor OPD Cam 04',
      departmentId: 'dept-gen',
      departmentName: 'General Medicine & OPD',
      floor: 'First Floor',
      sourceType: 'webcam',
      connectionStatus: 'offline',
      zoneIds: ['zone-opd-waiting', 'zone-billing'],
      rtspUrlPlaceholder: 'rtsp://hospital-nvr.local/cam-1f-opd (Future RTSP)',
      lastUpdatedAt: now,
    },
    {
      cameraId: 'CAM-1F-LAB',
      cameraName: 'Diagnostics & Lab Cam 05',
      departmentId: 'dept-pulm',
      departmentName: 'Pulmonology & Diagnostics',
      floor: 'First Floor',
      sourceType: 'simulated',
      connectionStatus: 'online',
      zoneIds: ['zone-lab-waiting', 'zone-corridor-1f'],
      rtspUrlPlaceholder: 'rtsp://hospital-nvr.local/cam-1f-lab (Future RTSP)',
      lastUpdatedAt: now,
    },
    {
      cameraId: 'CAM-2F-LIFT',
      cameraName: 'Second Floor Lift Lobby Cam 06',
      departmentId: 'dept-card',
      departmentName: 'Cardiology & Telemetry',
      floor: 'Second Floor',
      sourceType: 'rtsp_planned',
      connectionStatus: 'planned',
      zoneIds: ['zone-lift-lobby'],
      rtspUrlPlaceholder: 'rtsp://hospital-nvr.local/cam-2f-lift (Planned RTSP)',
      lastUpdatedAt: null,
    },
  ]
}

function buildInitialZones() {
  const now = new Date()
  return [
    {
      zoneId: 'zone-registration',
      zoneName: 'Main Registration Counter',
      department: 'General Medicine & OPD',
      departmentId: 'dept-gen',
      floor: 'Ground Floor',
      cameraId: 'CAM-GRD-REG',
      regionCoordinates: DEFAULT_ROI,
      capacity: 20,
      warningThreshold: 0.6,
      highThreshold: 0.85,
      resolutionThreshold: 0.5,
      currentOccupancy: 12,
      occupancyRatio: 0.6,
      crowdStatus: 'medium',
      isSimulated: true,
      lastUpdatedAt: now,
      schematicBox: { x: 0, y: 0, w: 2, h: 1 },
      threeDAnchor: { x: -12, y: 0, z: 6 },
    },
    {
      zoneId: 'zone-pharmacy',
      zoneName: 'Pharmacy Queue',
      department: 'Pharmacy & Dispensary',
      departmentId: 'dept-gen',
      floor: 'Ground Floor',
      cameraId: 'CAM-GRD-PHM',
      regionCoordinates: DEFAULT_ROI,
      capacity: 20,
      warningThreshold: 0.6,
      highThreshold: 0.85,
      resolutionThreshold: 0.5,
      currentOccupancy: 18,
      occupancyRatio: 0.9,
      crowdStatus: 'high',
      isSimulated: true,
      lastUpdatedAt: now,
      schematicBox: { x: 2, y: 0, w: 2, h: 1 },
      threeDAnchor: { x: 10, y: 0, z: 6 },
    },
    {
      zoneId: 'zone-reception',
      zoneName: 'Hospital Reception',
      department: 'General Medicine & OPD',
      departmentId: 'dept-gen',
      floor: 'Ground Floor',
      cameraId: 'CAM-GRD-REG',
      regionCoordinates: DEFAULT_ROI,
      capacity: 25,
      warningThreshold: 0.6,
      highThreshold: 0.85,
      resolutionThreshold: 0.5,
      currentOccupancy: 9,
      occupancyRatio: 0.36,
      crowdStatus: 'low',
      isSimulated: true,
      lastUpdatedAt: now,
      schematicBox: { x: 0, y: 1, w: 2, h: 1 },
      threeDAnchor: { x: -12, y: 0, z: -4 },
    },
    {
      zoneId: 'zone-er-waiting',
      zoneName: 'Emergency Department Waiting Area',
      department: 'Emergency & Triage',
      departmentId: 'dept-er',
      floor: 'Ground Floor',
      cameraId: 'CAM-GRD-ER',
      regionCoordinates: DEFAULT_ROI,
      capacity: 24,
      warningThreshold: 0.6,
      highThreshold: 0.85,
      resolutionThreshold: 0.5,
      currentOccupancy: 15,
      occupancyRatio: 0.63,
      crowdStatus: 'medium',
      isSimulated: true,
      lastUpdatedAt: now,
      schematicBox: { x: 2, y: 1, w: 2, h: 1 },
      threeDAnchor: { x: 10, y: 0, z: -4 },
    },
    {
      zoneId: 'zone-opd-waiting',
      zoneName: 'OPD Waiting Area',
      department: 'General Medicine & OPD',
      departmentId: 'dept-gen',
      floor: 'First Floor',
      cameraId: 'CAM-1F-OPD',
      regionCoordinates: DEFAULT_ROI,
      capacity: 30,
      warningThreshold: 0.6,
      highThreshold: 0.85,
      resolutionThreshold: 0.5,
      currentOccupancy: 10,
      occupancyRatio: 0.33,
      crowdStatus: 'low',
      isSimulated: true,
      lastUpdatedAt: now,
      schematicBox: { x: 0, y: 0, w: 2, h: 1 },
      threeDAnchor: { x: -10, y: 3.5, z: 5 },
    },
    {
      zoneId: 'zone-lab-waiting',
      zoneName: 'Laboratory Waiting Area',
      department: 'Pulmonology & Diagnostics',
      departmentId: 'dept-pulm',
      floor: 'First Floor',
      cameraId: 'CAM-1F-LAB',
      regionCoordinates: DEFAULT_ROI,
      capacity: 20,
      warningThreshold: 0.6,
      highThreshold: 0.85,
      resolutionThreshold: 0.5,
      currentOccupancy: 14,
      occupancyRatio: 0.7,
      crowdStatus: 'medium',
      isSimulated: true,
      lastUpdatedAt: now,
      schematicBox: { x: 2, y: 0, w: 2, h: 1 },
      threeDAnchor: { x: 10, y: 3.5, z: 5 },
    },
    {
      zoneId: 'zone-billing',
      zoneName: 'Billing Counter',
      department: 'General Medicine & OPD',
      departmentId: 'dept-gen',
      floor: 'First Floor',
      cameraId: 'CAM-1F-OPD',
      regionCoordinates: DEFAULT_ROI,
      capacity: 15,
      warningThreshold: 0.6,
      highThreshold: 0.85,
      resolutionThreshold: 0.5,
      currentOccupancy: 6,
      occupancyRatio: 0.4,
      crowdStatus: 'low',
      isSimulated: true,
      lastUpdatedAt: now,
      schematicBox: { x: 0, y: 1, w: 2, h: 1 },
      threeDAnchor: { x: -10, y: 3.5, z: -5 },
    },
    {
      zoneId: 'zone-corridor-1f',
      zoneName: 'General Corridor (First Floor)',
      department: 'Pulmonology & Diagnostics',
      departmentId: 'dept-pulm',
      floor: 'First Floor',
      cameraId: 'CAM-1F-LAB',
      regionCoordinates: DEFAULT_ROI,
      capacity: 25,
      warningThreshold: 0.6,
      highThreshold: 0.85,
      resolutionThreshold: 0.5,
      currentOccupancy: 8,
      occupancyRatio: 0.32,
      crowdStatus: 'low',
      isSimulated: true,
      lastUpdatedAt: now,
      schematicBox: { x: 2, y: 1, w: 2, h: 1 },
      threeDAnchor: { x: 10, y: 3.5, z: -5 },
    },
    {
      zoneId: 'zone-lift-lobby',
      zoneName: 'Lift Lobby (Second Floor)',
      department: 'Cardiology & Telemetry',
      departmentId: 'dept-card',
      floor: 'Second Floor',
      cameraId: 'CAM-2F-LIFT',
      regionCoordinates: DEFAULT_ROI,
      capacity: 16,
      warningThreshold: 0.6,
      highThreshold: 0.85,
      resolutionThreshold: 0.5,
      currentOccupancy: 5,
      occupancyRatio: 0.31,
      crowdStatus: 'low',
      isSimulated: true,
      lastUpdatedAt: now,
      schematicBox: { x: 0, y: 0, w: 4, h: 1 },
      threeDAnchor: { x: 0, y: 7, z: 0 },
    },
  ]
}

function buildInitialSnapshots(zones) {
  const now = Date.now()
  const out = []
  for (const z of zones) {
    for (let step = 4; step >= 0; step--) {
      const jitter = step === 0 ? 0 : (step % 2 === 0 ? -2 : 1)
      const cnt = Math.max(1, z.currentOccupancy + jitter)
      const ratio = Number((cnt / z.capacity).toFixed(2))
      const status = ratio >= z.highThreshold ? 'high' : ratio >= z.warningThreshold ? 'medium' : 'low'
      out.push({
        zoneId: z.zoneId,
        cameraId: z.cameraId,
        peopleCount: cnt,
        capacity: z.capacity,
        occupancyRatio: ratio,
        crowdStatus: status,
        recordedAt: new Date(now - step * 5 * 60_000),
        sourceType: 'simulated',
        simulated: true,
      })
    }
  }
  return out
}

function buildInitialAlerts() {
  const now = Date.now()
  return [
    {
      zoneId: 'zone-pharmacy',
      zoneName: 'Pharmacy Queue',
      department: 'Pharmacy & Dispensary',
      floor: 'Ground Floor',
      cameraId: 'CAM-GRD-PHM',
      alertType: 'congestion',
      priority: 'high',
      peopleCount: 18,
      capacity: 20,
      occupancyRatio: 0.9,
      crowdStatus: 'high',
      triggeringReason: 'Simulated occupancy reached 90% (18/20), exceeding configured 85% high threshold.',
      status: 'active',
      acknowledgedAt: null,
      acknowledgedBy: null,
      responseNotes: [],
      createdAt: new Date(now - 6 * 60_000),
      updatedAt: new Date(now - 6 * 60_000),
    },
    {
      zoneId: 'zone-lab-waiting',
      zoneName: 'Laboratory Waiting Area',
      department: 'Pulmonology & Diagnostics',
      floor: 'First Floor',
      cameraId: 'CAM-1F-LAB',
      alertType: 'approaching_capacity',
      priority: 'medium',
      peopleCount: 14,
      capacity: 20,
      occupancyRatio: 0.7,
      crowdStatus: 'medium',
      triggeringReason: 'Simulated occupancy reached 70% (14/20), crossing configured 60% warning threshold.',
      status: 'active',
      acknowledgedAt: null,
      acknowledgedBy: null,
      responseNotes: [],
      createdAt: new Date(now - 11 * 60_000),
      updatedAt: new Date(now - 11 * 60_000),
    },
  ]
}

export async function seedCrowdData() {
  const cameras = buildInitialCameras()
  const zones = buildInitialZones()
  const snapshots = buildInitialSnapshots(zones)
  const alerts = buildInitialAlerts()

  if (isDatabaseConnected()) {
    const count = await CrowdZoneModel.countDocuments()
    if (count === 0) {
      await CameraSourceModel.insertMany(cameras)
      await CrowdZoneModel.insertMany(zones)
      await CrowdSnapshotModel.insertMany(snapshots)
      await CrowdAlertModel.insertMany(alerts)
      console.info('[CarePulse Crowd] Seeded demo cameras, hospital zones, snapshots, and alerts into MongoDB.')
    }
    return
  }

  if (memZones.size === 0) {
    cameras.forEach((c) => memCameras.set(c.cameraId, { ...c, id: c.cameraId }))
    zones.forEach((z) => memZones.set(z.zoneId, { ...z, id: z.zoneId }))
    snapshots.forEach((s, i) => memSnapshots.push({ ...s, id: `csnap-${i}` }))
    alerts.forEach((a, i) => memAlerts.push({ ...a, id: `calt-${i}` }))
  }
}

export async function listCameras() {
  if (isDatabaseConnected()) {
    return (await CameraSourceModel.find({}).sort({ floor: 1, cameraId: 1 }).lean()).map(norm)
  }
  return Array.from(memCameras.values())
}

export async function getCamera(cameraId) {
  if (isDatabaseConnected()) {
    return norm(await CameraSourceModel.findOne({ cameraId }).lean())
  }
  return memCameras.get(cameraId) || null
}

export async function createCamera(data) {
  if (isDatabaseConnected()) {
    return norm(await CameraSourceModel.create(data))
  }
  const item = { ...data, id: data.cameraId, createdAt: new Date(), updatedAt: new Date() }
  memCameras.set(data.cameraId, item)
  return item
}

export async function updateCamera(cameraId, patch) {
  if (isDatabaseConnected()) {
    return norm(
      await CameraSourceModel.findOneAndUpdate({ cameraId }, { $set: patch }, { new: true }).lean(),
    )
  }
  const cur = memCameras.get(cameraId)
  if (!cur) return null
  const updated = { ...cur, ...patch, updatedAt: new Date() }
  memCameras.set(cameraId, updated)
  return updated
}

export async function deleteCamera(cameraId) {
  if (isDatabaseConnected()) {
    const res = await CameraSourceModel.deleteOne({ cameraId })
    return res.deletedCount > 0
  }
  return memCameras.delete(cameraId)
}

export async function listZones() {
  if (isDatabaseConnected()) {
    return (await CrowdZoneModel.find({}).sort({ floor: 1, zoneName: 1 }).lean()).map(norm)
  }
  return Array.from(memZones.values())
}

export async function getZone(zoneId) {
  if (isDatabaseConnected()) {
    return norm(await CrowdZoneModel.findOne({ zoneId }).lean())
  }
  return memZones.get(zoneId) || null
}

export async function createZone(data) {
  if (isDatabaseConnected()) {
    return norm(await CrowdZoneModel.create(data))
  }
  const item = { ...data, id: data.zoneId, createdAt: new Date(), updatedAt: new Date() }
  memZones.set(data.zoneId, item)
  return item
}

export async function updateZone(zoneId, patch) {
  if (isDatabaseConnected()) {
    return norm(await CrowdZoneModel.findOneAndUpdate({ zoneId }, { $set: patch }, { new: true }).lean())
  }
  const cur = memZones.get(zoneId)
  if (!cur) return null
  const updated = { ...cur, ...patch, updatedAt: new Date() }
  memZones.set(zoneId, updated)
  return updated
}

export async function deleteZone(zoneId) {
  if (isDatabaseConnected()) {
    const res = await CrowdZoneModel.deleteOne({ zoneId })
    return res.deletedCount > 0
  }
  return memZones.delete(zoneId)
}

export async function createSnapshot(snap) {
  if (isDatabaseConnected()) {
    return norm(await CrowdSnapshotModel.create(snap))
  }
  const item = { ...snap, id: `csnap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` }
  memSnapshots.push(item)
  return item
}

export async function getSnapshotsForZone(zoneId, limit = 30) {
  if (isDatabaseConnected()) {
    const docs = await CrowdSnapshotModel.find({ zoneId }).sort({ recordedAt: -1 }).limit(limit).lean()
    return docs.map(norm).reverse()
  }
  return memSnapshots
    .filter((s) => s.zoneId === zoneId)
    .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime())
    .slice(-limit)
}

export async function listCrowdAlerts({ status, zoneId, limit = 100 } = {}) {
  if (isDatabaseConnected()) {
    const query = {}
    if (status) query.status = status
    if (zoneId) query.zoneId = zoneId
    return (await CrowdAlertModel.find(query).sort({ createdAt: -1 }).limit(limit).lean()).map(norm)
  }
  return memAlerts
    .filter((a) => (!status || a.status === status) && (!zoneId || a.zoneId === zoneId))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit)
}

export async function getCrowdAlertById(alertId) {
  if (isDatabaseConnected()) {
    return norm(await CrowdAlertModel.findById(alertId).lean().catch(() => null))
  }
  return memAlerts.find((a) => a.id === alertId) || null
}

export async function findActiveZoneAlert(zoneId) {
  if (isDatabaseConnected()) {
    return norm(
      await CrowdAlertModel.findOne({
        zoneId,
        status: { $in: ['active', 'acknowledged'] },
      })
        .sort({ createdAt: -1 })
        .lean(),
    )
  }
  return (
    memAlerts.find((a) => a.zoneId === zoneId && (a.status === 'active' || a.status === 'acknowledged')) ||
    null
  )
}

export async function createCrowdAlert(data) {
  if (isDatabaseConnected()) {
    return norm(await CrowdAlertModel.create(data))
  }
  const now = new Date()
  const item = {
    ...data,
    id: `calt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    createdAt: now,
    updatedAt: now,
  }
  memAlerts.unshift(item)
  return item
}

export async function updateCrowdAlert(alertId, update) {
  if (isDatabaseConnected()) {
    return norm(await CrowdAlertModel.findByIdAndUpdate(alertId, update, { new: true }).lean())
  }
  const idx = memAlerts.findIndex((a) => a.id === alertId)
  if (idx === -1) return null
  const cur = { ...memAlerts[idx] }
  if (update.$set) Object.assign(cur, update.$set)
  if (update.$push?.responseNotes) {
    cur.responseNotes = [...(cur.responseNotes || []), update.$push.responseNotes]
  }
  cur.updatedAt = new Date()
  memAlerts[idx] = cur
  return cur
}
