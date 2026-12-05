import mongoose from 'mongoose'

const hospitalFloorSchema = new mongoose.Schema(
  {
    floorId: { type: String, required: true, unique: true, index: true },
    floorName: { type: String, required: true },
    floorNumber: { type: Number, required: true },
    elevationY: { type: Number, required: true },
    footprint: {
      width: { type: Number, default: 56 },
      depth: { type: Number, default: 32 },
    },
    layoutConfiguration: {
      mainCorridorZ: { type: Number, default: 0 },
      crossCorridorXs: { type: [Number], default: [-16, 0, 16] },
      landmarks: { type: [String], default: [] },
    },
  },
  { timestamps: true },
)

export const HospitalFloorModel =
  mongoose.models.HospitalFloor || mongoose.model('HospitalFloor', hospitalFloorSchema)

const hospitalDepartmentSchema = new mongoose.Schema(
  {
    departmentId: { type: String, required: true, unique: true, index: true },
    departmentName: { type: String, required: true },
    floorId: { type: String, required: true },
    floorNumber: { type: Number, required: true },
    colorHex: { type: String, default: '#0d9488' },
    description: { type: String, default: '' },
  },
  { timestamps: true },
)

export const HospitalDepartmentModel =
  mongoose.models.HospitalDepartment ||
  mongoose.model('HospitalDepartment', hospitalDepartmentSchema)

const hospitalRoomSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true, unique: true, index: true },
    roomNumber: { type: String, required: true },
    roomName: { type: String, required: true },
    floorId: { type: String, required: true, index: true },
    floorNumber: { type: Number, required: true },
    departmentId: { type: String, required: true },
    departmentName: { type: String, required: true },
    roomType: {
      type: String,
      enum: [
        'entrance',
        'reception',
        'emergency',
        'opd',
        'consultation',
        'ward',
        'icu',
        'operation_theatre',
        'pharmacy',
        'laboratory',
        'radiology',
        'waiting',
        'restroom',
        'staircase',
        'elevator',
        'exit',
      ],
      required: true,
    },
    availabilityStatus: {
      type: String,
      enum: ['available', 'occupied', 'reserved', 'maintenance'],
      default: 'available',
    },
    coordinates3D: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
      z: { type: Number, required: true },
      w: { type: Number, default: 7 },
      d: { type: Number, default: 6 },
      h: { type: Number, default: 3.4 },
    },
    navNodeId: { type: String, required: true },
    crowdZoneId: { type: String, default: null },
  },
  { timestamps: true },
)

export const HospitalRoomModel =
  mongoose.models.HospitalRoom || mongoose.model('HospitalRoom', hospitalRoomSchema)

const doctorProfileSchema = new mongoose.Schema(
  {
    doctorId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    specialisation: { type: String, required: true },
    departmentId: { type: String, required: true, index: true },
    departmentName: { type: String, required: true },
    assignedRoomId: { type: String, required: true },
    assignedRoomNumber: { type: String, required: true },
    floorId: { type: String, required: true },
    avatarInitials: { type: String, required: true },
    experienceYears: { type: Number, default: 8 },
    bio: { type: String, default: '' },
    availabilitySchedule: {
      days: { type: [String], default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] },
      slots: {
        type: [String],
        default: ['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:30 AM', '02:00 PM', '03:00 PM', '04:00 PM'],
      },
    },
    isAvailable: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true },
)

export const DoctorProfileModel =
  mongoose.models.DoctorProfile || mongoose.model('DoctorProfile', doctorProfileSchema)

const hospitalAppointmentSchema = new mongoose.Schema(
  {
    appointmentId: { type: String, required: true, unique: true, index: true },
    patientId: { type: String, required: true, index: true },
    patientName: { type: String, required: true },
    doctorId: { type: String, required: true, index: true },
    doctorName: { type: String, required: true },
    departmentId: { type: String, required: true },
    departmentName: { type: String, required: true },
    roomId: { type: String, required: true },
    roomNumber: { type: String, required: true },
    floorId: { type: String, required: true },
    floorName: { type: String, required: true },
    appointmentDate: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    reason: { type: String, default: 'General Consultation' },
    status: {
      type: String,
      enum: ['scheduled', 'checked_in', 'in_progress', 'completed', 'cancelled'],
      default: 'scheduled',
      index: true,
    },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true },
)

hospitalAppointmentSchema.index({ doctorId: 1, appointmentDate: 1, startTime: 1 })

export const HospitalAppointmentModel =
  mongoose.models.HospitalAppointment ||
  mongoose.model('HospitalAppointment', hospitalAppointmentSchema)

const navConnectionSchema = new mongoose.Schema(
  {
    targetNodeId: { type: String, required: true },
    distance: { type: Number, required: true },
    edgeKind: {
      type: String,
      enum: ['corridor', 'door', 'stair', 'elevator'],
      default: 'corridor',
    },
    accessible: { type: Boolean, default: true },
  },
  { _id: false },
)

const navigationNodeSchema = new mongoose.Schema(
  {
    nodeId: { type: String, required: true, unique: true, index: true },
    floorId: { type: String, required: true, index: true },
    floorNumber: { type: Number, required: true },
    label: { type: String, required: true },
    nodeType: {
      type: String,
      enum: ['entrance', 'corridor', 'department_entry', 'room', 'elevator', 'staircase', 'checkpoint', 'exit'],
      required: true,
    },
    coordinates: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
      z: { type: Number, required: true },
    },
    crowdZoneId: { type: String, default: null },
    connections: { type: [navConnectionSchema], default: [] },
  },
  { timestamps: true },
)

export const NavigationNodeModel =
  mongoose.models.NavigationNode || mongoose.model('NavigationNode', navigationNodeSchema)

const visitorShareSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true, unique: true, index: true },
    patientId: { type: String, required: true, index: true },
    patientDisplayLabel: { type: String, required: true },
    roomId: { type: String, required: true },
    roomNumber: { type: String, required: true },
    roomName: { type: String, required: true },
    departmentName: { type: String, required: true },
    floorId: { type: String, required: true },
    floorName: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: { type: Date, default: null },
    permissions: {
      allowCheckpoints: { type: Boolean, default: true },
    },
  },
  { timestamps: true, collection: 'visitorshares' },
)

export const VisitorShareModel =
  mongoose.models.VisitorShare || mongoose.model('VisitorShare', visitorShareSchema)

const visitorCheckpointSchema = new mongoose.Schema(
  {
    visitorShareId: { type: String, required: true, index: true },
    checkpointId: { type: String, required: true },
    checkpointLabel: { type: String, required: true },
    floorId: { type: String, required: true },
    lastKnownLocation: { type: String, required: true },
    recordedAt: { type: Date, default: Date.now },
    sharingStatus: { type: String, enum: ['active', 'paused'], default: 'active' },
  },
  { timestamps: true, collection: 'visitorcheckpoints' },
)

export const VisitorCheckpointModel =
  mongoose.models.VisitorCheckpoint ||
  mongoose.model('VisitorCheckpoint', visitorCheckpointSchema)
