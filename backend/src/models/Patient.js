import mongoose from 'mongoose'

const patientSchema = new mongoose.Schema(
  {
    patientId: { type: String, unique: true, sparse: true, index: true },
    userId: { type: String, default: null, index: true },
    patientCode: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    dateOfBirth: { type: Date, default: null },
    age: { type: Number, default: null },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other', 'Prefer not to say'],
      default: 'Prefer not to say',
    },
    bloodGroup: { type: String, default: 'Unknown' },
    phone: { type: String, required: true, trim: true },
    admissionStatus: {
      type: String,
      enum: ['outpatient', 'admitted', 'observation', 'discharged'],
      default: 'outpatient',
    },
    verificationStatus: {
      type: String,
      enum: ['pending_verification', 'verified', 'rejected'],
      default: 'pending_verification',
      index: true,
    },
    verifiedAt: { type: Date, default: null },
    verifiedBy: { type: String, default: null },
    assignedDoctorId: { type: String, default: null },
    assignedDoctorName: { type: String, default: null },
    departmentId: { type: String, default: null },
    departmentName: { type: String, default: null },
    roomId: { type: String, default: null },
    roomNumber: { type: String, default: null },
    floor: { type: String, default: null },
    bedNumber: { type: String, default: null },
    monitoringStatus: {
      type: String,
      enum: ['normal', 'attention', 'critical'],
      default: 'normal',
    },
    baselineNote: { type: String, default: '' },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'patients' },
)

export const PatientModel = mongoose.models.Patient || mongoose.model('Patient', patientSchema)
