import { Activity, Compass, Flame, Users } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

const FEATURES = [
  {
    title: 'Smart Patient Monitoring',
    phase: 'Phase 2',
    icon: Activity,
    description:
      'Track respiratory indicators and reported symptoms, highlight clinical changes early, and route timely alerts to assigned care teams.',
  },
  {
    title: 'Intelligent Crowd Management',
    phase: 'Phase 3',
    icon: Users,
    description:
      'Analyze waiting hall and corridor occupancy using OpenCV-powered camera feeds to prevent bottlenecks in OPD and triage zones.',
  },
  {
    title: '3D Hospital Navigation',
    phase: 'Phase 4',
    icon: Compass,
    description:
      'Help patients and visitors select specialists, book appointments, and follow interactive 3D turn-by-turn room guidance.',
  },
  {
    title: 'Emergency Evacuation',
    phase: 'Phase 5',
    icon: Flame,
    description:
      'Visualize fire-affected zones in 3D, block compromised corridors, and guide occupants along approved hospital evacuation routes.',
  },
]

export function FeaturesSection() {
  return (
    <section id="features" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Platform Capabilities</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Four Integrated Systems, One Clinical Foundation
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            CarePulse establishes a unified web architecture designed to scale smoothly from daily care
            coordination to emergency response.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => {
            const Icon = feature.icon
            return (
              <Card key={feature.title} className="flex flex-col justify-between transition-colors hover:border-teal-200">
                <CardContent className="space-y-3.5 p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge variant="secondary">{feature.phase}</Badge>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{feature.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600">{feature.description}</p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </section>
  )
}
