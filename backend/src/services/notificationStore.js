import { isDatabaseConnected } from '../config/db.js'
import { PatientPreferenceModel, PersistentNotificationModel } from '../models/NotificationModel.js'
import { RespiratoryAlertModel } from '../models/RespiratoryModels.js'
import { emitPersistentNotificationNew } from './socketService.js'

const memNotifications = new Map() // eventId -> doc
const memPatientPrefs = new Map() // patientId -> prefs

function norm(doc) {
  if (!doc) return null
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc }
  if (obj._id && !obj.id) obj.id = String(obj._id)
  return obj
}

export async function createPersistentNotification(payload, { emitSocket = true } = {}) {
  const eventId = String(payload.eventId)
  if (!eventId) throw new Error('Notification eventId is required for deduplication.')

  if (isDatabaseConnected()) {
    const existing = await PersistentNotificationModel.findOne({ eventId }).lean()
    if (existing) {
      return { notification: norm(existing), created: false }
    }
    try {
      const created = await PersistentNotificationModel.create({
        notificationId: payload.notificationId || `notif-${eventId}`,
        eventId,
        eventType: payload.eventType || 'system',
        title: payload.title,
        description: payload.description,
        priority: payload.priority || 'info',
        relatedPatientId: payload.relatedPatientId || null,
        relatedModule: payload.relatedModule || 'system',
        relatedAlertId: payload.relatedAlertId || null,
        targetRoles: payload.targetRoles || ['staff', 'admin'],
        linkToByRole: payload.linkToByRole || {
          patient: '/patient/respiratory-monitoring',
          staff: '/staff/respiratory-monitoring',
          admin: '/admin/dashboard',
        },
        readByUserIds: [],
        isSimulated: payload.isSimulated !== false,
      })
      const obj = norm(created)
      if (emitSocket) {
        emitPersistentNotificationNew(obj)
      }
      return { notification: obj, created: true }
    } catch (err) {
      if (err?.code === 11000) {
        const dup = await PersistentNotificationModel.findOne({ eventId }).lean()
        return { notification: norm(dup), created: false }
      }
      throw err
    }
  }

  if (memNotifications.has(eventId)) {
    return { notification: memNotifications.get(eventId), created: false }
  }
  const obj = {
    notificationId: payload.notificationId || `notif-${eventId}`,
    eventId,
    eventType: payload.eventType || 'system',
    title: payload.title,
    description: payload.description,
    priority: payload.priority || 'info',
    relatedPatientId: payload.relatedPatientId || null,
    relatedModule: payload.relatedModule || 'system',
    relatedAlertId: payload.relatedAlertId || null,
    targetRoles: payload.targetRoles || ['staff', 'admin'],
    linkToByRole: payload.linkToByRole || {
      patient: '/patient/respiratory-monitoring',
      staff: '/staff/respiratory-monitoring',
      admin: '/admin/dashboard',
    },
    readByUserIds: [],
    isSimulated: payload.isSimulated !== false,
    createdAt: new Date().toISOString(),
  }
  memNotifications.set(eventId, obj)
  if (emitSocket) {
    emitPersistentNotificationNew(obj)
  }
  return { notification: obj, created: true }
}

export async function listNotificationsForUser({ role, userId, patientId = null, limit = 40 }) {
  let docs = []
  if (isDatabaseConnected()) {
    const filter = { targetRoles: role }
    if (role === 'patient') {
      filter.$or = [{ relatedPatientId: null }, { relatedPatientId: patientId || 'pat-1' }]
    }
    docs = (
      await PersistentNotificationModel.find(filter).sort({ createdAt: -1 }).limit(limit).lean()
    ).map(norm)
  } else {
    docs = Array.from(memNotifications.values())
      .filter((n) => {
        if (!n.targetRoles.includes(role)) return false
        if (role === 'patient' && n.relatedPatientId && n.relatedPatientId !== (patientId || 'pat-1')) {
          return false
        }
        return true
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit)
  }

  return docs.map((n) => ({
    id: n.notificationId,
    notificationId: n.notificationId,
    eventId: n.eventId,
    eventType: n.eventType,
    title: n.title,
    description: n.description,
    priority: n.priority,
    relatedPatientId: n.relatedPatientId,
    relatedModule: n.relatedModule,
    relatedAlertId: n.relatedAlertId,
    targetRoles: Array.isArray(n.targetRoles) ? n.targetRoles : ['staff', 'admin'],
    linkToByRole: n.linkToByRole || undefined,
    linkTo: n.linkToByRole?.[role] || undefined,
    createdAt: n.createdAt,
    isSimulated: n.isSimulated !== false,
    read: Array.isArray(n.readByUserIds) && n.readByUserIds.includes(userId),
  }))
}

export async function markNotificationReadForUser({ notificationId, userId }) {
  if (isDatabaseConnected()) {
    const updated = await PersistentNotificationModel.findOneAndUpdate(
      { notificationId },
      { $addToSet: { readByUserIds: userId } },
      { new: true },
    ).lean()
    return norm(updated)
  }
  for (const n of memNotifications.values()) {
    if (n.notificationId === notificationId) {
      if (!n.readByUserIds.includes(userId)) n.readByUserIds.push(userId)
      return n
    }
  }
  return null
}

export async function markAllNotificationsReadForUser({ role, userId, patientId = null }) {
  if (isDatabaseConnected()) {
    const filter = { targetRoles: role }
    if (role === 'patient') {
      filter.$or = [{ relatedPatientId: null }, { relatedPatientId: patientId || 'pat-1' }]
    }
    await PersistentNotificationModel.updateMany(filter, { $addToSet: { readByUserIds: userId } })
    return true
  }
  for (const n of memNotifications.values()) {
    if (!n.targetRoles.includes(role)) continue
    if (role === 'patient' && n.relatedPatientId && n.relatedPatientId !== (patientId || 'pat-1')) continue
    if (!n.readByUserIds.includes(userId)) n.readByUserIds.push(userId)
  }
  return true
}

/**
 * Safely deduplicates historical repeated active/simulated alerts per patient episode
 * and ensures an idempotent initial baseline notification record without generating repeats.
 */
export async function seedAndCleanNotifications() {
  if (isDatabaseConnected()) {
    // 1. Clean duplicate active sensor alerts per patientId (keep newest active episode per patient)
    const activeSensorAlerts = await RespiratoryAlertModel.find({
      alertType: 'sensor_rule',
      status: { $in: ['active', 'acknowledged'] },
    })
      .sort({ createdAt: -1 })
      .lean()

    const seenPatient = new Set()
    const duplicateIds = []
    for (const al of activeSensorAlerts) {
      if (seenPatient.has(al.patientId)) {
        duplicateIds.push(al._id)
      } else {
        seenPatient.add(al.patientId)
      }
    }
    if (duplicateIds.length > 0) {
      await RespiratoryAlertModel.updateMany(
        { _id: { $in: duplicateIds } },
        {
          $set: {
            status: 'reviewed',
          },
        },
      )
      console.log(`[CarePulse Notifications] Consolidated ${duplicateIds.length} duplicate sensor alert(s).`)
    }
  }

  // Idempotent single baseline notification (never adds duplicates on restart/login/drawer open)
  await createPersistentNotification(
    {
      eventId: 'system-carepulse-ready-v1',
      eventType: 'system',
      title: 'CarePulse Monitoring Ready',
      description: 'Event-driven notifications and simulated respiratory episode alerts are active.',
      priority: 'info',
      relatedPatientId: null,
      relatedModule: 'system',
      targetRoles: ['patient', 'staff', 'admin'],
      linkToByRole: {
        patient: '/patient/respiratory-monitoring',
        staff: '/staff/respiratory-monitoring',
        admin: '/admin/dashboard',
      },
    },
    { emitSocket: false },
  )
}

const VALID_LANGUAGES = new Set(['English', 'Hindi', 'Kannada'])

function defaultPrefs(patientId, overrides = {}) {
  return {
    patientId,
    phone: overrides.phone || '+91 98000 11204',
    emergencyContact: overrides.emergencyContact || 'Not yet added',
    preferredAlertLanguage: 'English',
  }
}

export async function getPatientPreferences(patientId = 'pat-1', overrides = {}) {
  if (isDatabaseConnected()) {
    const doc = await PatientPreferenceModel.findOne({ patientId }).lean()
    if (doc) {
      return {
        patientId: doc.patientId,
        phone: doc.phone,
        emergencyContact: doc.emergencyContact,
        preferredAlertLanguage: VALID_LANGUAGES.has(doc.preferredAlertLanguage)
          ? doc.preferredAlertLanguage
          : 'English',
      }
    }
    const created = await PatientPreferenceModel.create(defaultPrefs(patientId, overrides))
    return {
      patientId: created.patientId,
      phone: created.phone,
      emergencyContact: created.emergencyContact,
      preferredAlertLanguage: updatedLang(created.preferredAlertLanguage),
    }
  }

  if (!memPatientPrefs.has(patientId)) {
    memPatientPrefs.set(patientId, defaultPrefs(patientId, overrides))
  }
  return { ...memPatientPrefs.get(patientId) }
}

function updatedLang(lang) {
  return VALID_LANGUAGES.has(lang) ? lang : 'English'
}

export async function updatePatientPreferences(
  patientId = 'pat-1',
  { phone, emergencyContact, preferredAlertLanguage },
) {
  const current = await getPatientPreferences(patientId)
  const next = {
    patientId,
    phone: typeof phone === 'string' && phone.trim() ? phone.trim() : current.phone,
    emergencyContact:
      typeof emergencyContact === 'string' && emergencyContact.trim()
        ? emergencyContact.trim()
        : current.emergencyContact,
    preferredAlertLanguage: VALID_LANGUAGES.has(preferredAlertLanguage)
      ? preferredAlertLanguage
      : current.preferredAlertLanguage,
  }

  if (isDatabaseConnected()) {
    const updated = await PatientPreferenceModel.findOneAndUpdate(
      { patientId },
      { $set: next },
      { new: true, upsert: true },
    ).lean()
    return {
      patientId: updated.patientId,
      phone: updated.phone,
      emergencyContact: updated.emergencyContact,
      preferredAlertLanguage: updated.preferredAlertLanguage,
    }
  }

  memPatientPrefs.set(patientId, next)
  return { ...next }
}
