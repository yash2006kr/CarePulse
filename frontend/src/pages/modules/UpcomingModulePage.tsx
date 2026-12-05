import { Link, useParams } from 'react-router-dom'
import { Activity, ArrowLeft, CalendarPlus, Flame, Layers, Users } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { FutureModuleSlug } from '@/types'
import { getRoleDashboardPath } from '@/utils/formatters'

interface ModuleSpec {
  title: string
  phase: string
  icon: typeof Activity
  summary: string
  plannedStack: string[]
  dataContracts: string[]
  milestones: string[]
}

const MODULE_SPECS: Record<FutureModuleSlug, ModuleSpec> = {
  'respiratory-monitoring': {
    title: 'Smart Respiratory Distress Alert System',
    phase: 'Scheduled for Part 2',
    icon: Activity,
    summary:
      'Continuous patient respiratory telemetry, symptom check-ins, anomaly detection, and staff escalation.',
    plannedStack: ['Socket.IO Real-Time Stream', 'MQTT / Medical Device APIs', 'MongoDB Time-Series'],
    dataContracts: ['SensorReading', 'Patient', 'Alert'],
    milestones: [
      'Ingest validated respiratory rate and SpO2 streams without fabricated readings.',
      'Configure clinical warning thresholds and automated ward nurse escalation.',
      'Display patient trend history inside Staff and Patient portals.',
    ],
  },
  'crowd-management': {
    title: 'AI-Based Crowd Management',
    phase: 'Scheduled for Part 3',
    icon: Users,
    summary:
      'OpenCV-powered CCTV people counting, waiting hall density estimation, and congestion alerts.',
    plannedStack: ['Python + OpenCV', 'FastAPI Telemetry Worker', 'Express Proxy + Socket.IO'],
    dataContracts: ['CrowdZone', 'Department', 'Alert'],
    milestones: [
      'Process hospital lobby, OPD, and emergency triage camera streams.',
      'Flag zones approaching concern (2.7 p/m²) or crush-risk density thresholds.',
      'Feed live zone headcounts into Admin and Evacuation modules.',
    ],
  },
  '3d-appointments': {
    title: '3D Appointment Booking & Patient Wayfinding',
    phase: 'Scheduled for Part 4',
    icon: CalendarPlus,
    summary:
      'Interactive 3D hospital floor navigation, specialist selection, appointment booking, and room highlighting.',
    plannedStack: ['Three.js / React Three Fiber', 'Express REST API', 'MongoDB Atlas'],
    dataContracts: ['Appointment', 'Department', 'Room', 'Staff'],
    milestones: [
      'Render multi-floor hospital wings and highlight booked consultation rooms.',
      'Enable step-free accessible turn-by-turn routing from entrance to department.',
      'Persist confirmed appointments in MongoDB.',
    ],
  },
  'emergency-evacuation': {
    title: 'Emergency Fire-Exit Simulation',
    phase: 'Scheduled for Part 5',
    icon: Flame,
    summary:
      '3D visualization of fire-affected hospital zones, SFPE egress simulation, and approved evacuation routes.',
    plannedStack: ['Three.js 3D Engine', 'Python SFPE Hydraulic Simulator + SciPy LP', 'Socket.IO'],
    dataContracts: ['EvacuationScenario', 'Room', 'CrowdZone', 'Alert'],
    milestones: [
      'Adapt the analyzed Nikaas building graph & SFPE engine (see docs/evacuation-repository-analysis.md).',
      'Model hospital-specific wards, ICU non-ambulatory patients, and horizontal smoke compartments.',
      'Broadcast live hazard re-routing across Staff, Admin, and Patient portals.',
    ],
  },
}

export function UpcomingModulePage() {
  const { moduleSlug } = useParams<{ moduleSlug: string }>()
  const { user } = useAuth()
  const spec = MODULE_SPECS[(moduleSlug as FutureModuleSlug) || 'respiratory-monitoring']

  if (!spec) {
    return (
      <Card>
        <CardContent className="p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">Module not found</p>
          <Button asChild size="sm">
            <Link to={user ? getRoleDashboardPath(user.role) : '/'}>Return to Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  const Icon = spec.icon

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link to={user ? getRoleDashboardPath(user.role) : '/'}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
        </Button>
        <Badge variant="info">{spec.phase}</Badge>
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Icon className="h-5.5 w-5.5" />
          </div>
          <div>
            <CardTitle className="text-xl">{spec.title}</CardTitle>
            <CardDescription className="mt-1 text-sm">{spec.summary}</CardDescription>
          </div>
        </CardHeader>

        <CardContent className="grid gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-3">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <Layers className="h-3.5 w-3.5 text-teal-700" />
              Planned Architecture &amp; Interfaces
            </p>
            <div className="flex flex-wrap gap-2">
              {spec.plannedStack.map((item) => (
                <Badge key={item} variant="secondary">
                  {item}
                </Badge>
              ))}
            </div>
            <div className="pt-2">
              <p className="text-xs font-medium text-slate-700">Prepared TypeScript / Mongoose Contracts:</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {spec.dataContracts.map((c) => (
                  <code
                    key={c}
                    className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs text-teal-800"
                  >
                    {c}
                  </code>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Phase Implementation Scope
            </p>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-600">
              {spec.milestones.map((m) => (
                <li key={m} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                  <span>{m}</span>
                </li>
              ))}
            </ul>
            <p className="pt-2 text-[11px] text-slate-500">
              Per Part 1 scope control, this route reserves the module workspace without implementing
              future-phase engines prematurely.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
