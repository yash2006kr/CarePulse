import type { UserRole } from '@/types'

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'patient':
      return 'Patient / Visitor'
    case 'staff':
      return 'Medical Staff'
    case 'admin':
      return 'Hospital Administrator'
  }
}

export function getRoleDashboardPath(role: UserRole): string {
  return `/${role}/dashboard`
}

export function formatOccupancy(occupied: number, total: number): string {
  if (!total) return '0%'
  return `${Math.round((occupied / total) * 100)}%`
}
