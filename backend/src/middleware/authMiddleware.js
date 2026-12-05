// Lightweight authentication middleware ready for JWT/OAuth replacement in future phases.
// Expects Authorization: Bearer demo-token:<role>:<userId>

export function parseAuthHeader(req, _res, next) {
  const header = req.headers.authorization || ''
  if (header.startsWith('Bearer demo-token:')) {
    const [, role, userId] = header.split(':')
    req.auth = { role, userId }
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
