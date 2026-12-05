import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    userCode: { type: String, required: true, unique: true, index: true },
    role: {
      type: String,
      enum: ['patient', 'staff', 'admin'],
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    title: { type: String, default: '' },
    departmentId: { type: String, default: '' },
    avatarInitials: { type: String, default: 'CP' },
    linkedPatientId: { type: String, default: null },
    linkedStaffId: { type: String, default: null },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'users' },
)

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema)
