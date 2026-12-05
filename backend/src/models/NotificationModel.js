import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema(
  {
    notificationId: { type: String, required: true, unique: true, index: true },
    eventId: { type: String, required: true, unique: true, index: true },
    eventType: {
      type: String,
      enum: [
        'respiratory_warning',
        'respiratory_critical',
        'respiratory_ack',
        'respiratory_acknowledged',
        'respiratory_resolved',
        'sos_request',
        'symptom_report',
        'crowd_alert',
        'crowd_warning',
        'crowd_high',
        'emergency_incident',
        'emergency_evacuation',
        'system',
      ],
      required: true,
    },
    title: { type: String, required: true },
    description: { type: String, required: true },
    priority: {
      type: String,
      enum: ['info', 'warning', 'critical'],
      default: 'info',
    },
    relatedPatientId: { type: String, default: null, index: true },
    relatedModule: { type: String, default: 'system' },
    relatedAlertId: { type: String, default: null },
    targetRoles: {
      type: [String],
      default: ['staff', 'admin'],
    },
    linkToByRole: {
      patient: { type: String, default: '/patient/respiratory-monitoring' },
      staff: { type: String, default: '/staff/respiratory-monitoring' },
      admin: { type: String, default: '/admin/dashboard' },
    },
    readByUserIds: { type: [String], default: [] },
    isSimulated: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'notifications' },
)

notificationSchema.index({ createdAt: -1 })

export const PersistentNotificationModel =
  mongoose.models.PersistentNotification ||
  mongoose.model('PersistentNotification', notificationSchema)

const patientPreferenceSchema = new mongoose.Schema(
  {
    patientId: { type: String, required: true, unique: true, index: true },
    phone: { type: String, default: '+91 98000 11204' },
    emergencyContact: { type: String, default: 'Kavya Sharma (+91 98000 11299)' },
    preferredAlertLanguage: {
      type: String,
      enum: ['English', 'Hindi', 'Kannada'],
      default: 'English',
    },
  },
  { timestamps: true },
)

export const PatientPreferenceModel =
  mongoose.models.PatientPreference ||
  mongoose.model('PatientPreference', patientPreferenceSchema)
