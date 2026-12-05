import mongoose from 'mongoose'

const roomSchema = new mongoose.Schema(
  {
    roomNumber: { type: String, required: true, unique: true },
    floor: { type: String, required: true },
    wing: { type: String, required: true },
    departmentId: { type: String, required: true },
    roomType: {
      type: String,
      enum: ['ward', 'icu', 'consultation', 'emergency', 'diagnostics'],
      required: true,
    },
    capacity: { type: Number, default: 1 },
    occupiedBeds: { type: Number, default: 0 },
    status: { type: String, enum: ['available', 'occupied', 'maintenance', 'reserved'], default: 'available' },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'rooms' },
)

export const RoomModel = mongoose.models.Room || mongoose.model('Room', roomSchema)
