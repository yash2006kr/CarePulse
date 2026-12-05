import { Link, useLocation } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

const LABEL_MAP: Record<string, string> = {
  patient: 'Patient Portal',
  staff: 'Medical Staff',
  admin: 'Administration',
  dashboard: 'Dashboard',
  settings: 'Settings',
  modules: 'Modules',
  'respiratory-monitoring': 'Respiratory Monitoring',
  'crowd-management': 'Crowd Management',
  'crowd-monitoring': 'Crowd Monitoring',
  appointments: 'Appointments',
  'hospital-layout': 'Hospital Layout',
  hospital: 'Hospital',
  '3d-map': '3D Hospital Map',
  '3d-appointments': '3D Appointment Booking',
  'emergency-evacuation': 'Emergency Evacuation',
  'emergency-management': 'Emergency Command Centre',
  'emergency-simulation': '3D Fire Evacuation Simulator',
  'emergency-alerts': 'Emergency Alerts',
  'emergency-guidance': 'Emergency Exits Guide',
}

export function Breadcrumbs() {
  const location = useLocation()
  const segments = location.pathname.split('/').filter(Boolean)

  if (segments.length <= 1) return null

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-xs text-slate-500 sm:gap-1.5">
      {segments.map((seg, idx) => {
        const path = '/' + segments.slice(0, idx + 1).join('/')
        const isLast = idx === segments.length - 1
        const label = LABEL_MAP[seg] || seg
        const clickable = seg !== 'modules' && idx > 0 && !isLast

        return (
          <span key={path} className={isLast ? 'flex min-w-0 items-center gap-1 sm:gap-1.5' : 'hidden items-center gap-1 sm:flex sm:gap-1.5'}>
            {idx > 0 && <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:inline" />}
            {clickable ? (
              <Link to={path} className="truncate hover:text-slate-800">
                {label}
              </Link>
            ) : (
              <span className={isLast ? 'truncate font-medium text-slate-800' : 'truncate'}>{label}</span>
            )}
          </span>
        )
      })}
    </nav>
  )
}
