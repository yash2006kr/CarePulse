import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { UserRole } from '@/types'
import { getRoleDashboardPath, getRoleLabel } from '@/utils/formatters'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Navigate, Outlet } from 'react-router-dom'

export function ProtectedRoute({ allowedRoles }: { allowedRoles: UserRole[] }) {
  const { isAuthenticated, user } = useAuth()

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card className="w-full max-w-md border-rose-200">
          <CardContent className="space-y-4 p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold text-slate-900">Access Restricted</h1>
              <p className="text-sm text-slate-600">
                Your current role (<strong>{getRoleLabel(user.role)}</strong>) does not have permission
                to view this portal route.
              </p>
            </div>
            <Button asChild className="w-full">
              <Link to={getRoleDashboardPath(user.role)}>Return to My Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return <Outlet />
}
