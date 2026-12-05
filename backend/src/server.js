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
import { initSocketServer } from './services/socketService.js'
import healthRoutes from './routes/healthRoutes.js'
import authRoutes from './routes/authRoutes.js'
import dashboardRoutes from './routes/dashboardRoutes.js'
import respiratoryRoutes from './routes/respiratoryRoutes.js'
import crowdRoutes from './routes/crowdRoutes.js'
import hospitalRoutes from './routes/hospitalRoutes.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../.env') })

const app = express()
const PORT = Number(process.env.PORT) || 5000
const rawOrigins = process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174'
const CORS_ORIGINS = rawOrigins.split(',').map((s) => s.trim())

app.use(
  cors({
    origin: CORS_ORIGINS,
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

const httpServer = http.createServer(app)
initSocketServer(httpServer, CORS_ORIGINS)

httpServer.listen(PORT, () => {
  console.info(`[CarePulse API + Socket.IO] Listening on http://localhost:${PORT}`)
})
