import mongoose from 'mongoose'

const regionPointSchema = new mongoose.Schema(
  {
    x: { type: Number, required: true, min: 0, max: 1 },
    y: { type: Number, required: true, min: 0, max: 1 },
  },
  { _id: false },
)

const cameraSourceSchema = new mongoose.Schema(
  {
    cameraId: { type: String, required: true, unique: true, index: true },
    cameraName: { type: String, required: true },
    departmentId: { type: String, required: true },
    departmentName: { type: String, required: true },
    floor: { type: String, required: true },
    sourceType: {
      type: String,
      enum: ['demo_video', 'webcam', 'simulated', 'rtsp_planned'],
      default: 'simulated',
    },
    connectionStatus: {
      type: String,
      enum: ['online', 'processing', 'offline', 'planned', 'error'],
      default: 'offline',
    },
    zoneIds: [{ type: String }],
    rtspUrlPlaceholder: { type: String, default: '' },
    lastUpdatedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
  },
  { timestamps: true, collection: 'camerasources' },
)

export const CameraSourceModel =
  mongoose.models.CameraSource || mongoose.model('CameraSource', cameraSourceSchema)

const crowdZoneSchema = new mongoose.Schema(
  {
    zoneId: { type: String, required: true, unique: true, index: true },
    zoneName: { type: String, required: true },
    department: { type: String, required: true },
    departmentId: { type: String, required: true },
    floor: { type: String, required: true },
    cameraId: { type: String, default: null },
    regionCoordinates: { type: [regionPointSchema], default: [] },
    capacity: { type: Number, required: true, min: 1 },
    warningThreshold: { type: Number, default: 0.6, min: 0.1, max: 1 },
    highThreshold: { type: Number, default: 0.85, min: 0.2, max: 1 },
    resolutionThreshold: { type: Number, default: 0.5, min: 0.05, max: 0.95 },
    currentOccupancy: { type: Number, default: 0, min: 0 },
    occupancyRatio: { type: Number, default: 0, min: 0 },
    crowdStatus: { type: String, enum: ['low', 'medium', 'high'], default: 'low' },
    isSimulated: { type: Boolean, default: true },
    lastUpdatedAt: { type: Date, default: Date.now },
    // 2D schematic placement + future Part 4 Three.js anchor
    schematicBox: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
      w: { type: Number, default: 1 },
      h: { type: Number, default: 1 },
    },
    threeDAnchor: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
      z: { type: Number, default: 0 },
    },
  },
  { timestamps: true, collection: 'crowdzones' },
)

export const CrowdZoneModel =
  mongoose.models.CrowdZone || mongoose.model('CrowdZone', crowdZoneSchema)

const crowdSnapshotSchema = new mongoose.Schema(
  {
    zoneId: { type: String, required: true, index: true },
    cameraId: { type: String, default: null },
    peopleCount: { type: Number, required: true, min: 0 },
    capacity: { type: Number, required: true, min: 1 },
    occupancyRatio: { type: Number, required: true, min: 0 },
    crowdStatus: { type: String, enum: ['low', 'medium', 'high'], required: true },
    recordedAt: { type: Date, default: Date.now, index: true },
    sourceType: { type: String, default: 'simulated' },
    simulated: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'crowdsnapshots' },
)

crowdSnapshotSchema.index({ zoneId: 1, recordedAt: -1 })

export const CrowdSnapshotModel =
  mongoose.models.CrowdSnapshot || mongoose.model('CrowdSnapshot', crowdSnapshotSchema)

const crowdResponseNoteSchema = new mongoose.Schema(
  {
    author: { type: String, required: true },
    role: { type: String, required: true },
    note: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

const crowdAlertSchema = new mongoose.Schema(
  {
    zoneId: { type: String, required: true, index: true },
    zoneName: { type: String, required: true },
    department: { type: String, required: true },
    floor: { type: String, required: true },
    cameraId: { type: String, default: null },
    alertType: {
      type: String,
      enum: ['approaching_capacity', 'congestion'],
      default: 'approaching_capacity',
    },
    priority: {
      type: String,
      enum: ['medium', 'high', 'resolved'],
      required: true,
      index: true,
    },
    peopleCount: { type: Number, required: true },
    capacity: { type: Number, required: true },
    occupancyRatio: { type: Number, required: true },
    crowdStatus: { type: String, enum: ['low', 'medium', 'high'], required: true },
    triggeringReason: { type: String, required: true },
    status: {
      type: String,
      enum: ['active', 'acknowledged', 'reviewed', 'resolved'],
      default: 'active',
      index: true,
    },
    acknowledgedAt: { type: Date, default: null },
    acknowledgedBy: { type: String, default: null },
    resolvedAt: { type: Date, default: null },
    responseNotes: { type: [crowdResponseNoteSchema], default: [] },
  },
  { timestamps: true, collection: 'crowdalerts' },
)

crowdAlertSchema.index({ status: 1, priority: 1, createdAt: -1 })

export const CrowdAlertModel =
  mongoose.models.CrowdAlert || mongoose.model('CrowdAlert', crowdAlertSchema)
