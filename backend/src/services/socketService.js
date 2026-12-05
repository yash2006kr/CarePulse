import { Server } from 'socket.io'
import { DEMO_USERS } from '../data/demoSeed.js'

let ioInstance = null

// Maps demo user IDs to their patient profile ID when role === 'patient'
export function resolvePatientIdForAuth(auth) {
  if (!auth) return null
  if (auth.role === 'patient') {
    const user = DEMO_USERS.find((u) => u.id === auth.userId)
    if (user?.userCode === 'PT-2048') return 'pat-1'
    return 'pat-1'
  }
  return null
}

export function initSocketServer(httpServer, corsOrigin) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: corsOrigin || 'http://localhost:5173',
      credentials: true,
    },
  })

  ioInstance.use((socket, next) => {
    const token = socket.handshake.auth?.token || ''
    if (!String(token).startsWith('demo-token:')) {
      return next(new Error('Unauthorized socket connection'))
    }
    const [, role, userId] = String(token).split(':')
    if (!['patient', 'staff', 'admin'].includes(role)) {
      return next(new Error('Invalid role'))
    }
    socket.data.auth = { role, userId }
    return next()
  })

  ioInstance.on('connection', (socket) => {
    const { role } = socket.data.auth
    socket.join(`role:${role}`)

    if (role === 'patient') {
      const patientId = resolvePatientIdForAuth(socket.data.auth)
      if (patientId) {
        socket.join(`patient:${patientId}`)
      }
    }

    socket.emit('respiratory:connected', {
      ok: true,
      role,
      connectedAt: new Date().toISOString(),
    })
  })

  return ioInstance
}

export function emitReadingUpdate({ patientId, reading, monitoringStatus }) {
  if (!ioInstance) return
  const payload = { patientId, reading, monitoringStatus }
  ioInstance.to('role:staff').to(`patient:${patientId}`).emit('respiratory:reading:new', payload)
}

export function emitNewAlert({ alert, monitoringStatus }) {
  if (!ioInstance) return
  const eventName = alert.alertType === 'sos_request' ? 'respiratory:sos:new' : 'respiratory:alert:new'
  const payload = { alert, monitoringStatus }
  ioInstance.to('role:staff').to('role:admin').to(`patient:${alert.patientId}`).emit(eventName, payload)
}

export function emitAlertUpdated({ alert, monitoringStatus }) {
  if (!ioInstance) return
  const payload = { alert, monitoringStatus }
  ioInstance
    .to('role:staff')
    .to('role:admin')
    .to(`patient:${alert.patientId}`)
    .emit('respiratory:alert:updated', payload)
}

export function emitSimulationStatus(statusPayload) {
  if (!ioInstance) return
  ioInstance
    .to('role:staff')
    .to('role:admin')
    .to(`patient:${statusPayload.patientId}`)
    .emit('respiratory:simulation:status', statusPayload)
}

// ---------- Part 3: Crowd Management Events (Admin & Staff only) ----------

export function emitCrowdOccupancyUpdate({ zone }) {
  if (!ioInstance) return
  ioInstance.to('role:admin').to('role:staff').emit('crowd:occupancy:update', { zone })
}

export function emitCrowdAlertNew({ alert }) {
  if (!ioInstance) return
  ioInstance.to('role:admin').to('role:staff').emit('crowd:alert:new', { alert })
}

export function emitCrowdAlertUpdated({ alert }) {
  if (!ioInstance) return
  ioInstance.to('role:admin').to('role:staff').emit('crowd:alert:updated', { alert })
}

export function emitCrowdCameraStatus({ camera }) {
  if (!ioInstance) return
  ioInstance.to('role:admin').to('role:staff').emit('crowd:camera:status', { camera })
}
