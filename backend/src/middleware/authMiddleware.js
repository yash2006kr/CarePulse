import crypto from 'node:crypto'

function getJwtSecret() {
  return process.env.JWT_SECRET?.trim() || 'carepulse-dev-signing-secret'
}

export function signAuthToken(payload) {
  const body = {
    ...payload,
    iat: Date.now(),
  }
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url')
  const sig = crypto.createHmac('sha256', getJwtSecret()).update(encoded).digest('base64url')
  return `cp1.${encoded}.${sig}`
}

export function verifyAuthToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null

  if (rawToken.startsWith('cp1.')) {
    const parts = rawToken.split('.')
    if (parts.length !== 3) return null
    const [, encoded, sig] = parts
    const expectedSig = crypto
      .createHmac('sha256', getJwtSecret())
      .update(encoded)
      .digest('base64url')
    const sigBuf = Buffer.from(sig, 'utf8')
    const expBuf = Buffer.from(expectedSig, 'utf8')
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null
    }
    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
      if (!['patient', 'staff', 'admin'].includes(parsed?.role) || !parsed?.userId) {
        return null
      }
      return {
        role: parsed.role,
        userId: parsed.userId,
        userCode: parsed.userCode || null,
        patientId: parsed.patientId || null,
      }
    } catch {
      return null
    }
  }

  // Backward compatibility for demo fallback tokens
  if (rawToken.startsWith('demo-token:')) {
    const [, role, userId] = rawToken.split(':')
    if (!['patient', 'staff', 'admin'].includes(role) || !userId) return null
    return {
      role,
      userId,
      userCode: null,
      patientId: role === 'patient' && userId === 'usr-patient-1' ? 'pat-1' : null,
    }
  }

  return null
}

export function parseAuthHeader(req, _res, next) {
  const header = req.headers.authorization || ''
  if (header.startsWith('Bearer ')) {
    const rawToken = header.slice(7).trim()
    req.auth = verifyAuthToken(rawToken)
  } else {
    req.auth = null
  }
  next()
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.auth) {
      return res.status(401).json({ error: 'Authentication required.' })
    }
    if (!allowedRoles.includes(req.auth.role)) {
      return res.status(403).json({ error: 'Insufficient role permissions.' })
    }
    return next()
  }
}
