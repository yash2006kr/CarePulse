import { useMemo, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
  UserPlus,
} from 'lucide-react'
import { Logo } from '@/components/common/Logo'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { useAuth } from '@/context/AuthContext'
import { registerPatient } from '@/services/authService'
import { cn } from '@/utils/cn'
import { getRoleDashboardPath } from '@/utils/formatters'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

interface PasswordEvaluation {
  hasMinLength: boolean
  hasUpper: boolean
  hasLower: boolean
  hasNumberOrSymbol: boolean
  score: number
  label: string
  barClass: string
}

function evaluatePassword(password: string): PasswordEvaluation {
  const hasMinLength = password.length >= 8
  const hasUpper = /[A-Z]/.test(password)
  const hasLower = /[a-z]/.test(password)
  const hasNumberOrSymbol = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)
  const score = [hasMinLength, hasUpper, hasLower, hasNumberOrSymbol].filter(Boolean).length

  if (!password) {
    return {
      hasMinLength,
      hasUpper,
      hasLower,
      hasNumberOrSymbol,
      score: 0,
      label: 'Enter a password',
      barClass: 'bg-slate-200',
    }
  }
  if (score <= 2) {
    return {
      hasMinLength,
      hasUpper,
      hasLower,
      hasNumberOrSymbol,
      score,
      label: 'Weak — include mixed case & number/symbol',
      barClass: 'bg-rose-500',
    }
  }
  if (score === 3) {
    return {
      hasMinLength,
      hasUpper,
      hasLower,
      hasNumberOrSymbol,
      score,
      label: 'Fair — almost meets hospital policy',
      barClass: 'bg-amber-500',
    }
  }
  return {
    hasMinLength,
    hasUpper,
    hasLower,
    hasNumberOrSymbol,
    score,
    label: 'Strong — meets CarePulse security policy',
    barClass: 'bg-emerald-600',
  }
}

export function PatientRegisterPage() {
  const { isAuthenticated, user } = useAuth()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [mobileNumber, setMobileNumber] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [gender, setGender] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdBanner, setCreatedBanner] = useState<{
    patientCode: string
    email: string
    message: string
  } | null>(null)

  const pwEval = useMemo(() => evaluatePassword(password), [password])
  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], [])

  if (isAuthenticated && user) {
    return <Navigate to={getRoleDashboardPath(user.role)} replace />
  }

  function validateForm(): string | null {
    const trimmedName = fullName.trim()
    const trimmedEmail = email.trim().toLowerCase()
    const cleanedPhone = mobileNumber.trim().replace(/[\s\-().]/g, '')

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      return 'Full name must be between 2 and 80 characters.'
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      return 'Please enter a valid email address.'
    }
    if (!/^\+?\d{10,15}$/.test(cleanedPhone)) {
      return 'Please enter a valid mobile number (10 to 15 digits, optional + prefix).'
    }
    if (!dateOfBirth) {
      return 'Please select your date of birth.'
    }
    const dob = new Date(dateOfBirth)
    if (Number.isNaN(dob.getTime()) || dob > new Date()) {
      return 'Date of birth must be a valid date in the past.'
    }
    if (pwEval.score < 4) {
      return 'Password must be at least 8 characters and include uppercase, lowercase, and a number or symbol.'
    }
    if (password !== confirmPassword) {
      return 'Password and confirmation password do not match.'
    }
    return null
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const validationError = validateForm()
    if (validationError) {
      setError(validationError)
      return
    }

    setSubmitting(true)
    try {
      const normalizedEmail = email.trim().toLowerCase()
      const res = await registerPatient({
        fullName: fullName.trim(),
        email: normalizedEmail,
        mobileNumber: mobileNumber.trim(),
        dateOfBirth,
        gender: gender || undefined,
        password,
        confirmPassword,
      })

      const successMessage = `Account ${res.user.userCode} created! Sign in below with ${normalizedEmail}. Your profile is pending hospital verification.`
      setCreatedBanner({
        patientCode: res.user.userCode,
        email: normalizedEmail,
        message: successMessage,
      })

      setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: {
            registeredEmail: normalizedEmail,
            patientCode: res.user.userCode,
            registrationSuccess: successMessage,
          },
        })
      }, 1200)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register patient account.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="cp-hero-bg flex min-h-screen flex-col justify-between px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link to="/" className="focus:outline-none">
          <Logo />
        </Link>
        <Button asChild variant="ghost" size="sm">
          <Link to="/login">
            <ArrowLeft className="h-4 w-4" />
            Back to Sign In
          </Link>
        </Button>
      </div>

      <div className="mx-auto my-8 grid w-full max-w-5xl items-start gap-8 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700">
              <UserPlus className="h-4 w-4" />
              Patient Portal Registration
            </div>
            <CardTitle className="text-xl">Create your CarePulse Patient Account</CardTitle>
            <CardDescription>
              Register once to view appointments, indoor 3D hospital navigation, and verified care updates.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {error && (
              <Alert variant="destructive">
                <p className="text-xs font-medium">{error}</p>
              </Alert>
            )}

            {createdBanner && (
              <Alert variant="success">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-emerald-900">
                    Registration successful · Patient ID {createdBanner.patientCode}
                  </p>
                  <p className="text-xs text-emerald-800">{createdBanner.message}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-1.5"
                    onClick={() =>
                      navigate('/login', {
                        replace: true,
                        state: {
                          registeredEmail: createdBanner.email,
                          patientCode: createdBanner.patientCode,
                          registrationSuccess: createdBanner.message,
                        },
                      })
                    }
                  >
                    Continue to Login
                  </Button>
                </div>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="reg-fullName">Full Name</Label>
                  <Input
                    id="reg-fullName"
                    type="text"
                    autoComplete="name"
                    placeholder="e.g., Ananya Verma"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-email">Email Address</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    placeholder="ananya.verma@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-mobile">Mobile Number</Label>
                  <Input
                    id="reg-mobile"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+91 9876543210"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-dob">Date of Birth</Label>
                  <Input
                    id="reg-dob"
                    type="date"
                    max={todayIso}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-gender">Gender (Optional)</Label>
                  <select
                    id="reg-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="flex h-10 w-full rounded-xl border border-slate-200/80 bg-white/80 px-3 text-sm text-slate-900 backdrop-blur-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  >
                    <option value="">Prefer not to say</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-password">Password</Label>
                  <div className="relative">
                    <Input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Create strong password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-confirm-password">Confirm Password</Label>
                  <div className="relative">
                    <Input
                      id="reg-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Password Strength Guidance */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700">Password Strength</span>
                  <span className="text-[11px] font-medium text-slate-600">{pwEval.label}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={cn(
                        'h-1.5 rounded-full transition-colors',
                        pwEval.score >= step ? pwEval.barClass : 'bg-slate-200',
                      )}
                    />
                  ))}
                </div>
                <div className="grid gap-1 pt-0.5 text-[11px] text-slate-600 sm:grid-cols-2">
                  <span className={pwEval.hasMinLength ? 'text-emerald-700 font-medium' : ''}>
                    {pwEval.hasMinLength ? '✓' : '•'} At least 8 characters
                  </span>
                  <span className={pwEval.hasUpper ? 'text-emerald-700 font-medium' : ''}>
                    {pwEval.hasUpper ? '✓' : '•'} One uppercase letter (A–Z)
                  </span>
                  <span className={pwEval.hasLower ? 'text-emerald-700 font-medium' : ''}>
                    {pwEval.hasLower ? '✓' : '•'} One lowercase letter (a–z)
                  </span>
                  <span className={pwEval.hasNumberOrSymbol ? 'text-emerald-700 font-medium' : ''}>
                    {pwEval.hasNumberOrSymbol ? '✓' : '•'} One number or symbol
                  </span>
                </div>
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={submitting || Boolean(createdBanner)}>
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Creating Patient Account...' : 'Create Patient Account'}
              </Button>

              <p className="text-center text-xs text-slate-600">
                Already have a CarePulse account?{' '}
                <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-800 hover:underline">
                  Sign in here
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-teal-700" />
                <CardTitle className="text-base">Verification &amp; Privacy</CardTitle>
              </div>
              <CardDescription>
                Hospital-grade identity protection from your very first login.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-slate-600">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-1">
                <p className="font-semibold text-slate-900">1. Automatic Patient ID</p>
                <p>
                  Your account receives a unique sequential Patient ID (e.g., <code className="rounded bg-white px-1">PT-2052</code>) stored in MongoDB Atlas.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-1">
                <p className="font-semibold text-slate-900">2. Hospital Desk Verification</p>
                <p>
                  New accounts start in <strong>pending verification</strong>. Rooms, physicians, and monitoring profiles are assigned exclusively by authorised staff.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-1">
                <p className="font-semibold text-slate-900">3. Strict Role Isolation</p>
                <p>
                  Public registration is strictly scoped to patients. Medical staff and administrator accounts are managed internally.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="text-center text-xs text-slate-500">
        CarePulse Smart Hospital · Secure Patient Onboarding
      </p>
    </div>
  )
}
