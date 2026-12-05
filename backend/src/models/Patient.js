import mongoose from 'mongoose'

const patientSchema = new mongoose.Schema(
  {
    patientCode: { type: String, required: true, unique: true },
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    age: { type: Number, required: true },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true },
    bloodGroup: { type: String, default: 'O+' },
    phone: { type: String, required: true },
    admissionStatus: {
      type: String,
      enum: ['outpatient', 'admitted', 'observation', 'discharged'],
      default: 'outpatient',
    },
    assignedDoctorId: { type: String, required: true },
    departmentId: { type: String, required: true },
    roomId: { type: String, default: null },
    bedNumber: { type: String, default: null },
    monitoringStatus: {
      type: String,
      enum: ['normal', 'attention', 'critical'],
      default: 'normal',
    },
    baselineNote: { type: String, default: '' },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true },
)

export const PatientModel = mongoose.models.Patient || mongoose.model('Patient', patientSchema)
