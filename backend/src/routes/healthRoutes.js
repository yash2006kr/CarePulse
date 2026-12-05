import { Router } from 'express'
import { isDatabaseConnected } from '../config/db.js'

const router = Router()

router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'CarePulse API Foundation',
    phase: 'Part 1',
    database: isDatabaseConnected() ? 'mongodb-connected' : 'demo-fallback',
    timestamp: new Date().toISOString(),
  })
})

export default router
