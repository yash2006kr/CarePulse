import { Router } from 'express'
import { requireRole } from '../middleware/authMiddleware.js'
import {
  listNotificationsForUser,
  markAllNotificationsReadForUser,
  markNotificationReadForUser,
} from '../services/notificationStore.js'
import { resolvePatientIdForAuth } from '../services/socketService.js'

const router = Router()

router.get('/notifications', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const patientId = req.auth.role === 'patient' ? resolvePatientIdForAuth(req.auth) : null
    const items = await listNotificationsForUser({
      role: req.auth.role,
      userId: req.auth.userId || `usr-${req.auth.role}`,
      patientId,
      limit: 40,
    })
    const unreadCount = items.filter((i) => !i.read).length
    res.json({ notifications: items, unreadCount })
  } catch (err) {
    next(err)
  }
})

router.patch('/notifications/:notificationId/read', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const updated = await markNotificationReadForUser({
      notificationId: req.params.notificationId,
      userId: req.auth.userId || `usr-${req.auth.role}`,
    })
    if (!updated) return res.status(404).json({ error: 'Notification not found.' })
    res.json({ ok: true, notificationId: req.params.notificationId })
  } catch (err) {
    next(err)
  }
})

router.post('/notifications/read-all', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const patientId = req.auth.role === 'patient' ? resolvePatientIdForAuth(req.auth) : null
    await markAllNotificationsReadForUser({
      role: req.auth.role,
      userId: req.auth.userId || `usr-${req.auth.role}`,
      patientId,
    })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

export default router
