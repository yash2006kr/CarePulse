import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { AuthUser, UserRole } from '@/types'
import { DEMO_ACCOUNTS, loginUser } from '@/services/authService'

interface AuthState {
  user: AuthUser | null
  token: string | null
  rememberMe: boolean
}

interface AuthContextValue {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  login: (params: { role: UserRole; identifier: string; password: string; rememberMe: boolean }) => Promise<AuthUser>
  loginDemo: (role: UserRole, rememberMe?: boolean) => Promise<AuthUser>
  logout: () => void
}

const STORAGE_KEY = 'carepulse_session_v1'

function loadStoredSession(): AuthState {
  try {
    const rawLocal = localStorage.getItem(STORAGE_KEY)
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal) as { user: AuthUser; token: string }
      if (parsed?.user && parsed?.token) {
        return { user: parsed.user, token: parsed.token, rememberMe: true }
      }
    }
    const rawSession = sessionStorage.getItem(STORAGE_KEY)
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as { user: AuthUser; token: string }
      if (parsed?.user && parsed?.token) {
        return { user: parsed.user, token: parsed.token, rememberMe: false }
      }
    }
  } catch {
    // Ignore malformed storage
  }
  return { user: null, token: null, rememberMe: false }
}

function persistSession(user: AuthUser, token: string, rememberMe: boolean) {
  const payload = JSON.stringify({ user, token })
  try {
    localStorage.removeItem(STORAGE_KEY)
    sessionStorage.removeItem(STORAGE_KEY)
    if (rememberMe) {
      localStorage.setItem(STORAGE_KEY, payload)
    } else {
      sessionStorage.setItem(STORAGE_KEY, payload)
    }
  } catch {
    // Ignore private mode storage errors
  }
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>(() => loadStoredSession())

  const login = useCallback(
    async ({
      role,
      identifier,
      password,
      rememberMe,
    }: {
      role: UserRole
      identifier: string
      password: string
      rememberMe: boolean
    }) => {
      const result = await loginUser({ role, identifier, password })
      persistSession(result.user, result.token, rememberMe)
      setState({ user: result.user, token: result.token, rememberMe })
      return result.user
    },
    [],
  )

  const loginDemo = useCallback(async (role: UserRole, rememberMe = true) => {
    const demoAccount = DEMO_ACCOUNTS[role]
    const result = await loginUser({
      role,
      identifier: demoAccount.identifier,
      password: 'demo-session-access',
    })
    persistSession(result.user, result.token, rememberMe)
    setState({ user: result.user, token: result.token, rememberMe })
    return result.user
  }, [])

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY)
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore storage cleanup errors
    }
    setState({ user: null, token: null, rememberMe: false })
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user: state.user,
      token: state.token,
      isAuthenticated: Boolean(state.user && state.token),
      login,
      loginDemo,
      logout,
    }),
    [state.user, state.token, login, loginDemo, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
