import mongoose from 'mongoose'

const departmentSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    floor: { type: String, required: true },
    headDoctorName: { type: String, required: true },
    activeDoctors: { type: Number, default: 0 },
    totalBeds: { type: Number, default: 0 },
    occupiedBeds: { type: Number, default: 0 },
    avgWaitMinutes: { type: Number, default: 12 },
    status: { type: String, enum: ['normal', 'busy', 'critical'], default: 'normal' },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'departments' },
)

export const DepartmentModel = mongoose.models.Department || mongoose.model('Department', departmentSchema)
