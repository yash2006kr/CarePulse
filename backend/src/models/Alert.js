import mongoose from 'mongoose'

const alertSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    category: {
      type: String,
      enum: ['respiratory', 'crowd', 'sos', 'evacuation', 'system'],
      required: true,
    },
    severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'info' },
    status: { type: String, enum: ['active', 'acknowledged', 'resolved'], default: 'active' },
    location: { type: String, required: true },
    patientId: { type: String, default: null },
    targetRoles: [{ type: String, enum: ['patient', 'staff', 'admin'] }],
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true },
)

export const AlertModel = mongoose.models.Alert || mongoose.model('Alert', alertSchema)
