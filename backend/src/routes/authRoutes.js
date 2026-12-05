import crypto from 'node:crypto'
import { Router } from 'express'
import { isDatabaseConnected } from '../config/db.js'
import { DEMO_USERS } from '../data/demoSeed.js'
import { requireRole, signAuthToken } from '../middleware/authMiddleware.js'
import { PatientModel } from '../models/Patient.js'
import { UserModel } from '../models/User.js'
import { hashPassword, verifyPassword } from '../utils/passwordHash.js'

const router = Router()

// Sliding-window rate limiter protecting public patient registration from abuse
const regAttemptsByIp = new Map()
const RATE_WINDOW_MS = 15 * 60_000
const MAX_REG_PER_WINDOW = 15

function registrationRateLimit(req, res, next) {
  const ip =
    String(req.headers['x-forwarded-for'] || req.ip || 'local')
      .split(',')[0]
      .trim() || 'local'
  const now = Date.now()
  const history = (regAttemptsByIp.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS)
  if (history.length >= MAX_REG_PER_WINDOW) {
    return res.status(429).json({
      error: 'Too many registration attempts from this IP. Please try again in a few minutes.',
    })
  }
  history.push(now)
  regAttemptsByIp.set(ip, history)
  if (regAttemptsByIp.size > 500) {
    for (const [k, list] of regAttemptsByIp.entries()) {
      if (!list.some((ts) => now - ts < RATE_WINDOW_MS)) regAttemptsByIp.delete(k)
    }
  }
  return next()
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function sanitizeUser(u) {
  return {
    id: u.userId || u.id,
    userCode: u.userCode,
    role: u.role,
    name: u.name,
    email: u.email,
    title: u.title || '',
    departmentId: u.departmentId || '',
    avatarInitials: u.avatarInitials || 'CP',
    linkedPatientId: u.linkedPatientId || null,
    isDemo: Boolean(u.isDemo),
  }
}

function computeInitials(name) {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'PT'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function calculateAgeFromDob(dobDate) {
  const now = new Date()
  let age = now.getUTCFullYear() - dobDate.getUTCFullYear()
  const monthDiff = now.getUTCMonth() - dobDate.getUTCMonth()
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dobDate.getUTCDate())) {
    age -= 1
  }
  return age
}

async function generateUniquePatientCode() {
  const [userCodes, patientCodes] = await Promise.all([
    UserModel.find({ userCode: /^PT-\d+$/i }, { userCode: 1 }).lean(),
    PatientModel.find({ patientCode: /^PT-\d+$/i }, { patientCode: 1 }).lean(),
  ])
  const usedNumbers = new Set()
  for (const row of [...userCodes, ...patientCodes]) {
    const codeStr = String(row.userCode || row.patientCode || '')
    const match = /^PT-(\d+)$/i.exec(codeStr)
    if (match) usedNumbers.add(Number(match[1]))
  }
  let candidate = 2052
  while (usedNumbers.has(candidate)) {
    candidate += 1
  }
  return `PT-${candidate}`
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

router.post('/register/patient', registrationRateLimit, async (req, res, next) => {
  try {
    // Reject attempts to supply restricted privileged roles
    if (req.body?.role && String(req.body.role).toLowerCase() !== 'patient') {
      return res.status(403).json({
        error: 'Public registration is strictly limited to Patient accounts.',
      })
    }

    if (!isDatabaseConnected()) {
      return res.status(503).json({
        error: 'Patient registration requires MongoDB Atlas connectivity.',
      })
    }

    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : ''
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const rawPhone =
      typeof req.body?.mobileNumber === 'string'
        ? req.body.mobileNumber.trim()
        : typeof req.body?.phone === 'string'
          ? req.body.phone.trim()
          : ''
    const rawDob = typeof req.body?.dateOfBirth === 'string' ? req.body.dateOfBirth.trim() : ''
    const rawGender = typeof req.body?.gender === 'string' ? req.body.gender.trim() : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : null

    if (fullName.length < 2 || fullName.length > 80) {
      return res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' })
    }
    if (!EMAIL_REGEX.test(rawEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' })
    }

    const cleanedDigits = rawPhone.replace(/[\s\-().]/g, '')
    if (!/^\+?\d{10,15}$/.test(cleanedDigits)) {
      return res.status(400).json({
        error: 'Please enter a valid mobile number (10 to 15 digits, optional + prefix).',
      })
    }

    if (!rawDob) {
      return res.status(400).json({ error: 'Date of birth is required.' })
    }
    const dobDate = new Date(rawDob)
    if (Number.isNaN(dobDate.getTime()) || dobDate > new Date()) {
      return res.status(400).json({ error: 'Please enter a valid date of birth in the past.' })
    }
    const age = calculateAgeFromDob(dobDate)
    if (age < 0 || age > 125) {
      return res.status(400).json({ error: 'Date of birth falls outside valid age range (0–125).' })
    }

    const validGenders = ['Male', 'Female', 'Other', 'Prefer not to say']
    const gender = !rawGender ? 'Prefer not to say' : rawGender
    if (!validGenders.includes(gender)) {
      return res.status(400).json({ error: 'Invalid gender selection.' })
    }

    const hasUpper = /[A-Z]/.test(password)
    const hasLower = /[a-z]/.test(password)
    const hasDigitOrSymbol = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)
    if (password.length < 8 || !hasUpper || !hasLower || !hasDigitOrSymbol) {
      return res.status(400).json({
        error:
          'Password must be at least 8 characters and include uppercase, lowercase, and a number or symbol.',
      })
    }
    if (confirmPassword !== null && confirmPassword !== password) {
      return res.status(400).json({ error: 'Passwords do not match.' })
    }

    const [existingUser, existingPatient] = await Promise.all([
      UserModel.findOne({ email: rawEmail }).lean(),
      PatientModel.findOne({ email: rawEmail }).lean(),
    ])
    if (existingUser || existingPatient) {
      return res.status(409).json({
        error: 'An account with this email address already exists.',
      })
    }

    const passwordHash = await hashPassword(password)
    const patientCode = await generateUniquePatientCode()
    const suffix = crypto.randomBytes(3).toString('hex')
    const userId = `usr-${patientCode.toLowerCase()}-${suffix}`
    const patientId = `pat-${patientCode.toLowerCase()}`

    // Create User (strictly patient role) & Patient profile (pending verification, no auto-assigned room/doctor/condition)
    await UserModel.create({
      userId,
      userCode: patientCode,
      role: 'patient',
      name: fullName,
      email: rawEmail,
      passwordHash,
      title: 'Registered Patient · Pending Verification',
      departmentId: '',
      avatarInitials: computeInitials(fullName),
      linkedPatientId: patientId,
      linkedStaffId: null,
      isDemo: false,
    })

    try {
      await PatientModel.create({
        patientId,
        userId,
        patientCode,
        fullName,
        email: rawEmail,
        dateOfBirth: dobDate,
        age,
        gender,
        bloodGroup: 'Unknown',
        phone: rawPhone,
        admissionStatus: 'outpatient',
        verificationStatus: 'pending_verification',
        verifiedAt: null,
        verifiedBy: null,
        assignedDoctorId: null,
        assignedDoctorName: null,
        departmentId: null,
        departmentName: null,
        roomId: null,
        roomNumber: null,
        floor: null,
        bedNumber: null,
        monitoringStatus: 'normal',
        baselineNote: 'Self-registered patient awaiting hospital verification and clinical assignment.',
        isDemo: false,
      })
    } catch (patientErr) {
      await UserModel.deleteOne({ userId }).catch(() => {})
      if (patientErr?.code === 11000) {
        return res.status(409).json({
          error: 'An account with this email address already exists.',
        })
      }
      throw patientErr
    }

    return res.status(201).json({
      ok: true,
      message: `Patient account created (${patientCode}). Verification status: Pending Verification.`,
      user: {
        id: userId,
        userCode: patientCode,
        role: 'patient',
        name: fullName,
        email: rawEmail,
        patientId,
        verificationStatus: 'pending_verification',
      },
    })
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        error: 'An account with this email address already exists.',
      })
    }
    return next(err)
  }
})

router.post('/login', async (req, res, next) => {
  try {
    const { role, identifier, password } = req.body || {}

    if (!role || !identifier || !password) {
      return res.status(400).json({ error: 'Role, Email/User ID, and password are required.' })
    }

    const trimmed = String(identifier).trim()
    const normalizedEmail = trimmed.toLowerCase()
    const normalizedUpper = trimmed.toUpperCase()
    const isDemoQuickAccess = password === 'demo-session-access'

    if (isDatabaseConnected()) {
      const dbUser = await UserModel.findOne({
        role,
        $or: [
          { email: normalizedEmail },
          { userCode: new RegExp(`^${escapeRegex(normalizedUpper)}$`, 'i') },
        ],
      }).lean()

      if (!dbUser) {
        return res.status(401).json({
          error: 'Invalid credentials for the selected role.',
        })
      }

      const validPassword =
        (isDemoQuickAccess && dbUser.isDemo) || (await verifyPassword(password, dbUser.passwordHash))

      if (!validPassword) {
        return res.status(401).json({
          error: 'Invalid password for the selected account.',
        })
      }

      const user = sanitizeUser(dbUser)
      const token = signAuthToken({
        role: user.role,
        userId: user.id,
        userCode: user.userCode,
        patientId: dbUser.linkedPatientId || null,
      })

      return res.json({
        user,
        token,
        mode: 'api',
      })
    }

    // Fallback when running offline without MongoDB Atlas
    const matchedUser = DEMO_USERS.find(
      (u) =>
        u.role === role &&
        (u.email.toLowerCase() === normalizedEmail || u.userCode.toLowerCase() === normalizedEmail),
    )

    if (!matchedUser) {
      return res.status(401).json({
        error: 'Invalid credentials for the selected role. Use the demo quick-access option to explore.',
      })
    }

    const expectedSeedPwd = process.env.DEMO_SEED_PASSWORD || 'yash2006kr'
    if (!isDemoQuickAccess && password !== expectedSeedPwd) {
      return res.status(401).json({
        error: 'Invalid password for the selected account.',
      })
    }

    const token = signAuthToken({
      role: matchedUser.role,
      userId: matchedUser.id,
      userCode: matchedUser.userCode,
      patientId: matchedUser.role === 'patient' ? 'pat-1' : null,
    })

    return res.json({
      user: matchedUser,
      token,
      mode: 'demo',
    })
  } catch (err) {
    return next(err)
  }
})

router.get('/me', requireRole('patient', 'staff', 'admin'), async (req, res, next) => {
  try {
    if (!isDatabaseConnected()) {
      const demo = DEMO_USERS.find((u) => u.id === req.auth.userId)
      return res.json({ user: demo || null })
    }
    const dbUser = await UserModel.findOne({ userId: req.auth.userId }).lean()
    if (!dbUser) return res.status(404).json({ error: 'User not found.' })
    return res.json({ user: sanitizeUser(dbUser) })
  } catch (err) {
    return next(err)
  }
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
