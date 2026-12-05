import mongoose from 'mongoose'

const assignedRoomSchema = new mongoose.Schema(
  {
    roomId: { type: String, default: null },
    roomNumber: { type: String, required: true },
    floor: { type: String, required: true },
    wing: { type: String, default: '' },
    bedNumber: { type: String, default: null },
  },
  { _id: false },
)

const monitoringRulesSchema = new mongoose.Schema(
  {
    profileName: { type: String, default: 'Demo Respiratory Profile (Non-Clinical)' },
    isDemoProfile: { type: Boolean, default: true },
    spo2AttentionBelow: { type: Number, default: 94 },
    spo2HighPriorityBelow: { type: Number, default: 90 },
    hrAttentionAbove: { type: Number, default: 105 },
    hrHighPriorityAbove: { type: Number, default: 125 },
    hrAttentionBelow: { type: Number, default: 50 },
    rrAttentionAbove: { type: Number, default: 22 },
    rrHighPriorityAbove: { type: Number, default: 28 },
    pefDropPercentAttention: { type: Number, default: 20 },
    staleReadingMinutes: { type: Number, default: 30 },
  },
  { _id: false },
)

const referenceValuesSchema = new mongoose.Schema(
  {
    pefBaselineLpm: { type: Number, default: null },
    notes: { type: String, default: '' },
    configuredBy: { type: String, default: 'Demo Monitoring Preset' },
  },
  { _id: false },
)

const patientMonitoringProfileSchema = new mongoose.Schema(
  {
    patientId: { type: String, required: true, unique: true, index: true },
    patientCode: { type: String, required: true },
    patientName: { type: String, required: true },
    departmentId: { type: String, required: true },
    departmentName: { type: String, required: true },
    assignedRoom: { type: assignedRoomSchema, required: true },
    monitoringStatus: {
      type: String,
      enum: ['normal', 'attention', 'high_priority'],
      default: 'normal',
      index: true,
    },
    configuredMonitoringRules: { type: monitoringRulesSchema, default: () => ({}) },
    referenceValues: { type: referenceValuesSchema, default: () => ({}) },
    simulationActive: { type: Boolean, default: false },
    activeScenario: {
      type: String,
      enum: ['normal', 'concerning_trend', 'patient_sos', 'auto_episode'],
      default: 'normal',
    },
  },
  { timestamps: true, collection: 'patientmonitoringprofiles' },
)

export const PatientMonitoringProfileModel =
  mongoose.models.PatientMonitoringProfile ||
  mongoose.model('PatientMonitoringProfile', patientMonitoringProfileSchema)

const sensorReadingSchema = new mongoose.Schema(
  {
    patientId: { type: String, required: true, index: true },
    parameterType: {
      type: String,
      enum: ['spo2', 'heart_rate', 'respiratory_rate', 'pef'],
      required: true,
    },
    value: { type: Number, required: true },
    unit: { type: String, required: true },
    source: { type: String, required: true },
    recordedAt: { type: Date, default: Date.now, index: true },
    simulated: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'sensorreadings' },
)

sensorReadingSchema.index({ patientId: 1, parameterType: 1, recordedAt: -1 })

export const SensorReadingModel =
  mongoose.models.SensorReading || mongoose.model('SensorReading', sensorReadingSchema)

const patientSymptomReportSchema = new mongoose.Schema(
  {
    patientId: { type: String, required: true, index: true },
    symptoms: [{ type: String, required: true }],
    reportedSeverity: {
      type: String,
      enum: ['mild', 'moderate', 'severe'],
      required: true,
    },
    notes: { type: String, default: '' },
    isSos: { type: Boolean, default: false },
    reportedAt: { type: Date, default: Date.now, index: true },
    status: {
      type: String,
      enum: ['submitted', 'reviewed', 'resolved'],
      default: 'submitted',
    },
  },
  { timestamps: true, collection: 'patientsymptomreports' },
)

export const PatientSymptomReportModel =
  mongoose.models.PatientSymptomReport ||
  mongoose.model('PatientSymptomReport', patientSymptomReportSchema)

const responseNoteSchema = new mongoose.Schema(
  {
    author: { type: String, required: true },
    role: { type: String, required: true },
    note: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

const respiratoryAlertSchema = new mongoose.Schema(
  {
    patientId: { type: String, required: true, index: true },
    patientCode: { type: String, required: true },
    patientName: { type: String, required: true },
    departmentName: { type: String, required: true },
    roomId: { type: String, default: null },
    roomNumber: { type: String, required: true },
    floor: { type: String, required: true },
    alertType: {
      type: String,
      enum: ['sensor_rule', 'symptom_report', 'sos_request', 'stale_reading'],
      required: true,
    },
    priority: {
      type: String,
      enum: ['normal', 'attention', 'high_priority'],
      required: true,
      index: true,
    },
    triggeringReason: { type: String, required: true },
    triggerParameter: { type: String, default: 'general' },
    recordedValue: { type: String, default: '' },
    configuredRule: { type: String, default: '' },
    relatedReadingIds: [{ type: String }],
    acknowledgedAt: { type: Date, default: null },
    acknowledgedBy: { type: String, default: null },
    status: {
      type: String,
      enum: ['active', 'acknowledged', 'reviewed'],
      default: 'active',
      index: true,
    },
    responseNotes: { type: [responseNoteSchema], default: [] },
  },
  { timestamps: true, collection: 'respiratoryalerts' },
)

respiratoryAlertSchema.index({ status: 1, priority: 1, createdAt: -1 })

export const RespiratoryAlertModel =
  mongoose.models.RespiratoryAlert || mongoose.model('RespiratoryAlert', respiratoryAlertSchema)
