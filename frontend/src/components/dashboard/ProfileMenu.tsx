import { useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, Settings, User } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/context/AuthContext'
import { getRoleLabel } from '@/utils/formatters'

export function ProfileMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) return null

  const settingsPath =
    user.role === 'patient'
      ? '/patient/settings'
      : user.role === 'admin'
        ? '/admin/settings'
        : '/staff/dashboard'

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50 cursor-pointer"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-teal-700 text-xs font-semibold text-white">
            {user.avatarInitials}
          </div>
          <div className="hidden sm:block leading-tight">
            <p className="text-xs font-semibold text-slate-900">{user.name}</p>
            <p className="text-[10px] text-slate-500">{getRoleLabel(user.role)}</p>
          </div>
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-slate-900">{user.name}</p>
            <p className="text-[11px] font-normal text-slate-500">{user.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate(`/${user.role}/dashboard`)}>
          <User className="h-4 w-4 text-slate-500" />
          Dashboard Overview
        </DropdownMenuItem>
        {user.role !== 'staff' && (
          <DropdownMenuItem onSelect={() => navigate(settingsPath)}>
            <Settings className="h-4 w-4 text-slate-500" />
            {user.role === 'admin' ? 'Hospital Configuration' : 'Profile & Settings'}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={handleLogout} className="text-rose-600 focus:bg-rose-50 focus:text-rose-700">
          <LogOut className="h-4 w-4" />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
