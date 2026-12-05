import { Router } from 'express'
import { DEMO_USERS } from '../data/demoSeed.js'

const router = Router()

// Lightweight demo authentication endpoint.
// Never persists or returns plaintext passwords; replaces cleanly with hashed DB auth later.
router.post('/login', (req, res) => {
  const { role, identifier, password } = req.body || {}

  if (!role || !identifier || !password) {
    return res.status(400).json({ error: 'Role, Email/User ID, and password are required.' })
  }

  const normalizedId = String(identifier).trim().toLowerCase()
  const matchedUser = DEMO_USERS.find(
    (u) =>
      u.role === role &&
      (u.email.toLowerCase() === normalizedId || u.userCode.toLowerCase() === normalizedId),
  )

  if (!matchedUser) {
    return res.status(401).json({
      error: 'Invalid credentials for the selected role. Use the demo quick-access option to explore.',
    })
  }

  return res.json({
    user: matchedUser,
    token: `demo-token:${matchedUser.role}:${matchedUser.id}`,
    mode: 'demo',
  })
})

router.post('/forgot-password', (req, res) => {
  const { identifier } = req.body || {}
  if (!identifier) {
    return res.status(400).json({ error: 'Please provide your registered Email or User ID.' })
  }
  return res.json({
    ok: true,
    message: 'In production, a password reset link will be sent to your hospital-registered email.',
  })
})

export default router
