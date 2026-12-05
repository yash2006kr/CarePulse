import { Readable } from 'node:stream'
import { Router } from 'express'
import multer from 'multer'
import { requireRole } from '../middleware/authMiddleware.js'
import { getCrowdRecommendations, processZoneOccupancyUpdate } from '../services/crowdEngine.js'
import {
  createCamera,
  createZone,
  deleteCamera,
  deleteZone,
  getCamera,
  getCrowdAlertById,
  getSnapshotsForZone,
  getZone,
  listCameras,
  listCrowdAlerts,
  listZones,
  updateCamera,
  updateCrowdAlert,
  updateZone,
} from '../services/crowdStore.js'
import { emitCrowdAlertUpdated, emitCrowdCameraStatus } from '../services/socketService.js'

const router = Router()
const VISION_BASE = (process.env.VISION_SERVICE_URL || 'http://127.0.0.1:8001').replace(/\/$/, '')

// Keep video uploads purely in memory and forward immediately to Python OpenCV service; never store raw CCTV video in Express.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 60 * 1024 * 1024 },
})

async function fetchVision(path, options = {}) {
  const res = await fetch(`${VISION_BASE}${path}`, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.detail || data.error || `Vision service error (${res.status})`)
  }
  return data
}

// ---------- Internal webhook from Python OpenCV processor ----------
router.post('/internal/detection-update', async (req, res, next) => {
  try {
    const { cameraId, zoneId, peopleCount, sourceType, simulated = false, status, error } = req.body || {}
    if (cameraId && (status === 'error' || status === 'stopped')) {
      const updatedCam = await updateCamera(cameraId, {
        connectionStatus: status === 'error' ? 'error' : 'offline',
        lastError: error || null,
        lastUpdatedAt: new Date(),
      })
      if (updatedCam) emitCrowdCameraStatus({ camera: updatedCam })
      if (status === 'error') {
        // Notice: never resolve active congestion alerts when a camera disconnects/errors.
        return res.json({ ok: true, cameraUpdated: true })
      }
    }

    if (!zoneId || peopleCount === undefined) {
      return res.json({ ok: true })
    }

    const updatedZone = await processZoneOccupancyUpdate({
      zoneId,
      cameraId,
      peopleCount: Number(peopleCount),
      sourceType: sourceType || 'demo_video',
      simulated: Boolean(simulated),
    })

    return res.json({ ok: true, zone: updatedZone })
  } catch (err) {
    next(err)
  }
})

// ---------- Camera Management (Admin CRUD, Staff/Admin read) ----------
router.get('/cameras', requireRole('admin', 'staff'), async (_req, res, next) => {
  try {
    const cameras = await listCameras()
    res.json({ cameras })
  } catch (err) {
    next(err)
  }
})

router.post('/cameras', requireRole('admin'), async (req, res, next) => {
  try {
    const {
      cameraId,
      cameraName,
      departmentId = 'dept-gen',
      departmentName = 'General Medicine & OPD',
      floor = 'Ground Floor',
      sourceType = 'demo_video',
      zoneIds = [],
      rtspUrlPlaceholder = '',
    } = req.body || {}

    if (!cameraId || !cameraName) {
      return res.status(400).json({ error: 'cameraId and cameraName are required.' })
    }
    const existing = await getCamera(cameraId)
    if (existing) {
      return res.status(409).json({ error: `Camera ${cameraId} already exists.` })
    }

    const camera = await createCamera({
      cameraId: String(cameraId).trim(),
      cameraName: String(cameraName).trim(),
      departmentId,
      departmentName,
      floor,
      sourceType,
      connectionStatus: sourceType === 'rtsp_planned' ? 'planned' : 'offline',
      zoneIds: Array.isArray(zoneIds) ? zoneIds : [],
      rtspUrlPlaceholder,
      lastUpdatedAt: new Date(),
    })
    emitCrowdCameraStatus({ camera })
    res.status(201).json({ ok: true, camera })
  } catch (err) {
    next(err)
  }
})

router.put('/cameras/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const updated = await updateCamera(req.params.id, req.body || {})
    if (!updated) return res.status(404).json({ error: 'Camera not found.' })
    emitCrowdCameraStatus({ camera: updated })
    res.json({ ok: true, camera: updated })
  } catch (err) {
    next(err)
  }
})

router.delete('/cameras/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const deleted = await deleteCamera(req.params.id)
    if (!deleted) return res.status(404).json({ error: 'Camera not found.' })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ---------- Zone Management ----------
router.get('/zones', requireRole('admin', 'staff'), async (_req, res, next) => {
  try {
    const zones = await listZones()
    res.json({ zones })
  } catch (err) {
    next(err)
  }
})

router.post('/zones', requireRole('admin'), async (req, res, next) => {
  try {
    const {
      zoneId,
      zoneName,
      department = 'General Medicine & OPD',
      departmentId = 'dept-gen',
      floor = 'Ground Floor',
      cameraId = null,
      capacity = 20,
      warningThreshold = 0.6,
      highThreshold = 0.85,
      regionCoordinates = [],
    } = req.body || {}

    if (!zoneId || !zoneName) {
      return res.status(400).json({ error: 'zoneId and zoneName are required.' })
    }
    const existing = await getZone(zoneId)
    if (existing) return res.status(409).json({ error: `Zone ${zoneId} already exists.` })

    const zone = await createZone({
      zoneId: String(zoneId).trim(),
      zoneName: String(zoneName).trim(),
      department,
      departmentId,
      floor,
      cameraId,
      capacity: Math.max(1, Number(capacity)),
      warningThreshold: Number(warningThreshold),
      highThreshold: Number(highThreshold),
      resolutionThreshold: 0.5,
      regionCoordinates,
      currentOccupancy: 0,
      occupancyRatio: 0,
      crowdStatus: 'low',
      isSimulated: true,
      lastUpdatedAt: new Date(),
      schematicBox: { x: 0, y: 2, w: 2, h: 1 },
      threeDAnchor: { x: 0, y: 0, z: 0 },
    })

    res.status(201).json({ ok: true, zone })
  } catch (err) {
    next(err)
  }
})

router.put('/zones/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const patch = { ...(req.body || {}) }
    if (patch.capacity !== undefined) {
      patch.capacity = Math.max(1, Number(patch.capacity))
    }
    const updated = await updateZone(req.params.id, patch)
    if (!updated) return res.status(404).json({ error: 'Crowd zone not found.' })

    // Recompute classification when capacity/thresholds change
    const reclassified = await processZoneOccupancyUpdate({
      zoneId: updated.zoneId,
      cameraId: updated.cameraId,
      peopleCount: updated.currentOccupancy,
      sourceType: updated.isSimulated ? 'simulated' : 'demo_video',
      simulated: updated.isSimulated,
    })

    res.json({ ok: true, zone: reclassified })
  } catch (err) {
    next(err)
  }
})

router.delete('/zones/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const ok = await deleteZone(req.params.id)
    if (!ok) return res.status(404).json({ error: 'Crowd zone not found.' })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ---------- Video & Webcam Processing (Proxied to Python FastAPI + OpenCV) ----------
router.get('/processing/status', requireRole('admin', 'staff'), async (req, res) => {
  try {
    const cameraId = req.query.cameraId ? `?camera_id=${encodeURIComponent(String(req.query.cameraId))}` : ''
    const status = await fetchVision(`/processing/status${cameraId}`)
    res.json({ visionOnline: true, ...status })
  } catch (err) {
    res.json({
      visionOnline: false,
      error: err instanceof Error ? err.message : 'Python OpenCV vision service is not reachable.',
      sessions: {},
    })
  }
})

router.post(
  '/processing/start',
  requireRole('admin'),
  upload.single('file'),
  async (req, res) => {
    try {
      const {
        cameraId = 'CAM-GRD-REG',
        zoneId = 'zone-registration',
        sourceType = 'demo_video',
        webcamIndex = '0',
        frameStride = '4',
        showBoxes = 'true',
        showLabels = 'true',
      } = req.body || {}

      const camera = await getCamera(cameraId)
      const zone = await getZone(zoneId)
      if (!zone) return res.status(404).json({ error: 'Selected monitoring zone not found.' })

      const roiJson = JSON.stringify(zone.regionCoordinates || [])

      if (sourceType === 'demo_video') {
        if (!req.file) {
          return res.status(400).json({ error: 'Please upload a recorded video file (.mp4, .avi, .mov).' })
        }
        const form = new FormData()
        form.append(
          'file',
          new Blob([req.file.buffer], { type: req.file.mimetype || 'video/mp4' }),
          req.file.originalname || 'demo_video.mp4',
        )
        form.append('camera_id', cameraId)
        form.append('camera_name', camera?.cameraName || cameraId)
        form.append('zone_id', zoneId)
        form.append('zone_name', zone.zoneName)
        form.append('roi_json', roiJson)
        form.append('frame_stride', String(frameStride))
        form.append('show_boxes', String(showBoxes))
        form.append('show_labels', String(showLabels))

        const result = await fetchVision('/processing/start-video', { method: 'POST', body: form })
        if (camera) {
          const updatedCam = await updateCamera(cameraId, {
            sourceType: 'demo_video',
            connectionStatus: 'processing',
            lastError: null,
          })
          emitCrowdCameraStatus({ camera: updatedCam })
        }
        return res.json(result)
      }

      if (sourceType === 'webcam') {
        const result = await fetchVision('/processing/start-webcam', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            camera_id: cameraId,
            camera_name: camera?.cameraName || cameraId,
            zone_id: zoneId,
            zone_name: zone.zoneName,
            webcam_index: Number(webcamIndex) || 0,
            roi_points: zone.regionCoordinates || [],
            frame_stride: Number(frameStride) || 3,
            show_boxes: showBoxes !== 'false' && showBoxes !== false,
            show_labels: showLabels !== 'false' && showLabels !== false,
          }),
        })
        if (camera) {
          const updatedCam = await updateCamera(cameraId, {
            sourceType: 'webcam',
            connectionStatus: 'processing',
            lastError: null,
          })
          emitCrowdCameraStatus({ camera: updatedCam })
        }
        return res.json(result)
      }

      return res.status(400).json({ error: `Unsupported sourceType for CV processing: ${sourceType}` })
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to start video processing.',
      })
    }
  },
)

router.post(
  '/processing/analyze-frame',
  requireRole('admin'),
  upload.single('frame'),
  async (req, res) => {
    try {
      const {
        cameraId = 'CAM-1F-OPD',
        zoneId = 'zone-opd-waiting',
        showBoxes = 'true',
        showLabels = 'true',
      } = req.body || {}
      if (!req.file) return res.status(400).json({ error: 'Frame image is required.' })

      const camera = await getCamera(cameraId)
      const zone = await getZone(zoneId)
      if (!zone) return res.status(404).json({ error: 'Zone not found.' })

      const form = new FormData()
      form.append('frame', new Blob([req.file.buffer], { type: 'image/jpeg' }), 'frame.jpg')
      form.append('camera_id', cameraId)
      form.append('camera_name', camera?.cameraName || 'Browser Webcam')
      form.append('zone_id', zoneId)
      form.append('zone_name', zone.zoneName)
      form.append('roi_json', JSON.stringify(zone.regionCoordinates || []))
      form.append('show_boxes', String(showBoxes))
      form.append('show_labels', String(showLabels))

      const result = await fetchVision('/processing/analyze-frame', { method: 'POST', body: form })
      return res.json(result)
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Frame analysis failed.',
      })
    }
  },
)

router.post('/processing/stop', requireRole('admin'), async (req, res) => {
  try {
    const { cameraId } = req.body || {}
    if (!cameraId) return res.status(400).json({ error: 'cameraId is required.' })
    const result = await fetchVision('/processing/stop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ camera_id: cameraId }),
    })
    const updatedCam = await updateCamera(cameraId, { connectionStatus: 'offline' })
    if (updatedCam) emitCrowdCameraStatus({ camera: updatedCam })
    return res.json(result)
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to stop processing.',
    })
  }
})

router.post('/processing/options', requireRole('admin'), async (req, res) => {
  try {
    const { cameraId, showBoxes, showLabels, roiPoints } = req.body || {}
    const result = await fetchVision('/processing/options', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        camera_id: cameraId,
        show_boxes: showBoxes,
        show_labels: showLabels,
        roi_points: roiPoints,
      }),
    })
    return res.json(result)
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed.' })
  }
})

// MJPEG stream proxy (accepts Bearer header or ?token= for <img> tags)
router.get('/processing/stream/:cameraId', async (req, res) => {
  const tokenParam = String(req.query.token || '')
  const hasToken =
    Boolean(req.auth && ['admin', 'staff'].includes(req.auth.role)) ||
    tokenParam.startsWith('demo-token:admin:') ||
    tokenParam.startsWith('demo-token:staff:')

  if (!hasToken) {
    return res.status(401).json({ error: 'Authentication required for camera stream.' })
  }

  try {
    const upstream = await fetch(`${VISION_BASE}/processing/stream/${encodeURIComponent(req.params.cameraId)}`)
    if (!upstream.ok || !upstream.body) {
      return res.status(404).json({ error: 'Stream unavailable.' })
    }
    res.setHeader(
      'Content-Type',
      upstream.headers.get('content-type') || 'multipart/x-mixed-replace; boundary=frame',
    )
    const nodeStream = Readable.fromWeb(upstream.body)
    nodeStream.pipe(res)
    req.on('close', () => {
      nodeStream.destroy()
    })
  } catch {
    res.status(502).json({ error: 'Vision stream unreachable.' })
  }
})

// ---------- Occupancy, History, Alerts & Recommendations ----------
router.get('/occupancy', requireRole('admin', 'staff'), async (_req, res, next) => {
  try {
    const [zones, cameras, alerts] = await Promise.all([
      listZones(),
      listCameras(),
      listCrowdAlerts({ status: 'active' }),
    ])

    const deptTotals = new Map()
    for (const z of zones) {
      const cur = deptTotals.get(z.department) || { department: z.department, people: 0, capacity: 0, zones: 0 }
      cur.people += z.currentOccupancy
      cur.capacity += z.capacity
      cur.zones += 1
      deptTotals.set(z.department, cur)
    }

    const overview = {
      activeCameras: cameras.filter((c) => c.connectionStatus === 'online' || c.connectionStatus === 'processing').length,
      totalZones: zones.length,
      totalPeopleDetected: zones.reduce((s, z) => s + z.currentOccupancy, 0),
      highCongestionZones: zones.filter((z) => z.crowdStatus === 'high').length,
      activeAlerts: alerts.length,
    }

    res.json({
      overview,
      zones,
      cameras,
      departmentBreakdown: Array.from(deptTotals.values()),
      statusDistribution: {
        low: zones.filter((z) => z.crowdStatus === 'low').length,
        medium: zones.filter((z) => z.crowdStatus === 'medium').length,
        high: zones.filter((z) => z.crowdStatus === 'high').length,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.get('/occupancy/:zoneId', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const zone = await getZone(req.params.zoneId)
    if (!zone) return res.status(404).json({ error: 'Zone not found.' })
    const camera = zone.cameraId ? await getCamera(zone.cameraId) : null
    const history = await getSnapshotsForZone(zone.zoneId, 25)
    res.json({ zone, camera, history })
  } catch (err) {
    next(err)
  }
})

router.get('/history/:zoneId', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const history = await getSnapshotsForZone(req.params.zoneId, 40)
    res.json({ zoneId: req.params.zoneId, history })
  } catch (err) {
    next(err)
  }
})

router.get('/alerts', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const status = req.query.status ? String(req.query.status) : undefined
    const alerts = await listCrowdAlerts({ status, limit: 100 })
    res.json({ alerts })
  } catch (err) {
    next(err)
  }
})

router.post('/alerts/:id/acknowledge', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const existing = await getCrowdAlertById(req.params.id)
    if (!existing) return res.status(404).json({ error: 'Crowd alert not found.' })

    const { acknowledgedBy = 'Hospital Staff', note } = req.body || {}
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
    const updated = await updateCrowdAlert(req.params.id, update)
    emitCrowdAlertUpdated({ alert: updated })
    res.json({ ok: true, alert: updated })
  } catch (err) {
    next(err)
  }
})

router.post('/alerts/:id/notes', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const existing = await getCrowdAlertById(req.params.id)
    if (!existing) return res.status(404).json({ error: 'Crowd alert not found.' })

    const { author = 'Hospital Staff', note, markReviewed = false } = req.body || {}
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
    const updated = await updateCrowdAlert(req.params.id, update)
    emitCrowdAlertUpdated({ alert: updated })
    res.json({ ok: true, alert: updated })
  } catch (err) {
    next(err)
  }
})

router.get('/recommendations', requireRole('admin', 'staff'), async (_req, res, next) => {
  try {
    const result = await getCrowdRecommendations()
    res.json(result)
  } catch (err) {
    next(err)
  }
})

// Controlled simulation update for multi-zone demo testing (explicitly marked simulated)
router.post('/simulate-step', requireRole('admin'), async (req, res, next) => {
  try {
    const { zoneId, peopleCount } = req.body || {}
    if (!zoneId || peopleCount === undefined) {
      return res.status(400).json({ error: 'zoneId and peopleCount are required.' })
    }
    const updated = await processZoneOccupancyUpdate({
      zoneId,
      peopleCount: Math.max(0, Number(peopleCount)),
      sourceType: 'simulated',
      simulated: true,
    })
    res.json({ ok: true, zone: updated })
  } catch (err) {
    next(err)
  }
})

export default router
