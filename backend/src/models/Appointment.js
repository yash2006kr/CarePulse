import mongoose from 'mongoose'

const appointmentSchema = new mongoose.Schema(
  {
    appointmentCode: { type: String, required: true, unique: true },
    patientId: { type: String, required: true },
    patientName: { type: String, required: true },
    doctorId: { type: String, required: true },
    doctorName: { type: String, required: true },
    departmentId: { type: String, required: true },
    departmentName: { type: String, required: true },
    roomNumber: { type: String, required: true },
    scheduledAt: { type: String, required: true },
    timeSlot: { type: String, required: true },
    reason: { type: String, required: true },
    type: { type: String, enum: ['in_person', 'follow_up', 'consultation'], default: 'consultation' },
    status: {
      type: String,
      enum: ['scheduled', 'checked_in', 'in_progress', 'completed', 'cancelled'],
      default: 'scheduled',
    },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'appointments' },
)

export const AppointmentModel = mongoose.models.Appointment || mongoose.model('Appointment', appointmentSchema)
