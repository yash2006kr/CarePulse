import { Router } from 'express'
import { isDatabaseConnected } from '../config/db.js'
import {
  DEMO_ACTIVITY,
  DEMO_APPOINTMENTS,
  DEMO_DEPARTMENTS,
  DEMO_PATIENTS,
  DEMO_ROOMS,
  DEMO_STAFF,
} from '../data/demoSeed.js'
import { requireRole } from '../middleware/authMiddleware.js'
import { AppointmentModel } from '../models/Appointment.js'
import { DepartmentModel } from '../models/Department.js'
import { HospitalAppointmentModel, HospitalRoomModel } from '../models/HospitalModels.js'
import { PatientModel } from '../models/Patient.js'
import { RoomModel } from '../models/Room.js'
import { StaffModel } from '../models/Staff.js'
import { UserModel } from '../models/User.js'
import { listCrowdAlerts, listZones } from '../services/crowdStore.js'
import { submitPatientSymptom } from '../services/monitoringEngine.js'
import { getPatientPreferences, updatePatientPreferences } from '../services/notificationStore.js'
import { getAlerts, getReadingsForPatient } from '../services/respiratoryStore.js'
import { emitNewAlert, resolvePatientIdForAuth } from '../services/socketService.js'

const router = Router()

function mapRespiratoryAlertToLegacy(a) {
  return {
    id: a.id,
    title:
      a.priority === 'high_priority'
        ? 'CRITICAL RESPIRATORY ALERT'
        : 'Respiratory Attention Alert',
    description: a.triggeringReason,
    category: 'respiratory',
    severity: a.priority === 'high_priority' ? 'critical' : 'warning',
    status: a.status === 'reviewed' ? 'resolved' : a.status,
    location: `${a.floor} · Room ${a.roomNumber}`,
    patientId: a.patientId,
    targetRoles: ['patient', 'staff'],
    timestamp: a.createdAt
      ? new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : 'Recent',
    isDemo: true,
  }
}

async function loadPatientProfileForAuth(auth) {
  const patientId = resolvePatientIdForAuth(auth)
  if (isDatabaseConnected()) {
    const query = patientId
      ? { $or: [{ patientId }, { userId: auth.userId }] }
      : { userId: auth.userId }
    const doc = await PatientModel.findOne(query).lean()
    if (doc) {
      return {
        id: doc.patientId || String(doc._id),
        patientCode: doc.patientCode,
        fullName: doc.fullName,
        email: doc.email,
        age: doc.age ?? null,
        dateOfBirth: doc.dateOfBirth || null,
        gender: doc.gender || 'Prefer not to say',
        bloodGroup: doc.bloodGroup || 'Unknown',
        phone: doc.phone,
        admissionStatus: doc.admissionStatus || 'outpatient',
        verificationStatus: doc.verificationStatus || 'verified',
        verifiedAt: doc.verifiedAt || null,
        verifiedBy: doc.verifiedBy || null,
        assignedDoctorId: doc.assignedDoctorId || null,
        assignedDoctorName: doc.assignedDoctorName || null,
        departmentId: doc.departmentId || null,
        departmentName: doc.departmentName || null,
        roomId: doc.roomId || null,
        roomNumber: doc.roomNumber || null,
        floor: doc.floor || null,
        bedNumber: doc.bedNumber || null,
        monitoringStatus: doc.monitoringStatus || 'normal',
        baselineNote: doc.baselineNote || '',
        isDemo: Boolean(doc.isDemo),
      }
    }
  }
  if (patientId === 'pat-1') {
    return { ...DEMO_PATIENTS[0], verificationStatus: 'verified' }
  }
  return null
}

router.get('/patient', requireRole('patient'), async (req, res, next) => {
  try {
    const patient = await loadPatientProfileForAuth(req.auth)
    if (!patient) {
      return res.status(404).json({ error: 'Patient profile not found.' })
    }

    let appointments = []
    let room = null
    let assignedDoctor = null
    let department = null

    if (isDatabaseConnected()) {
      const [coreApts, hospApts, dbRoom, hospRoom, dbStaff, dbDept] = await Promise.all([
        AppointmentModel.find({ patientId: patient.id }).lean(),
        HospitalAppointmentModel.find({ patientId: patient.id }).lean(),
        patient.roomId
          ? RoomModel.findOne({ $or: [{ roomNumber: patient.roomNumber }, { roomNumber: patient.roomId.replace(/^rm-/i, '') }] }).lean()
          : Promise.resolve(null),
        patient.roomId ? HospitalRoomModel.findOne({ roomId: patient.roomId }).lean() : Promise.resolve(null),
        patient.assignedDoctorId
          ? StaffModel.findOne({
              $or: [
                { staffCode: patient.assignedDoctorId },
                ...(patient.assignedDoctorId === 'stf-1' ? [{ staffCode: 'ST-1084' }] : []),
              ],
            }).lean()
          : Promise.resolve(null),
        patient.departmentId
          ? DepartmentModel.findOne({
              $or: [
                { code: patient.departmentId.toUpperCase() },
                ...(patient.departmentId === 'dept-pulm' ? [{ code: 'PULM' }] : []),
              ],
            }).lean()
          : Promise.resolve(null),
      ])

      const mergedCore = coreApts.map((a) => ({
        id: String(a._id),
        appointmentCode: a.appointmentCode,
        patientId: a.patientId,
        patientName: a.patientName,
        doctorId: a.doctorId,
        doctorName: a.doctorName,
        departmentId: a.departmentId,
        departmentName: a.departmentName,
        roomNumber: a.roomNumber,
        scheduledAt: a.scheduledAt,
        timeSlot: a.timeSlot,
        reason: a.reason,
        type: a.type,
        status: a.status,
        isDemo: Boolean(a.isDemo),
      }))
      const mergedHosp = hospApts.map((a) => ({
        id: a.appointmentId || String(a._id),
        appointmentCode: a.appointmentId,
        patientId: a.patientId,
        patientName: a.patientName,
        doctorId: a.doctorId,
        doctorName: a.doctorName,
        departmentId: a.departmentId,
        departmentName: a.departmentName,
        roomNumber: a.roomNumber,
        scheduledAt: a.appointmentDate,
        timeSlot: a.startTime,
        reason: a.notes || 'Hospital Consultation',
        type: 'consultation',
        status: a.status,
        isDemo: false,
      }))
      appointments = [...mergedHosp, ...mergedCore]

      if (dbRoom || hospRoom) {
        room = {
          id: patient.roomId,
          roomNumber: dbRoom?.roomNumber || hospRoom?.roomNumber || patient.roomNumber,
          floor: dbRoom?.floor || (hospRoom ? `Floor ${hospRoom.floorNumber}` : patient.floor),
          wing: dbRoom?.wing || hospRoom?.departmentName || 'Assigned Wing',
          departmentId: patient.departmentId,
          roomType: dbRoom?.roomType || 'ward',
          capacity: dbRoom?.capacity || hospRoom?.capacity || 1,
          occupiedBeds: dbRoom?.occupiedBeds || 1,
          status: dbRoom?.status || 'occupied',
        }
      }

      if (dbStaff) {
        assignedDoctor = {
          id: patient.assignedDoctorId,
          staffCode: dbStaff.staffCode,
          fullName: dbStaff.fullName,
          email: dbStaff.email,
          roleTitle: dbStaff.roleTitle,
          specialization: dbStaff.specialization,
          departmentId: dbStaff.departmentId,
          shift: dbStaff.shift,
          availability: dbStaff.availability,
        }
      } else if (patient.assignedDoctorId) {
        assignedDoctor =
          DEMO_STAFF.find((s) => s.id === patient.assignedDoctorId) ||
          (patient.assignedDoctorName
            ? {
                id: patient.assignedDoctorId,
                staffCode: 'STAFF',
                fullName: patient.assignedDoctorName,
                email: '',
                roleTitle: 'Assigned Clinician',
                specialization: patient.departmentName || 'Hospital Care',
                departmentId: patient.departmentId || '',
                shift: 'Morning',
                availability: 'available',
              }
            : null)
      }

      if (dbDept) {
        department = {
          id: patient.departmentId,
          code: dbDept.code,
          name: dbDept.name,
          floor: dbDept.floor,
          headDoctorName: dbDept.headDoctorName,
          activeDoctors: dbDept.activeDoctors,
          totalBeds: dbDept.totalBeds,
          occupiedBeds: dbDept.occupiedBeds,
          avgWaitMinutes: dbDept.avgWaitMinutes,
          status: dbDept.status,
        }
      } else if (patient.departmentId) {
        department = DEMO_DEPARTMENTS.find((d) => d.id === patient.departmentId) || null
      }
    } else {
      appointments = DEMO_APPOINTMENTS.filter((a) => a.patientId === patient.id)
      room = patient.roomId ? DEMO_ROOMS.find((r) => r.id === patient.roomId) || null : null
      assignedDoctor = patient.assignedDoctorId
        ? DEMO_STAFF.find((s) => s.id === patient.assignedDoctorId) || null
        : null
      department = patient.departmentId
        ? DEMO_DEPARTMENTS.find((d) => d.id === patient.departmentId) || null
        : null
    }

    const [readings, respAlerts] = await Promise.all([
      getReadingsForPatient(patient.id, { limit: 10 }),
      getAlerts({ patientId: patient.id, limit: 10 }),
    ])

    res.json({
      isDemo: patient.isDemo,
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
        sensorState: readings.length ? 'simulated-active' : 'unassigned',
        note:
          patient.verificationStatus === 'pending_verification'
            ? 'Your patient account is pending hospital verification. Care team & room assignments are made upon check-in.'
            : readings.length
              ? 'Simulated respiratory monitoring is active. Values are marked SIMULATED for demonstration.'
              : 'No respiratory telemetry assigned yet.',
      },
      notifications: respAlerts.map(mapRespiratoryAlertToLegacy),
    })
  } catch (err) {
    next(err)
  }
})

router.get('/patient/preferences', requireRole('patient'), async (req, res, next) => {
  try {
    const patient = await loadPatientProfileForAuth(req.auth)
    const patientId = patient?.id || resolvePatientIdForAuth(req.auth) || req.auth.userId
    const preferences = await getPatientPreferences(patientId, {
      phone: patient?.phone,
    })
    res.json({ preferences })
  } catch (err) {
    next(err)
  }
})

router.patch('/patient/preferences', requireRole('patient'), async (req, res, next) => {
  try {
    const patient = await loadPatientProfileForAuth(req.auth)
    const patientId = patient?.id || resolvePatientIdForAuth(req.auth) || req.auth.userId
    const { phone, emergencyContact, preferredAlertLanguage } = req.body || {}
    if (
      preferredAlertLanguage !== undefined &&
      !['English', 'Hindi', 'Kannada'].includes(preferredAlertLanguage)
    ) {
      return res.status(400).json({ error: 'Preferred alert language must be English, Hindi, or Kannada.' })
    }
    const preferences = await updatePatientPreferences(patientId, {
      phone,
      emergencyContact,
      preferredAlertLanguage,
    })
    res.json({ ok: true, preferences })
  } catch (err) {
    next(err)
  }
})

router.post('/patient/sos', requireRole('patient'), async (req, res, next) => {
  try {
    const patientId = resolvePatientIdForAuth(req.auth)
    if (!patientId) return res.status(403).json({ error: 'Patient profile required.' })
    const {
      note = 'Patient requested immediate bedside assistance.',
      symptoms = ['Difficulty breathing'],
    } = req.body || {}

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

// Authorised Patient Verification & Assignment Directory (Staff & Admin ONLY)
router.get('/patients/directory', requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const filterStatus = req.query.verificationStatus ? String(req.query.verificationStatus) : null
    if (isDatabaseConnected()) {
      const query = filterStatus ? { verificationStatus: filterStatus } : {}
      const docs = await PatientModel.find(query).sort({ createdAt: -1 }).lean()
      return res.json({
        patients: docs.map((d) => ({
          id: d.patientId || String(d._id),
          patientCode: d.patientCode,
          fullName: d.fullName,
          email: d.email,
          phone: d.phone,
          gender: d.gender,
          dateOfBirth: d.dateOfBirth,
          age: d.age,
          admissionStatus: d.admissionStatus,
          verificationStatus: d.verificationStatus || 'verified',
          verifiedBy: d.verifiedBy || null,
          verifiedAt: d.verifiedAt || null,
          departmentId: d.departmentId || null,
          departmentName: d.departmentName || null,
          roomId: d.roomId || null,
          roomNumber: d.roomNumber || null,
          assignedDoctorId: d.assignedDoctorId || null,
          assignedDoctorName: d.assignedDoctorName || null,
          isDemo: Boolean(d.isDemo),
          createdAt: d.createdAt,
        })),
      })
    }
    return res.json({ patients: DEMO_PATIENTS.map((p) => ({ ...p, verificationStatus: 'verified' })) })
  } catch (err) {
    return next(err)
  }
})

router.patch('/patients/:patientId/verify', requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    if (!isDatabaseConnected()) {
      return res.status(503).json({ error: 'Database connection required to verify patients.' })
    }
    const {
      verificationStatus = 'verified',
      departmentId,
      departmentName,
      roomId,
      roomNumber,
      floor,
      assignedDoctorId,
      assignedDoctorName,
      admissionStatus,
    } = req.body || {}

    if (!['verified', 'rejected', 'pending_verification'].includes(verificationStatus)) {
      return res.status(400).json({ error: 'Invalid verification status.' })
    }

    const reviewer = await UserModel.findOne({ userId: req.auth.userId }).lean()
    const verifierLabel = reviewer ? `${reviewer.name} (${reviewer.userCode})` : req.auth.role.toUpperCase()

    const targetId = req.params.patientId
    const patch = {
      verificationStatus,
      verifiedAt: verificationStatus === 'verified' ? new Date() : null,
      verifiedBy: verificationStatus === 'verified' ? verifierLabel : null,
    }
    if (departmentId !== undefined) patch.departmentId = departmentId || null
    if (departmentName !== undefined) patch.departmentName = departmentName || null
    if (roomId !== undefined) patch.roomId = roomId || null
    if (roomNumber !== undefined) patch.roomNumber = roomNumber || null
    if (floor !== undefined) patch.floor = floor || null
    if (assignedDoctorId !== undefined) patch.assignedDoctorId = assignedDoctorId || null
    if (assignedDoctorName !== undefined) patch.assignedDoctorName = assignedDoctorName || null
    if (admissionStatus && ['outpatient', 'admitted', 'observation', 'discharged'].includes(admissionStatus)) {
      patch.admissionStatus = admissionStatus
    }

    const updated = await PatientModel.findOneAndUpdate(
      { $or: [{ patientId: targetId }, { patientCode: targetId.toUpperCase() }] },
      { $set: patch },
      { new: true },
    ).lean()

    if (!updated) {
      return res.status(404).json({ error: 'Patient record not found.' })
    }

    if (updated.userId && verificationStatus === 'verified') {
      await UserModel.updateOne(
        { userId: updated.userId },
        { $set: { title: 'Verified Patient · CarePulse Portal' } },
      ).catch(() => {})
    }

    return res.json({
      ok: true,
      patient: {
        id: updated.patientId || String(updated._id),
        patientCode: updated.patientCode,
        fullName: updated.fullName,
        email: updated.email,
        verificationStatus: updated.verificationStatus,
        verifiedBy: updated.verifiedBy,
        verifiedAt: updated.verifiedAt,
        roomNumber: updated.roomNumber,
        departmentName: updated.departmentName,
        assignedDoctorName: updated.assignedDoctorName,
      },
    })
  } catch (err) {
    return next(err)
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
    const [respAlerts, activeResp, zones, crowdAlerts, dbPatients] = await Promise.all([
      getAlerts({ limit: 30 }),
      getAlerts({ status: 'active', limit: 50 }),
      listZones(),
      listCrowdAlerts({ status: 'active' }),
      isDatabaseConnected() ? PatientModel.find({}).sort({ createdAt: -1 }).lean() : Promise.resolve([]),
    ])

    const patientsList = dbPatients.length
      ? dbPatients.map((d) => ({
          id: d.patientId || String(d._id),
          patientCode: d.patientCode,
          fullName: d.fullName,
          email: d.email,
          age: d.age ?? 0,
          gender: d.gender || 'Other',
          bloodGroup: d.bloodGroup || 'Unknown',
          phone: d.phone,
          admissionStatus: d.admissionStatus,
          verificationStatus: d.verificationStatus || 'verified',
          assignedDoctorId: d.assignedDoctorId || '',
          departmentId: d.departmentId || '',
          roomId: d.roomId || null,
          roomNumber: d.roomNumber || null,
          floor: d.floor || null,
          bedNumber: d.bedNumber || null,
          monitoringStatus: d.monitoringStatus === 'high_priority' ? 'critical' : d.monitoringStatus || 'normal',
          baselineNote: d.baselineNote || '',
          isDemo: Boolean(d.isDemo),
        }))
      : DEMO_PATIENTS

    res.json({
      isDemo: true,
      staffMember,
      appointmentsToday: DEMO_APPOINTMENTS.filter((a) => a.scheduledAt === 'Today'),
      patients: patientsList,
      alerts: respAlerts.map(mapRespiratoryAlertToLegacy),
      activeAlertCount: activeResp.length + crowdAlerts.length,
      respiratoryAlertCount: activeResp.length,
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
    const [zones, crowdAlerts, totalPatientsDb] = await Promise.all([
      listZones(),
      listCrowdAlerts({ status: 'active' }),
      isDatabaseConnected() ? PatientModel.countDocuments() : Promise.resolve(1248),
    ])

    const facilityAlerts = crowdAlerts.map((c) => ({
      id: c.id,
      title: `${c.priority === 'high' ? 'High Crowd Congestion' : 'Approaching Capacity'} — ${c.zoneName}`,
      description: c.triggeringReason,
      category: 'crowd',
      severity: c.priority === 'high' ? 'critical' : 'warning',
      status: c.status,
      location: `${c.floor} · ${c.department}`,
      patientId: null,
      targetRoles: ['staff', 'admin'],
      timestamp: c.createdAt
        ? new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : 'Recent',
      isDemo: true,
    }))

    res.json({
      isDemo: true,
      kpis: {
        totalPatients: totalPatientsDb || 1248,
        availableDoctors: DEMO_STAFF.filter((s) => s.availability !== 'off_duty').length + 26,
        appointmentsToday: 142,
        occupancyPercent: Math.round((occupiedBeds / totalBeds) * 100),
        occupiedBeds,
        totalBeds,
        activeAlertsCount: crowdAlerts.length,
      },
      departments: DEMO_DEPARTMENTS,
      crowdZones: mapZonesToLegacyCrowdCards(zones),
      alerts: facilityAlerts,
      recentActivity: DEMO_ACTIVITY,
      evacuationScenarios: [],
    })
  } catch (err) {
    next(err)
  }
})

router.patch('/alerts/:id/acknowledge', requireRole('staff', 'admin'), (_req, res) => {
  return res.status(410).json({ error: 'Use /api/respiratory/alerts/:alertId/acknowledge.' })
})

export default router
