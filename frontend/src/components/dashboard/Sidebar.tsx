import { NavLink } from 'react-router-dom'
import {
  Activity,
  Building2,
  CalendarPlus,
  Compass,
  Flame,
  LayoutDashboard,
  LogOut,
  Settings,
  Stethoscope,
  Users,
  X,
} from 'lucide-react'
import { Logo } from '@/components/common/Logo'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/context/AuthContext'
import type { UserRole } from '@/types'
import { cn } from '@/utils/cn'

interface NavItem {
  label: string
  to: string
  icon: typeof LayoutDashboard
  upcoming?: boolean
}

function getNavConfig(role: UserRole): { core: NavItem[]; modules: NavItem[] } {
  const base = `/${role}`
  if (role === 'patient') {
    return {
      core: [
        { label: 'My Care Summary', to: `${base}/dashboard`, icon: LayoutDashboard },
        { label: 'Book Appointments', to: `${base}/appointments`, icon: CalendarPlus },
        { label: '3D Hospital Map', to: '/hospital/3d-map', icon: Compass },
        { label: 'My Health Monitoring', to: `${base}/respiratory-monitoring`, icon: Activity },
        { label: 'Profile & Settings', to: `${base}/settings`, icon: Settings },
      ],
      modules: [
        { label: 'Emergency Evacuation', to: `${base}/modules/emergency-evacuation`, icon: Flame, upcoming: true },
      ],
    }
  }

  if (role === 'staff') {
    return {
      core: [
        { label: 'Clinical Overview', to: `${base}/dashboard`, icon: Stethoscope },
        { label: 'Appointments', to: `${base}/appointments`, icon: CalendarPlus },
        { label: '3D Hospital Map', to: '/hospital/3d-map', icon: Compass },
        { label: 'Respiratory Monitoring', to: `${base}/respiratory-monitoring`, icon: Activity },
        { label: 'Crowd Monitoring', to: `${base}/crowd-monitoring`, icon: Users },
      ],
      modules: [
        { label: 'Emergency Evacuation', to: `${base}/modules/emergency-evacuation`, icon: Flame, upcoming: true },
      ],
    }
  }

  return {
    core: [
      { label: 'Command Overview', to: `${base}/dashboard`, icon: Building2 },
      { label: 'Appointments & Doctors', to: `${base}/appointments`, icon: CalendarPlus },
      { label: '3D Hospital Map', to: '/hospital/3d-map', icon: Compass },
      { label: 'Hospital Layout (3D)', to: `${base}/hospital-layout`, icon: Compass },
      { label: 'Respiratory Monitoring', to: `${base}/respiratory-monitoring`, icon: Activity },
      { label: 'Crowd Management', to: `${base}/crowd-management`, icon: Users },
      { label: 'Hospital Configuration', to: `${base}/settings`, icon: Settings },
    ],
    modules: [
      { label: 'Emergency Evacuation', to: `${base}/modules/emergency-evacuation`, icon: Flame, upcoming: true },
    ],
  }
}

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean
  onCloseMobile: () => void
}) {
  const { user, logout } = useAuth()
  if (!user) return null

  const { core, modules } = getNavConfig(user.role)

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive
        ? 'bg-teal-50 text-teal-800'
        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900',
    )

  const content = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div className="space-y-6 p-4">
        <div className="flex items-center justify-between">
          <Logo subtitle="Clinical Portal" />
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <nav className="space-y-1" aria-label="Workspace navigation">
            {core.map((item) => {
              const Icon = item.icon
              return (
                <NavLink key={item.to} to={item.to} className={linkClass} onClick={onCloseMobile}>
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                </NavLink>
              )
            })}
          </nav>
        </div>

        <div className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Upcoming Modules
          </p>
          <nav className="space-y-1" aria-label="Future modules navigation">
            {modules.map((item) => {
              const Icon = item.icon
              return (
                <NavLink key={item.to} to={item.to} className={linkClass} onClick={onCloseMobile}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <Badge variant="secondary" className="shrink-0 px-1.5 py-0 text-[10px]">
                    Soon
                  </Badge>
                </NavLink>
              )
            })}
          </nav>
        </div>
      </div>

      <div className="border-t border-slate-200 p-4">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{content}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-slate-900/35" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  )
}
