import { Building2, Stethoscope, UserCheck } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

const STAKEHOLDERS = [
  {
    role: 'Patients & Visitors',
    icon: UserCheck,
    summary:
      'Clear appointment visibility, assigned doctor and room details, accessible SOS assistance, and effortless hospital wayfinding.',
  },
  {
    role: 'Medical Staff',
    icon: Stethoscope,
    summary:
      'Priority-first clinical triage, ward patient directories, appointment schedules, and immediate emergency notifications.',
  },
  {
    role: 'Hospital Administrators',
    icon: Building2,
    summary:
      'Facility-wide bed occupancy, department throughput, zone density visibility, and centralized operational governance.',
  },
]

export function AboutSection() {
  return (
    <section id="about" className="border-y border-slate-200/80 bg-slate-50/70 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">About CarePulse</p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Connecting Every Stakeholder Across the Hospital
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Modern hospitals rely on disconnected tools for appointments, patient monitoring, crowd
              flow, and life-safety drills. CarePulse brings patients, medical staff, and administrators
              into one role-aware platform so critical updates reach the right person without friction.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
            {STAKEHOLDERS.map((item) => {
              const Icon = item.icon
              return (
                <Card key={item.role} className="bg-white">
                  <CardContent className="space-y-3 p-5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{item.role}</h3>
                    <p className="text-xs leading-relaxed text-slate-600">{item.summary}</p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
