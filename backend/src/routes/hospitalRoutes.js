import crypto from 'node:crypto'
import { Router } from 'express'
import { requireRole } from '../middleware/authMiddleware.js'
import {
  createAppointment,
  createDoctor,
  createRoom,
  createVisitorShare,
  findBookedSlot,
  findVisitorShareByHash,
  getAppointment,
  getDoctor,
  getFloor,
  getLatestCheckpointForShare,
  getRoom,
  listAppointments,
  listDepartments,
  listDoctors,
  listFloors,
  listNavNodes,
  listRooms,
  listVisitorSharesByPatient,
  revokeVisitorShareByHash,
  saveVisitorCheckpoint,
  updateAppointment,
  updateDoctor,
  updateRoom,
  upsertDepartment,
} from '../services/hospitalStore.js'
import { calculateIndoorRoute } from '../services/navigationEngine.js'
import { PatientModel } from '../models/Patient.js'
import { resolvePatientIdForAuth } from '../services/socketService.js'

const router = Router()

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex')
}

function addMinutesToTimeLabel(startTime, mins = 30) {
  const match = String(startTime).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (!match) return startTime
  let hours = Number(match[1])
  const minutes = Number(match[2])
  const ampm = match[3].toUpperCase()
  if (ampm === 'PM' && hours !== 12) hours += 12
  if (ampm === 'AM' && hours === 12) hours = 0
  const total = hours * 60 + minutes + mins
  const nextH24 = Math.floor(total / 60) % 24
  const nextM = total % 60
  const nextAmpm = nextH24 >= 12 ? 'PM' : 'AM'
  const nextH12 = nextH24 % 12 === 0 ? 12 : nextH24 % 12
  return `${String(nextH12).padStart(2, '0')}:${String(nextM).padStart(2, '0')} ${nextAmpm}`
}

// =========================================================================
// 1. HOSPITAL LAYOUT (/api/hospital/*)
// =========================================================================
router.get('/hospital/floors', async (_req, res, next) => {
  try {
    const floors = await listFloors()
    res.json({ floors })
  } catch (err) {
    next(err)
  }
})

router.get('/hospital/floors/:floorId', async (req, res, next) => {
  try {
    const floor = await getFloor(req.params.floorId)
    if (!floor) return res.status(404).json({ error: 'Floor not found.' })
    const rooms = await listRooms({ floorId: floor.floorId })
    res.json({ floor, rooms })
  } catch (err) {
    next(err)
  }
})

router.get('/hospital/departments', async (_req, res, next) => {
  try {
    const departments = await listDepartments()
    res.json({ departments })
  } catch (err) {
    next(err)
  }
})

router.post('/hospital/departments', requireRole('admin'), async (req, res, next) => {
  try {
    const { departmentId, departmentName, floorId = 'floor-0', colorHex = '#0d9488', description = '' } = req.body || {}
    if (!departmentId || !departmentName) {
      return res.status(400).json({ error: 'departmentId and departmentName are required.' })
    }
    const floor = await getFloor(floorId)
    const saved = await upsertDepartment({
      departmentId: String(departmentId).trim(),
      departmentName: String(departmentName).trim(),
      floorId,
      floorNumber: floor?.floorNumber ?? 0,
      colorHex,
      description,
    })
    res.status(201).json({ ok: true, department: saved })
  } catch (err) {
    next(err)
  }
})

router.put('/hospital/departments/:departmentId', requireRole('admin'), async (req, res, next) => {
  try {
    const floor = req.body?.floorId ? await getFloor(req.body.floorId) : null
    const saved = await upsertDepartment({
      ...(req.body || {}),
      departmentId: req.params.departmentId,
      ...(floor ? { floorNumber: floor.floorNumber } : {}),
    })
    res.json({ ok: true, department: saved })
  } catch (err) {
    next(err)
  }
})

router.get('/hospital/rooms', async (req, res, next) => {
  try {
    const filter = {}
    if (req.query.floorId) filter.floorId = String(req.query.floorId)
    if (req.query.departmentId) filter.departmentId = String(req.query.departmentId)
    const rooms = await listRooms(filter)
    res.json({ rooms })
  } catch (err) {
    next(err)
  }
})

router.get('/hospital/rooms/:roomId', async (req, res, next) => {
  try {
    const room = await getRoom(req.params.roomId)
    if (!room) return res.status(404).json({ error: 'Hospital room not found.' })
    const doctors = await listDoctors({ assignedRoomId: room.roomId })
    res.json({ room, doctors })
  } catch (err) {
    next(err)
  }
})

router.post('/hospital/rooms', requireRole('admin'), async (req, res, next) => {
  try {
    const {
      roomId,
      roomNumber,
      roomName,
      floorId = 'floor-1',
      departmentId = 'dept-gen',
      departmentName = 'General Medicine',
      roomType = 'consultation',
      availabilityStatus = 'available',
      coordinates3D,
      navNodeId = 'node-1-corr-c',
    } = req.body || {}

    if (!roomId || !roomNumber || !roomName) {
      return res.status(400).json({ error: 'roomId, roomNumber, and roomName are required.' })
    }
    const existing = await getRoom(roomId)
    if (existing) return res.status(409).json({ error: `Room ${roomId} already exists.` })

    const floor = await getFloor(floorId)
    const room = await createRoom({
      roomId: String(roomId).trim(),
      roomNumber: String(roomNumber).trim(),
      roomName: String(roomName).trim(),
      floorId,
      floorNumber: floor?.floorNumber ?? 0,
      departmentId,
      departmentName,
      roomType,
      availabilityStatus,
      coordinates3D: coordinates3D || { x: 0, y: floor?.elevationY ?? 0, z: 8, w: 6, d: 5, h: 3.4 },
      navNodeId,
      crowdZoneId: null,
    })
    res.status(201).json({ ok: true, room })
  } catch (err) {
    next(err)
  }
})

router.put('/hospital/rooms/:roomId', requireRole('admin'), async (req, res, next) => {
  try {
    const patch = { ...(req.body || {}) }
    if (patch.floorId) {
      const floor = await getFloor(patch.floorId)
      if (floor) patch.floorNumber = floor.floorNumber
    }
    const updated = await updateRoom(req.params.roomId, patch)
    if (!updated) return res.status(404).json({ error: 'Room not found.' })
    res.json({ ok: true, room: updated })
  } catch (err) {
    next(err)
  }
})

// =========================================================================
// 2. DOCTOR MANAGEMENT (/api/doctors/*)
// =========================================================================
router.get('/doctors', async (req, res, next) => {
  try {
    const filter = {}
    if (req.query.departmentId) filter.departmentId = String(req.query.departmentId)
    const doctors = await listDoctors(filter)
    res.json({ doctors })
  } catch (err) {
    next(err)
  }
})

router.get('/doctors/:doctorId', async (req, res, next) => {
  try {
    const doctor = await getDoctor(req.params.doctorId)
    if (!doctor) return res.status(404).json({ error: 'Doctor not found.' })
    res.json({ doctor })
  } catch (err) {
    next(err)
  }
})

router.post('/doctors', requireRole('admin'), async (req, res, next) => {
  try {
    const {
      doctorId,
      name,
      specialisation,
      departmentId,
      departmentName,
      assignedRoomId,
      experienceYears = 6,
      bio = '',
    } = req.body || {}
    if (!doctorId || !name || !specialisation || !departmentId || !assignedRoomId) {
      return res.status(400).json({ error: 'doctorId, name, specialisation, departmentId, and assignedRoomId are required.' })
    }
    const room = await getRoom(assignedRoomId)
    const initials = String(name)
      .replace(/^Dr\.?\s*/i, '')
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('')

    const doctor = await createDoctor({
      doctorId: String(doctorId).trim(),
      name: String(name).trim(),
      specialisation,
      departmentId,
      departmentName: departmentName || room?.departmentName || 'General Medicine',
      assignedRoomId,
      assignedRoomNumber: room?.roomNumber || assignedRoomId,
      floorId: room?.floorId || 'floor-1',
      avatarInitials: initials || 'DR',
      experienceYears: Number(experienceYears) || 6,
      bio,
      availabilitySchedule: {
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        slots: ['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:30 AM', '02:00 PM', '03:00 PM', '04:00 PM'],
      },
      isAvailable: true,
      isDemo: true,
    })
    res.status(201).json({ ok: true, doctor })
  } catch (err) {
    next(err)
  }
})

router.put('/doctors/:doctorId', requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const patch = { ...(req.body || {}) }
    if (patch.assignedRoomId) {
      const room = await getRoom(patch.assignedRoomId)
      if (room) {
        patch.assignedRoomNumber = room.roomNumber
        patch.floorId = room.floorId
      }
    }
    const updated = await updateDoctor(req.params.doctorId, patch)
    if (!updated) return res.status(404).json({ error: 'Doctor not found.' })
    res.json({ ok: true, doctor: updated })
  } catch (err) {
    next(err)
  }
})

// =========================================================================
// 3. APPOINTMENT BOOKING & MANAGEMENT (/api/appointments/*)
// =========================================================================
router.get('/appointments/availability', async (req, res, next) => {
  try {
    const { doctorId, date } = req.query
    if (!doctorId || !date) {
      return res.status(400).json({ error: 'doctorId and date (YYYY-MM-DD) are required.' })
    }
    const doctor = await getDoctor(String(doctorId))
    if (!doctor) return res.status(404).json({ error: 'Doctor not found.' })

    const existing = await listAppointments({
      doctorId: doctor.doctorId,
      appointmentDate: String(date),
    })
    const bookedTimes = new Set(
      existing.filter((a) => a.status !== 'cancelled').map((a) => a.startTime),
    )

    const slots = (doctor.availabilitySchedule?.slots || []).map((time) => ({
      startTime: time,
      endTime: addMinutesToTimeLabel(time, 30),
      available: doctor.isAvailable && !bookedTimes.has(time),
    }))

    res.json({ doctorId: doctor.doctorId, date: String(date), isDemoSchedule: true, slots })
  } catch (err) {
    next(err)
  }
})

router.get('/appointments/my-appointments', requireRole('patient'), async (req, res, next) => {
  try {
    const patientId = resolvePatientIdForAuth(req.auth)
    if (!patientId) {
      return res.status(403).json({ error: 'Patient identity unavailable.' })
    }
    const appointments = await listAppointments({ patientId })
    res.json({ appointments })
  } catch (err) {
    next(err)
  }
})

router.get('/appointments', requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const filter = {}
    if (req.query.doctorId) filter.doctorId = String(req.query.doctorId)
    if (req.query.departmentId) filter.departmentId = String(req.query.departmentId)
    if (req.query.date) filter.appointmentDate = String(req.query.date)
    const appointments = await listAppointments(filter)
    res.json({ appointments })
  } catch (err) {
    next(err)
  }
})

router.post('/appointments', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const {
      doctorId,
      appointmentDate,
      startTime,
      reason = 'Consultation',
      patientName = 'Aarav Sharma',
    } = req.body || {}

    if (!doctorId || !appointmentDate || !startTime) {
      return res.status(400).json({ error: 'doctorId, appointmentDate, and startTime are required.' })
    }

    const doctor = await getDoctor(doctorId)
    if (!doctor) return res.status(404).json({ error: 'Selected doctor not found.' })
    if (!doctor.isAvailable) {
      return res.status(400).json({ error: 'Selected doctor is currently unavailable for bookings.' })
    }

    const collision = await findBookedSlot(doctorId, appointmentDate, startTime)
    if (collision) {
      return res.status(409).json({
        error: `Slot ${startTime} on ${appointmentDate} is already booked for ${doctor.name}. Please choose another slot.`,
      })
    }

    const room = await getRoom(doctor.assignedRoomId)
    const floor = await getFloor(doctor.floorId)
    const patientId =
      req.auth.role === 'patient'
        ? resolvePatientIdForAuth(req.auth)
        : req.body.patientId || 'pat-1'

    if (!patientId) {
      return res.status(403).json({ error: 'Patient identity unavailable.' })
    }

    let resolvedPatientName = patientName
    if (req.auth.role === 'patient') {
      const patDoc = await PatientModel.findOne({
        $or: [{ patientId }, { userId: req.auth.userId }],
      }).lean()
      resolvedPatientName = patDoc?.fullName || (patientId === 'pat-1' ? 'Aarav Sharma' : 'Patient')
    }

    const appointment = await createAppointment({
      appointmentId: `APT-${Date.now().toString().slice(-5)}`,
      patientId,
      patientName: resolvedPatientName,
      doctorId: doctor.doctorId,
      doctorName: doctor.name,
      departmentId: doctor.departmentId,
      departmentName: doctor.departmentName,
      roomId: doctor.assignedRoomId,
      roomNumber: doctor.assignedRoomNumber,
      floorId: doctor.floorId,
      floorName: floor?.floorName || 'Second Floor',
      appointmentDate,
      startTime,
      endTime: addMinutesToTimeLabel(startTime, 30),
      reason: String(reason).trim() || 'Consultation',
      status: 'scheduled',
      isDemo: patientId === 'pat-1',
      navNodeId: room?.navNodeId || null,
    })

    res.status(201).json({ ok: true, appointment })
  } catch (err) {
    next(err)
  }
})

router.get('/appointments/:appointmentId', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const appt = await getAppointment(req.params.appointmentId)
    if (!appt) return res.status(404).json({ error: 'Appointment not found.' })
    if (req.auth.role === 'patient' && appt.patientId !== resolvePatientIdForAuth(req.auth)) {
      return res.status(403).json({ error: 'Access restricted.' })
    }
    res.json({ appointment: appt })
  } catch (err) {
    next(err)
  }
})

router.patch('/appointments/:appointmentId/status', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const appt = await getAppointment(req.params.appointmentId)
    if (!appt) return res.status(404).json({ error: 'Appointment not found.' })

    const { status } = req.body || {}
    const valid = ['scheduled', 'checked_in', 'in_progress', 'completed', 'cancelled']
    if (!valid.includes(status)) {
      return res.status(400).json({ error: 'Invalid appointment status.' })
    }

    if (req.auth.role === 'patient') {
      if (appt.patientId !== resolvePatientIdForAuth(req.auth)) {
        return res.status(403).json({ error: 'Access restricted.' })
      }
      if (status !== 'cancelled') {
        return res.status(403).json({ error: 'Patients may only cancel their own appointments.' })
      }
    }

    const updated = await updateAppointment(req.params.appointmentId, { status })
    res.json({ ok: true, appointment: updated })
  } catch (err) {
    next(err)
  }
})

router.delete('/appointments/:appointmentId', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const appt = await getAppointment(req.params.appointmentId)
    if (!appt) return res.status(404).json({ error: 'Appointment not found.' })
    if (req.auth.role === 'patient' && appt.patientId !== resolvePatientIdForAuth(req.auth)) {
      return res.status(403).json({ error: 'Access restricted.' })
    }
    const updated = await updateAppointment(req.params.appointmentId, { status: 'cancelled' })
    res.json({ ok: true, appointment: updated })
  } catch (err) {
    next(err)
  }
})

// =========================================================================
// 4. INDOOR NAVIGATION (/api/navigation/*)
// =========================================================================
router.get('/navigation/nodes', async (_req, res, next) => {
  try {
    const nodes = await listNavNodes()
    res.json({ nodes })
  } catch (err) {
    next(err)
  }
})

router.get('/navigation/destinations', async (_req, res, next) => {
  try {
    const [rooms, doctors] = await Promise.all([listRooms(), listDoctors()])
    const docsByRoom = new Map()
    for (const d of doctors) {
      const arr = docsByRoom.get(d.assignedRoomId) || []
      arr.push(d)
      docsByRoom.set(d.assignedRoomId, arr)
    }

    const destinations = rooms.map((r) => ({
      ...r,
      doctors: docsByRoom.get(r.roomId) || [],
    }))
    res.json({ destinations })
  } catch (err) {
    next(err)
  }
})

router.get('/navigation/route', async (req, res) => {
  try {
    const from = String(req.query.from || 'node-entrance')
    const to = String(req.query.to || '')
    if (!to) return res.status(400).json({ error: 'Destination nodeId (to) is required.' })
    const accessible = req.query.accessible === 'true'
    const crowdAware = req.query.crowdAware !== 'false'

    const result = await calculateIndoorRoute({
      fromNodeId: from,
      toNodeId: to,
      accessible,
      crowdAware,
    })
    res.json(result)
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to compute route.' })
  }
})

// =========================================================================
// 5. VISITOR LOCATION SHARING & QR CHECKPOINTS (/api/visitor-sharing/*)
// =========================================================================
router.post('/visitor-sharing/create', requireRole('patient'), async (req, res, next) => {
  try {
    const patientId = resolvePatientIdForAuth(req.auth)
    if (!patientId) {
      return res.status(403).json({ error: 'Patient identity unavailable.' })
    }
    const patDoc = await PatientModel.findOne({
      $or: [{ patientId }, { userId: req.auth.userId }],
    }).lean()
    const assignedRoomId = patDoc?.roomId || (patientId === 'pat-1' ? 'rm-206' : null)
    const { expiresInHours = 6, roomId = assignedRoomId, allowCheckpoints = true } = req.body || {}

    if (!roomId) {
      return res.status(400).json({ error: 'Visitor navigation pass requires an assigned hospital room.' })
    }
    if (assignedRoomId && roomId !== assignedRoomId) {
      return res.status(403).json({ error: 'Patients may only create visitor passes for their assigned room.' })
    }

    const room = await getRoom(roomId)
    if (!room) return res.status(404).json({ error: 'Authorised patient room not found.' })
    const floor = await getFloor(room.floorId)

    const rawToken = crypto.randomBytes(24).toString('base64url')
    const tokenHash = hashToken(rawToken)
    const hours = Math.max(1, Math.min(72, Number(expiresInHours) || 6))
    const expiresAt = new Date(Date.now() + hours * 3600 * 1000)

    const created = await createVisitorShare({
      tokenHash,
      patientId,
      patientDisplayLabel: `Room ${room.roomNumber} Visitor Pass`,
      roomId: room.roomId,
      roomNumber: room.roomNumber,
      roomName: room.roomName,
      departmentName: room.departmentName,
      floorId: room.floorId,
      floorName: floor?.floorName || 'Second Floor',
      expiresAt,
      revokedAt: null,
      permissions: { allowCheckpoints: Boolean(allowCheckpoints) },
    })

    res.status(201).json({
      ok: true,
      token: rawToken,
      shareId: created.id || created._id,
      sharePath: `/visitor/navigate/${rawToken}`,
      roomNumber: room.roomNumber,
      roomName: room.roomName,
      floorName: created.floorName,
      expiresAt: created.expiresAt,
    })
  } catch (err) {
    next(err)
  }
})

router.get('/visitor-sharing/my-links', requireRole('patient'), async (req, res, next) => {
  try {
    const patientId = resolvePatientIdForAuth(req.auth)
    if (!patientId) {
      return res.status(403).json({ error: 'Patient identity unavailable.' })
    }
    const shares = await listVisitorSharesByPatient(patientId)
    const enriched = await Promise.all(
      shares.map(async (s) => {
        const shareId = String(s.id || s._id)
        const cp = await getLatestCheckpointForShare(shareId)
        return {
          shareId,
          tokenHashPrefix: s.tokenHash.slice(0, 10),
          patientDisplayLabel: s.patientDisplayLabel,
          roomNumber: s.roomNumber,
          roomName: s.roomName,
          floorName: s.floorName,
          expiresAt: s.expiresAt,
          revokedAt: s.revokedAt,
          isActive: !s.revokedAt && new Date(s.expiresAt).getTime() > Date.now(),
          // Only expose visitor's last-known checkpoint if visitor enabled active sharing
          latestCheckpoint:
            cp && cp.sharingStatus === 'active'
              ? {
                  checkpointLabel: cp.checkpointLabel,
                  lastKnownLocation: cp.lastKnownLocation,
                  recordedAt: cp.recordedAt,
                }
              : null,
          visitorSharingStatus: cp?.sharingStatus || 'none',
        }
      }),
    )
    res.json({ shares: enriched })
  } catch (err) {
    next(err)
  }
})

router.post('/visitor-sharing/:token/revoke', requireRole('patient', 'admin'), async (req, res, next) => {
  try {
    const { token } = req.params
    const tokenHash = hashToken(token)
    const existing = await findVisitorShareByHash(tokenHash)
    if (!existing) {
      return res.status(404).json({ error: 'Visitor share link not found.' })
    }
    if (req.auth.role === 'patient' && existing.patientId !== resolvePatientIdForAuth(req.auth)) {
      return res.status(403).json({ error: 'Access restricted.' })
    }
    const revoked = await revokeVisitorShareByHash(tokenHash)
    if (!revoked) {
      return res.status(404).json({ error: 'Visitor share link not found.' })
    }
    res.json({ ok: true, revokedAt: revoked.revokedAt })
  } catch (err) {
    next(err)
  }
})

// Revoke by shareId prefix / tokenHashPrefix when patient revokes from list without raw token
router.post('/visitor-sharing/revoke-by-id', requireRole('patient'), async (req, res, next) => {
  try {
    const patientId = resolvePatientIdForAuth(req.auth)
    if (!patientId) {
      return res.status(403).json({ error: 'Patient identity unavailable.' })
    }
    const { shareId } = req.body || {}
    const shares = await listVisitorSharesByPatient(patientId)
    const target = shares.find((s) => String(s.id || s._id) === shareId)
    if (!target) return res.status(404).json({ error: 'Share link not found.' })
    const revoked = await revokeVisitorShareByHash(target.tokenHash)
    res.json({ ok: true, revokedAt: revoked.revokedAt })
  } catch (err) {
    next(err)
  }
})

// PUBLIC visitor access endpoint — never exposes patient ID, diagnosis, or vitals
router.get('/visitor-sharing/:token', async (req, res, next) => {
  try {
    const share = await findVisitorShareByHash(hashToken(req.params.token))
    if (!share) {
      return res.status(404).json({ error: 'Visitor navigation link is invalid.' })
    }
    if (share.revokedAt) {
      return res.status(410).json({ error: 'This visitor sharing link has been revoked by the patient.' })
    }
    if (new Date(share.expiresAt).getTime() <= Date.now()) {
      return res.status(410).json({ error: 'This visitor sharing link has expired.' })
    }

    const [room, floors, rooms, nodes] = await Promise.all([
      getRoom(share.roomId),
      listFloors(),
      listRooms(),
      listNavNodes(),
    ])
    if (!room) return res.status(404).json({ error: 'Destination room unavailable.' })

    const routeData = await calculateIndoorRoute({
      fromNodeId: 'node-entrance',
      toNodeId: room.navNodeId,
      accessible: false,
      crowdAware: true,
    })

    const shareId = String(share.id || share._id)
    const latestCheckpoint = await getLatestCheckpointForShare(shareId)

    res.json({
      hospitalName: 'CarePulse Smart Hospital',
      authorizedPassLabel: share.patientDisplayLabel,
      room: {
        roomId: room.roomId,
        roomNumber: room.roomNumber,
        roomName: room.roomName,
        departmentName: room.departmentName,
        floorId: room.floorId,
        floorName: share.floorName,
        navNodeId: room.navNodeId,
        coordinates3D: room.coordinates3D,
      },
      expiresAt: share.expiresAt,
      allowCheckpoints: share.permissions?.allowCheckpoints ?? true,
      latestCheckpoint,
      route: routeData,
      layout: { floors, rooms, nodes },
    })
  } catch (err) {
    next(err)
  }
})

// PUBLIC visitor QR checkpoint scan update
router.post('/visitor-sharing/:token/checkpoint', async (req, res, next) => {
  try {
    const share = await findVisitorShareByHash(hashToken(req.params.token))
    if (!share || share.revokedAt || new Date(share.expiresAt).getTime() <= Date.now()) {
      return res.status(410).json({ error: 'Visitor link is no longer active.' })
    }

    const { checkpointId, checkpointLabel, floorId = 'floor-0', sharingStatus = 'active' } = req.body || {}
    if (!checkpointId || !checkpointLabel) {
      return res.status(400).json({ error: 'checkpointId and checkpointLabel are required.' })
    }

    const shareId = String(share.id || share._id)
    const saved = await saveVisitorCheckpoint({
      visitorShareId: shareId,
      checkpointId: String(checkpointId),
      checkpointLabel: String(checkpointLabel),
      floorId: String(floorId),
      lastKnownLocation: String(checkpointLabel),
      recordedAt: new Date(),
      sharingStatus: sharingStatus === 'paused' ? 'paused' : 'active',
    })

    res.status(201).json({ ok: true, checkpoint: saved })
  } catch (err) {
    next(err)
  }
})

export default router
