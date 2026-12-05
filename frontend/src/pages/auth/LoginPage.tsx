import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react'
import { Logo } from '@/components/common/Logo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAuth } from '@/context/AuthContext'
import { DEMO_ACCOUNTS, requestPasswordReset } from '@/services/authService'
import type { UserRole } from '@/types'
import { getRoleDashboardPath } from '@/utils/formatters'
import { cn } from '@/utils/cn'

const ROLE_OPTIONS: {
  id: UserRole
  label: string
  short: string
  description: string
  icon: typeof UserCheck
}[] = [
  {
    id: 'patient',
    label: 'Patient / Visitor',
    short: 'Patient',
    description: 'Appointments, room details, SOS & wayfinding',
    icon: UserCheck,
  },
  {
    id: 'staff',
    label: 'Medical Staff',
    short: 'Staff',
    description: 'Clinical alerts, patient rounding & schedules',
    icon: Stethoscope,
  },
  {
    id: 'admin',
    label: 'Hospital Administrator',
    short: 'Admin',
    description: 'Facility occupancy, departments & settings',
    icon: Building2,
  },
]

export function LoginPage() {
  const { isAuthenticated, user, login, loginDemo } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const navState = location.state as
    | { registeredEmail?: string; patientCode?: string; registrationSuccess?: string }
    | null

  const [role, setRole] = useState<UserRole>('patient')
  const [identifier, setIdentifier] = useState(
    navState?.registeredEmail || DEMO_ACCOUNTS.patient.identifier,
  )
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successBanner] = useState<string | null>(navState?.registrationSuccess || null)

  const [forgotOpen, setForgotOpen] = useState(false)
  const [resetId, setResetId] = useState('')
  const [resetFeedback, setResetFeedback] = useState<string | null>(null)

  if (isAuthenticated && user) {
    return <Navigate to={getRoleDashboardPath(user.role)} replace />
  }

  function handleRoleSelect(nextRole: UserRole) {
    setRole(nextRole)
    setIdentifier(DEMO_ACCOUNTS[nextRole].identifier)
    setError(null)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!identifier.trim() || !password.trim()) {
      setError('Please enter your Email / User ID and password.')
      return
    }
    setSubmitting(true)
    try {
      const loggedInUser = await login({ role, identifier, password, rememberMe })
      navigate(getRoleDashboardPath(loggedInUser.role), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDemoLogin(targetRole: UserRole) {
    setError(null)
    setSubmitting(true)
    try {
      const loggedInUser = await loginDemo(targetRole, rememberMe)
      navigate(getRoleDashboardPath(loggedInUser.role), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleForgotSubmit(e: FormEvent) {
    e.preventDefault()
    setResetFeedback(null)
    try {
      const res = await requestPasswordReset(resetId)
      setResetFeedback(res.message)
    } catch (err) {
      setResetFeedback(err instanceof Error ? err.message : 'Unable to process request.')
    }
  }

  return (
    <div className="cp-hero-bg flex min-h-screen flex-col justify-between px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link to="/" className="focus:outline-none">
          <Logo />
        </Link>
        <Button asChild variant="ghost" size="sm">
          <Link to="/">
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
        </Button>
      </div>

      <div className="mx-auto my-8 grid w-full max-w-5xl items-start gap-8 lg:grid-cols-12">
        {/* Left: Role selector + Form */}
        <Card className="lg:col-span-7">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">Sign in to CarePulse</CardTitle>
            <CardDescription>
              Select your portal role and authenticate with your hospital credentials or demo access.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* Role selection */}
            <div className="space-y-2">
              <Label>Select Role</Label>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {ROLE_OPTIONS.map((opt) => {
                  const Icon = opt.icon
                  const selected = role === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleRoleSelect(opt.id)}
                      className={cn(
                        'flex flex-col items-start rounded-xl border p-3 text-left transition-all cursor-pointer',
                        selected
                          ? 'border-teal-600 bg-teal-50/60 ring-1 ring-teal-600'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70',
                      )}
                    >
                      <div
                        className={cn(
                          'mb-2 flex h-8 w-8 items-center justify-center rounded-lg',
                          selected ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-xs font-semibold text-slate-900">{opt.label}</span>
                      <span className="mt-0.5 text-[11px] leading-snug text-slate-500">
                        {opt.description}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {successBanner && (
              <Alert variant="success">
                <p className="text-xs font-medium">{successBanner}</p>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive">
                <p className="text-xs font-medium">{error}</p>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-identifier">Email / User ID</Label>
                <Input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  placeholder={DEMO_ACCOUNTS[role].identifier}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
                <p className="text-[11px] text-slate-500">
                  Demo ID: <code className="rounded bg-slate-100 px-1 py-0.5">{DEMO_ACCOUNTS[role].userCode}</code> or{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5">{DEMO_ACCOUNTS[role].identifier}</code>
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password">Password</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetId(identifier)
                      setResetFeedback(null)
                      setForgotOpen(true)
                    }}
                    className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter password (or use Demo Access)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  Remember me on this browser
                </label>
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                <KeyRound className="h-4 w-4" />
                {submitting ? 'Signing in...' : `Sign in as ${ROLE_OPTIONS.find((r) => r.id === role)?.short}`}
              </Button>

              <p className="pt-1 text-center text-xs text-slate-600">
                New patient?{' '}
                <Link
                  to="/register/patient"
                  className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                >
                  Create an account
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>

        {/* Right: Quick Demo Access */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-teal-700" />
                <CardTitle className="text-base">Instant Demo Portal Access</CardTitle>
              </div>
              <CardDescription>
                Explore each role-specific CarePulse workspace without entering production credentials.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {ROLE_OPTIONS.map((opt) => {
                const account = DEMO_ACCOUNTS[opt.id]
                const Icon = opt.icon
                return (
                  <div
                    key={opt.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-teal-700">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{opt.label}</p>
                        <p className="truncate text-xs text-slate-500">
                          {account.name} · {account.userCode}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={submitting}
                      onClick={() => void handleDemoLogin(opt.id)}
                    >
                      Enter Demo
                    </Button>
                  </div>
                )
              })}
              <p className="pt-1 text-[11px] leading-relaxed text-slate-500">
                Security note: Passwords are never persisted in <code className="rounded bg-slate-100 px-1">localStorage</code>.
                Role-based route guards enforce portal isolation across all dashboard routes.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="text-center text-xs text-slate-500">
        CarePulse Foundation · Part 1 Role-Based Access Preview
      </p>

      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Hospital Account Password</DialogTitle>
            <DialogDescription>
              Enter your registered email or hospital ID to receive a recovery link.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgotSubmit} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reset-id">Email or User ID</Label>
              <Input
                id="reset-id"
                value={resetId}
                onChange={(e) => setResetId(e.target.value)}
                placeholder="name@carepulse.demo"
                required
              />
            </div>
            {resetFeedback && (
              <Alert variant="info">
                <p className="text-xs">{resetFeedback}</p>
              </Alert>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForgotOpen(false)}>
                Close
              </Button>
              <Button type="submit">Send Reset Instructions</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
