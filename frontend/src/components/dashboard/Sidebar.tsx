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
import { useAuth } from '@/context/AuthContext'
import type { UserRole } from '@/types'
import { cn } from '@/utils/cn'

interface NavItem {
  label: string
  to: string
  icon: typeof LayoutDashboard
}

interface NavGroup {
  heading: string
  items: NavItem[]
}

function getNavGroups(role: UserRole): NavGroup[] {
  const base = `/${role}`
  if (role === 'patient') {
    return [
      {
        heading: 'Overview',
        items: [{ label: 'Care Summary', to: `${base}/dashboard`, icon: LayoutDashboard }],
      },
      {
        heading: 'Visits & Navigation',
        items: [
          { label: 'Appointments', to: `${base}/appointments`, icon: CalendarPlus },
          { label: '3D Hospital Map', to: '/hospital/3d-map', icon: Compass },
        ],
      },
      {
        heading: 'Health Monitoring',
        items: [
          { label: 'Respiratory Monitoring', to: `${base}/respiratory-monitoring`, icon: Activity },
        ],
      },
      {
        heading: 'Settings',
        items: [{ label: 'Profile & Settings', to: `${base}/settings`, icon: Settings }],
      },
    ]
  }

  if (role === 'staff') {
    return [
      {
        heading: 'Overview',
        items: [{ label: 'Clinical Overview', to: `${base}/dashboard`, icon: Stethoscope }],
      },
      {
        heading: 'Patient Management',
        items: [
          { label: 'Appointments', to: `${base}/appointments`, icon: CalendarPlus },
          { label: '3D Hospital Map', to: '/hospital/3d-map', icon: Compass },
        ],
      },
      {
        heading: 'Monitoring & Safety',
        items: [
          { label: 'Respiratory Monitoring', to: `${base}/respiratory-monitoring`, icon: Activity },
          { label: 'Crowd Monitoring', to: `${base}/crowd-monitoring`, icon: Users },
          { label: 'Emergency Alerts', to: `${base}/emergency-alerts`, icon: Flame },
        ],
      },
    ]
  }

  return [
    {
      heading: 'Overview',
      items: [{ label: 'Operations Overview', to: `${base}/dashboard`, icon: Building2 }],
    },
    {
      heading: 'Facility & Crowd Operations',
      items: [
        { label: 'Appointments & Doctors', to: `${base}/appointments`, icon: CalendarPlus },
        { label: 'Crowd Management', to: `${base}/crowd-management`, icon: Users },
      ],
    },
    {
      heading: '3D Hospital & Simulation',
      items: [
        { label: '3D Hospital Map', to: '/hospital/3d-map', icon: Compass },
        { label: '3D Layout Editor', to: `${base}/hospital-layout`, icon: Compass },
        { label: '3D Fire Evacuation', to: `${base}/emergency-simulation`, icon: Flame },
      ],
    },
    {
      heading: 'Settings',
      items: [{ label: 'Hospital Settings', to: `${base}/settings`, icon: Settings }],
    },
  ]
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

  const groups = getNavGroups(user.role)

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all',
      isActive
        ? 'bg-teal-500/15 text-teal-800 border border-teal-500/25 shadow-xs backdrop-blur-sm'
        : 'text-slate-700 hover:bg-white/65 hover:text-slate-900 border border-transparent',
    )

  const content = (
    <div className="flex h-full flex-col justify-between bg-transparent">
      <div className="space-y-5 p-4">
        <div className="flex items-center justify-between">
          <Logo subtitle="Smart Hospital" />
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white/60 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.heading} className="space-y-1">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500/90">
                {group.heading}
              </p>
              <nav className="space-y-0.5" aria-label={group.heading}>
                {group.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink key={item.to} to={item.to} className={linkClass} onClick={onCloseMobile}>
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  )
                })}
              </nav>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-white/60 p-4">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-rose-500/10 hover:text-rose-700 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  )

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-white/70 bg-white/60 backdrop-blur-xl shadow-[4px_0_24px_rgba(15,23,42,0.04)] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{content}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-white/75 bg-white/80 backdrop-blur-xl shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  )
}
