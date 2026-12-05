import crypto from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import { connectDatabase } from '../config/db.js'
import {
  DEMO_APPOINTMENTS,
  DEMO_DEPARTMENTS,
  DEMO_PATIENTS,
  DEMO_ROOMS,
  DEMO_STAFF,
  DEMO_USERS,
} from '../data/demoSeed.js'
import { UserModel } from '../models/User.js'
import { DepartmentModel } from '../models/Department.js'
import { RoomModel } from '../models/Room.js'
import { StaffModel } from '../models/Staff.js'
import { PatientModel } from '../models/Patient.js'
import { AppointmentModel } from '../models/Appointment.js'
import {
  PatientMonitoringProfileModel,
  SensorReadingModel,
} from '../models/RespiratoryModels.js'
import {
  CameraSourceModel,
  CrowdSnapshotModel,
  CrowdZoneModel,
} from '../models/CrowdModels.js'
import {
  VisitorCheckpointModel,
  VisitorShareModel,
} from '../models/HospitalModels.js'
import {
  EmergencyExitModel,
  EvacuationScenarioModel,
  SimulationOccupantModel,
} from '../models/EmergencyModels.js'
import {
  buildInitialProfiles,
  buildInitialReadings,
} from '../services/respiratoryStore.js'
import {
  buildInitialCameras,
  buildInitialSnapshots,
  buildInitialZones,
} from '../services/crowdStore.js'
import { seedHospitalData } from '../services/hospitalStore.js'
import { seedEmergencyData } from '../services/emergencyStore.js'
import { buildScenarioRoutesSummary } from '../services/evacuationEngine.js'
import {
  getPatientPreferences,
  seedAndCleanNotifications,
} from '../services/notificationStore.js'
import { hashPassword } from '../utils/passwordHash.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const REQUIRED_COLLECTION_NAMES = [
  'users',
  'patients',
  'staff',
  'departments',
  'rooms',
  'appointments',
  'patientmonitoringprofiles',
  'sensorreadings',
  'patientsymptomreports',
  'respiratoryalerts',
  'camerasources',
  'crowdzones',
  'crowdsnapshots',
  'crowdalerts',
  'visitorshares',
  'visitorcheckpoints',
  'notifications',
  'evacuationscenarios',
  'emergencyexits',
  'simulationoccupants',
  'evacuationprogress',
  'emergencyincidents',
  'emergencyacknowledgements',
]

async function upsertPrimaryUsers(seedPassword) {
  for (const u of DEMO_USERS) {
    const linkedPatientId = u.role === 'patient' ? 'pat-1' : null
    const linkedStaffId = u.role === 'staff' ? 'stf-1' : null
    const passwordHash = await hashPassword(seedPassword)
    await UserModel.updateOne(
      { userId: u.id },
      {
        $set: {
          userCode: u.userCode,
          role: u.role,
          name: u.name,
          email: u.email.toLowerCase(),
          passwordHash,
          title: u.title,
          departmentId: u.departmentId,
          avatarInitials: u.avatarInitials,
          linkedPatientId,
          linkedStaffId,
          isDemo: true,
        },
      },
      { upsert: true },
    )
  }
}

async function upsertCoreRecords() {
  for (const dept of DEMO_DEPARTMENTS) {
    await DepartmentModel.updateOne(
      { code: dept.code },
      {
        $setOnInsert: {
          code: dept.code,
          name: dept.name,
          floor: dept.floor,
          headDoctorName: dept.headDoctorName,
          activeDoctors: dept.activeDoctors,
          totalBeds: dept.totalBeds,
          occupiedBeds: dept.occupiedBeds,
          avgWaitMinutes: dept.avgWaitMinutes,
          status: dept.status,
          isDemo: true,
        },
      },
      { upsert: true },
    )
  }

  for (const room of DEMO_ROOMS) {
    await RoomModel.updateOne(
      { roomNumber: room.roomNumber },
      {
        $setOnInsert: {
          roomNumber: room.roomNumber,
          floor: room.floor,
          wing: room.wing,
          departmentId: room.departmentId,
          roomType: room.roomType,
          capacity: room.capacity,
          occupiedBeds: room.occupiedBeds,
          status: room.status,
          isDemo: true,
        },
      },
      { upsert: true },
    )
  }

  for (const member of DEMO_STAFF) {
    await StaffModel.updateOne(
      { staffCode: member.staffCode },
      {
        $set: {
          staffCode: member.staffCode,
          fullName: member.fullName,
          email: member.email,
          roleTitle: member.roleTitle,
          specialization: member.specialization,
          departmentId: member.departmentId,
          shift: member.shift,
          availability: member.availability,
          isDemo: true,
        },
      },
      { upsert: true },
    )
  }

  for (const pt of DEMO_PATIENTS) {
    await PatientModel.updateOne(
      { patientCode: pt.patientCode },
      {
        $set: {
          patientId: pt.id,
          userId: pt.id === 'pat-1' ? 'usr-patient-1' : null,
          patientCode: pt.patientCode,
          fullName: pt.fullName,
          email: pt.email,
          age: pt.age,
          gender: pt.gender,
          bloodGroup: pt.bloodGroup,
          phone: pt.phone,
          admissionStatus: pt.admissionStatus,
          verificationStatus: 'verified',
          verifiedAt: new Date(),
          verifiedBy: 'System Seed',
          assignedDoctorId: pt.assignedDoctorId,
          assignedDoctorName: pt.assignedDoctorName,
          departmentId: pt.departmentId,
          departmentName: pt.departmentName,
          roomId: pt.roomId,
          roomNumber: pt.roomNumber,
          floor: pt.floor,
          bedNumber: pt.bedNumber,
          baselineNote: pt.baselineNote,
          isDemo: true,
        },
        $setOnInsert: {
          monitoringStatus: 'normal',
        },
      },
      { upsert: true },
    )
  }

  // Exactly 4 sample core appointments with valid references
  for (const apt of DEMO_APPOINTMENTS.slice(0, 4)) {
    await AppointmentModel.updateOne(
      { appointmentCode: apt.appointmentCode },
      {
        $setOnInsert: {
          appointmentCode: apt.appointmentCode,
          patientId: apt.patientId,
          patientName: apt.patientName,
          doctorId: apt.doctorId,
          doctorName: apt.doctorName,
          departmentId: apt.departmentId,
          departmentName: apt.departmentName,
          roomNumber: apt.roomNumber,
          scheduledAt: apt.scheduledAt,
          timeSlot: apt.timeSlot,
          reason: apt.reason,
          type: apt.type,
          status: apt.status,
          isDemo: true,
        },
      },
      { upsert: true },
    )
  }
}

async function seedRespiratoryAndCrowd() {
  const profiles = buildInitialProfiles()
  for (const prof of profiles) {
    await PatientMonitoringProfileModel.updateOne(
      { patientId: prof.patientId },
      {
        $set: {
          patientCode: prof.patientCode,
          patientName: prof.patientName,
          departmentId: prof.departmentId,
          departmentName: prof.departmentName,
          assignedRoom: prof.assignedRoom,
          configuredMonitoringRules: prof.configuredMonitoringRules,
          referenceValues: prof.referenceValues,
        },
        $setOnInsert: {
          monitoringStatus: 'normal',
          simulationActive: false,
          activeScenario: 'normal',
        },
      },
      { upsert: true },
    )
  }

  const existingReadingsCount = await SensorReadingModel.countDocuments()
  if (existingReadingsCount === 0) {
    await SensorReadingModel.insertMany(buildInitialReadings())
  }

  const cameras = buildInitialCameras()
  for (const cam of cameras) {
    await CameraSourceModel.updateOne(
      { cameraId: cam.cameraId },
      { $setOnInsert: cam },
      { upsert: true },
    )
  }

  const zones = buildInitialZones()
  for (const z of zones) {
    await CrowdZoneModel.updateOne(
      { zoneId: z.zoneId },
      { $setOnInsert: z },
      { upsert: true },
    )
  }

  const existingSnaps = await CrowdSnapshotModel.countDocuments()
  if (existingSnaps === 0) {
    await CrowdSnapshotModel.insertMany(buildInitialSnapshots(zones))
  }
}

async function seedVisitorPassSample() {
  const tokenHash = crypto
    .createHash('sha256')
    .update('CP-VISITOR-DEMO-PT2048-RM204')
    .digest('hex')

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  const shareDoc = await VisitorShareModel.findOneAndUpdate(
    { tokenHash },
    {
      $set: {
        tokenHash,
        patientId: 'pat-1',
        patientDisplayLabel: 'Aarav Sharma (PT-2048)',
        roomId: 'rm-204',
        roomNumber: '204',
        roomName: 'Pulmonary Care Room 204',
        departmentName: 'Pulmonology & Respiratory Care',
        floorId: 'floor-2',
        floorName: 'Second Floor',
        expiresAt,
        revokedAt: null,
        permissions: { allowCheckpoints: true },
      },
    },
    { upsert: true, new: true },
  )

  const shareIdStr = String(shareDoc._id)
  const cpCount = await VisitorCheckpointModel.countDocuments({ visitorShareId: shareIdStr })
  if (cpCount === 0) {
    await VisitorCheckpointModel.create({
      visitorShareId: shareIdStr,
      checkpointId: 'node-entrance',
      checkpointLabel: 'Main Entrance (Ground Floor)',
      floorId: 'floor-0',
      lastKnownLocation: 'Main Entrance Atrium · Navigating to Room 204 (Second Floor)',
      recordedAt: new Date(),
      sharingStatus: 'active',
    })
  }
}

async function seedEmergencyConfigAndBaseline() {
  await seedEmergencyData()
  const scenarios = await EvacuationScenarioModel.find({}).lean()
  for (const sc of scenarios) {
    const existingOccs = await SimulationOccupantModel.countDocuments({ scenarioId: sc.scenarioId })
    if (existingOccs === 0) {
      await buildScenarioRoutesSummary(sc.scenarioId)
    }
  }
  await EmergencyExitModel.countDocuments()
}

async function main() {
  const seedPassword = process.env.DEMO_SEED_PASSWORD?.trim() || 'yash2006kr'
  console.log('[CarePulse Seed] Connecting to MongoDB Atlas (database: carepulse)...')
  await connectDatabase({ strict: true })

  await upsertPrimaryUsers(seedPassword)
  await upsertCoreRecords()
  await seedRespiratoryAndCrowd()
  await seedHospitalData()
  await seedVisitorPassSample()
  await seedEmergencyConfigAndBaseline()
  await getPatientPreferences('pat-1')
  await seedAndCleanNotifications()

  console.log('\n[CarePulse Seed] Collection verification report (db="carepulse"):')
  const db = mongoose.connection.db
  const allCols = new Set((await db.listCollections().toArray()).map((c) => c.name))
  for (const name of REQUIRED_COLLECTION_NAMES) {
    const exists = allCols.has(name)
    const count = exists ? await db.collection(name).countDocuments() : -1
    console.log(`  - ${name.padEnd(28)} exists=${String(exists).padEnd(5)} count=${count}`)
  }

  await mongoose.disconnect()
  console.log('\n[CarePulse Seed] Idempotent demo seeding completed successfully.')
}

main().catch((err) => {
  console.error('[CarePulse Seed] ERROR:', err)
  process.exit(1)
})
