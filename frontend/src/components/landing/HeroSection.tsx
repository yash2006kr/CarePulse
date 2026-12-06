import { Link } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { ArrowRight, Compass, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { HospitalVisual } from './HospitalVisual'

export function HeroSection() {
  return (
    <section id="home" className="cp-hero-bg border-b border-slate-200/70 py-14 sm:py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-6 lg:col-span-6">
          <Badge variant="default" className="px-3 py-1 text-xs">
            Connected Healthcare Platform
          </Badge>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.75rem] lg:leading-[1.14]">
            A Smarter Hospital. A Safer Patient Journey.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            An intelligent hospital ecosystem connecting patient care, real-time monitoring, hospital
            navigation and emergency coordination through one unified platform.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="lg">
              <Link to="/login">
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <a href="#features">
                <Compass className="h-4 w-4 text-teal-700" />
                Explore Platform
              </a>
            </Button>
            {!Capacitor.isNativePlatform() && (
              <Button asChild variant="outline" size="lg">
                <a href="/CarePulse.apk" download="CarePulse.apk">
                  <Download className="h-4 w-4 text-teal-700" />
                  Download Android APK
                </a>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-slate-200/80 pt-6">
            <div>
              <p className="text-lg font-bold text-slate-900">3 Roles</p>
              <p className="text-xs text-slate-500">Patient, Staff, Admin</p>
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900">4 Modules</p>
              <p className="text-xs text-slate-500">Unified Care Roadmap</p>
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900">24/7</p>
              <p className="text-xs text-slate-500">Safety Coordination</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <HospitalVisual />
        </div>
      </div>
    </section>
  )
}
