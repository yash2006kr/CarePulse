import { Router } from 'express'
import { requireRole } from '../middleware/authMiddleware.js'
import {
  generateAssistantReply,
  getGeminiModelName,
  isGeminiConfigured,
} from '../services/aiAssistantService.js'

const router = Router()

router.get('/status', requireRole('patient', 'staff', 'admin'), (_req, res) => {
  res.json({
    configured: isGeminiConfigured(),
    model: getGeminiModelName(),
  })
})

router.post('/chat', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    const rawMessage = req.body?.message
    const previousInteractionId =
      typeof req.body?.previousInteractionId === 'string' && req.body.previousInteractionId.trim()
        ? req.body.previousInteractionId.trim()
        : null

    if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
      return res.status(400).json({ error: 'Message cannot be empty.' })
    }
    if (rawMessage.length > 2000) {
      return res.status(400).json({ error: 'Message must be 2000 characters or fewer.' })
    }

    const result = await generateAssistantReply({
      auth: req.auth,
      message: rawMessage.trim(),
      previousInteractionId,
    })

    return res.json({ ok: true, ...result })
  } catch (err) {
    if (String(err?.message || '').includes('GEMINI_API_KEY')) {
      return res.status(503).json({ error: 'Gemini AI Assistant is not configured.' })
    }
    return next(err)
  }
})

export default router
