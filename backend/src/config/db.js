import mongoose from 'mongoose'
import { UserModel } from '../models/User.js'
import { PatientModel } from '../models/Patient.js'
import { StaffModel } from '../models/Staff.js'
import { DepartmentModel } from '../models/Department.js'
import { RoomModel } from '../models/Room.js'
import { AppointmentModel } from '../models/Appointment.js'
import {
  PatientMonitoringProfileModel,
  PatientSymptomReportModel,
  RespiratoryAlertModel,
  SensorReadingModel,
} from '../models/RespiratoryModels.js'
import {
  CameraSourceModel,
  CrowdAlertModel,
  CrowdSnapshotModel,
  CrowdZoneModel,
} from '../models/CrowdModels.js'
import {
  DoctorProfileModel,
  HospitalAppointmentModel,
  HospitalDepartmentModel,
  HospitalFloorModel,
  HospitalRoomModel,
  NavigationNodeModel,
  VisitorCheckpointModel,
  VisitorShareModel,
} from '../models/HospitalModels.js'
import {
  PatientPreferenceModel,
  PersistentNotificationModel,
} from '../models/NotificationModel.js'
import {
  EmergencyAcknowledgementModel,
  EmergencyExitModel,
  EmergencyIncidentModel,
  EvacuationProgressModel,
  EvacuationScenarioModel,
  SimulationOccupantModel,
} from '../models/EmergencyModels.js'

let dbConnected = false

export const REQUIRED_MODELS = [
  UserModel,
  PatientModel,
  StaffModel,
  DepartmentModel,
  RoomModel,
  AppointmentModel,
  PatientMonitoringProfileModel,
  SensorReadingModel,
  PatientSymptomReportModel,
  RespiratoryAlertModel,
  CameraSourceModel,
  CrowdZoneModel,
  CrowdSnapshotModel,
  CrowdAlertModel,
  VisitorShareModel,
  VisitorCheckpointModel,
  PersistentNotificationModel,
  PatientPreferenceModel,
  HospitalFloorModel,
  HospitalDepartmentModel,
  HospitalRoomModel,
  DoctorProfileModel,
  HospitalAppointmentModel,
  NavigationNodeModel,
  EvacuationScenarioModel,
  EmergencyExitModel,
  SimulationOccupantModel,
  EvacuationProgressModel,
  EmergencyIncidentModel,
  EmergencyAcknowledgementModel,
]

export async function ensureCollectionsAndIndexes() {
  if (!isDatabaseConnected()) return []

  const existingCols = new Set(
    (await mongoose.connection.db.listCollections().toArray()).map((c) => c.name),
  )

  for (const model of REQUIRED_MODELS) {
    const colName = model.collection.collectionName
    if (!existingCols.has(colName)) {
      try {
        await model.createCollection()
        existingCols.add(colName)
      } catch (err) {
        if (err?.code !== 48 && err?.codeName !== 'NamespaceExists') {
          console.warn(`[CarePulse DB] Could not create collection "${colName}":`, err.message)
        }
      }
    }
    try {
      await model.createIndexes()
    } catch (err) {
      console.warn(`[CarePulse DB] Index init warning on "${colName}":`, err.message)
    }
  }

  return Array.from(existingCols).sort()
}

export async function connectDatabase({ strict = false } = {}) {
  const uri = process.env.MONGODB_URI?.trim()
  if (!uri) {
    dbConnected = false
    const msg = '[CarePulse DB] MONGODB_URI not set — running with structured demo dataset fallback.'
    if (strict) throw new Error(msg)
    console.info(msg)
    return false
  }

  try {
    await mongoose.connect(uri, {
      dbName: process.env.MONGODB_DB?.trim() || 'carepulse',
      serverSelectionTimeoutMS: 8000,
    })
    dbConnected = true
    const cols = await ensureCollectionsAndIndexes()
    console.info(
      `[CarePulse DB] Connected to MongoDB Atlas (db="${mongoose.connection.name}", collections=${cols.length}).`,
    )
    return true
  } catch (error) {
    dbConnected = false
    if (strict) throw error
    console.warn('[CarePulse DB] MongoDB connection failed; falling back to demo dataset:', error.message)
    return false
  }
}

export function isDatabaseConnected() {
  return dbConnected && mongoose.connection.readyState === 1
}
