import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import express from 'express'
import cors from 'cors'
import { connectDatabase } from './config/db.js'
import { parseAuthHeader } from './middleware/authMiddleware.js'
import { seedRespiratoryData } from './services/respiratoryStore.js'
import { seedCrowdData } from './services/crowdStore.js'
import { seedHospitalData } from './services/hospitalStore.js'
import { seedEmergencyData } from './services/emergencyStore.js'
import { initSocketServer } from './services/socketService.js'
import healthRoutes from './routes/healthRoutes.js'
import authRoutes from './routes/authRoutes.js'
import dashboardRoutes from './routes/dashboardRoutes.js'
import respiratoryRoutes from './routes/respiratoryRoutes.js'
import crowdRoutes from './routes/crowdRoutes.js'
import hospitalRoutes from './routes/hospitalRoutes.js'
import emergencyRoutes from './routes/emergencyRoutes.js'
import notificationRoutes from './routes/notificationRoutes.js'
import aiRoutes from './routes/aiRoutes.js'
import { seedAndCleanNotifications } from './services/notificationStore.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../.env') })

const app = express()
const PORT = Number(process.env.PORT) || 5000
const rawOrigins = process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174'
const CORS_ORIGINS = [
  ...new Set([
    ...rawOrigins
      .split(',')
      .map((s) => s.trim().replace(/\/$/, ''))
      .filter(Boolean),
    'capacitor://localhost',
    'http://localhost',
    'https://localhost',
  ]),
]

const corsOriginValidator = (origin, callback) => {
  if (!origin) return callback(null, true)
  const normalized = origin.replace(/\/$/, '')
  if (CORS_ORIGINS.includes('*') || CORS_ORIGINS.includes(normalized)) {
    return callback(null, true)
  }
  return callback(new Error(`CORS origin not allowed: ${origin}`))
}

app.use(
  cors({
    origin: corsOriginValidator,
    credentials: true,
  }),
)
app.use(express.json())
app.use(parseAuthHeader)

app.use('/api', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/respiratory', respiratoryRoutes)
app.use('/api/crowd', crowdRoutes)
app.use('/api', hospitalRoutes)
app.use('/api', emergencyRoutes)
app.use('/api', notificationRoutes)
app.use('/api/ai', aiRoutes)

app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' })
})

app.use((err, _req, res, _next) => {
  console.error('[CarePulse API Error]', err)
  res.status(500).json({ error: 'Internal server error.' })
})

await connectDatabase()
await seedRespiratoryData()
await seedCrowdData()
await seedHospitalData()
await seedEmergencyData()
await seedAndCleanNotifications()

const httpServer = http.createServer(app)
initSocketServer(httpServer, corsOriginValidator)

httpServer.listen(PORT, () => {
  console.info(`[CarePulse API + Socket.IO] Listening on http://localhost:${PORT}`)
})
