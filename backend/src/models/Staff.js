import mongoose from 'mongoose'

const staffSchema = new mongoose.Schema(
  {
    staffCode: { type: String, required: true, unique: true },
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    roleTitle: { type: String, required: true },
    specialization: { type: String, required: true },
    departmentId: { type: String, required: true },
    shift: { type: String, enum: ['Morning', 'Evening', 'Night'], default: 'Morning' },
    availability: {
      type: String,
      enum: ['available', 'in_consultation', 'on_rounds', 'off_duty'],
      default: 'available',
    },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'staff' },
)

export const StaffModel = mongoose.models.Staff || mongoose.model('Staff', staffSchema)
