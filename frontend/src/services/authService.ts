import type { AuthUser, UserRole } from '@/types'
import { apiRequest } from './api'

export interface LoginResponse {
  user: AuthUser
  token: string
  mode: 'demo' | 'api'
}

// Public non-sensitive demo account identifiers (passwords are never stored in browser storage)
export const DEMO_ACCOUNTS: Record<UserRole, { identifier: string; userCode: string; label: string; name: string }> = {
  patient: {
    identifier: 'patient.demo@carepulse.test',
    userCode: 'PT-2048',
    label: 'Patient / Visitor',
    name: 'Aarav Sharma',
  },
  staff: {
    identifier: 'staff.demo@carepulse.test',
    userCode: 'ST-1084',
    label: 'Medical Staff',
    name: 'Dr. Priya Nair',
  },
  admin: {
    identifier: 'admin.demo@carepulse.test',
    userCode: 'AD-1001',
    label: 'Hospital Administrator',
    name: 'Vikram Menon',
  },
}

const LOCAL_FALLBACK_USERS: Record<UserRole, AuthUser> = {
  patient: {
    id: 'usr-patient-1',
    userCode: 'PT-2048',
    role: 'patient',
    name: 'Aarav Sharma',
    email: 'patient.demo@carepulse.test',
    title: 'Admitted Patient · Pulmonary Care',
    departmentId: 'dept-pulm',
    avatarInitials: 'AS',
    isDemo: true,
  },
  staff: {
    id: 'usr-staff-1',
    userCode: 'ST-1084',
    role: 'staff',
    name: 'Dr. Priya Nair',
    email: 'staff.demo@carepulse.test',
    title: 'Senior Pulmonology Resident',
    departmentId: 'dept-pulm',
    avatarInitials: 'PN',
    isDemo: true,
  },
  admin: {
    id: 'usr-admin-1',
    userCode: 'AD-1001',
    role: 'admin',
    name: 'Vikram Menon',
    email: 'admin.demo@carepulse.test',
    title: 'Hospital Operations Director',
    departmentId: 'dept-admin',
    avatarInitials: 'VM',
    isDemo: true,
  },
}

export async function loginUser(params: {
  role: UserRole
  identifier: string
  password: string
}): Promise<LoginResponse> {
  try {
    return await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(params),
    })
  } catch (error) {
    // Allow demo exploration when running frontend standalone without Express backend,
    // while still rejecting mismatched identifiers cleanly.
    if (error instanceof TypeError) {
      const target = DEMO_ACCOUNTS[params.role]
      const normalized = params.identifier.trim().toLowerCase()
      if (
        normalized === target.identifier.toLowerCase() ||
        normalized === target.userCode.toLowerCase()
      ) {
        const user = LOCAL_FALLBACK_USERS[params.role]
        return { user, token: `demo-token:${user.role}:${user.id}`, mode: 'demo' }
      }
      throw new Error('Invalid identifier for the selected role.')
    }
    throw error
  }
}

export interface RegisterPatientPayload {
  fullName: string
  email: string
  mobileNumber: string
  dateOfBirth: string
  gender?: string
  password: string
  confirmPassword: string
}

export interface RegisterPatientResponse {
  ok: boolean
  message: string
  user: AuthUser & {
    patientId: string
    verificationStatus: string
  }
}

export async function registerPatient(payload: RegisterPatientPayload): Promise<RegisterPatientResponse> {
  return apiRequest<RegisterPatientResponse>('/auth/register/patient', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function requestPasswordReset(identifier: string): Promise<{ ok: boolean; message: string }> {
  try {
    return await apiRequest<{ ok: boolean; message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    })
  } catch (error) {
    if (error instanceof TypeError) {
      return {
        ok: true,
        message: 'Demo mode: password recovery instructions are simulated for your hospital ID.',
      }
    }
    throw error
  }
}
