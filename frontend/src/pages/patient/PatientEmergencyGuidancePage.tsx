import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Compass, DoorOpen, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { fetchEmergencyExits } from '@/services/emergencyService'
import type { EmergencyExit } from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { ErrorState, LoadingState } from '@/components/common/StateViews'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function PatientEmergencyGuidancePage() {
  const { token } = useAuth()
  const [exits, setExits] = useState<EmergencyExit[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadExits = useCallback(async () => {
    if (!token) return
    try {
      const res = await fetchEmergencyExits(token)
      setExits(res.exits)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load emergency exit directory.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadExits()
  }, [loadExits])

  if (loading) return <LoadingState message="Loading hospital emergency exit guide..." />
  if (error) return <ErrorState message={error} onRetry={() => void loadExits()} />

  return (
    <div className="min-w-0 w-full space-y-6">
      <DemoBanner note="General Patient & Visitor Emergency Safety Guide: Always follow hospital fire signage and instructions from nurses or emergency coordinators. Ordinary elevators automatically lock during fire mode." />

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Hospital Fire-Safety &amp; Assembly Reference
          </p>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Approved Emergency Exits &amp; Assembly Points
          </h1>
          <p className="text-sm text-slate-600">
            Familiarize yourself with designated stairways, wheelchair-accessible ground exits, and outdoor muster points.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/hospital/3d-map">
            <Compass className="h-4 w-4" />
            Explore 3D Hospital Map
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4.5 w-4.5 text-emerald-700" />
            Critical Hospital Fire-Safety Rules
          </CardTitle>
          <CardDescription>Applies across Ground, First, Second, and Third Floors</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-amber-950">
            <p className="font-semibold">Do Not Use Ordinary Lifts</p>
            <p className="mt-1">Passenger elevators recall and lock automatically during fire alerts. Use marked stairwells or follow staff escort.</p>
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-sky-950">
            <p className="font-semibold">Wheelchair &amp; Bed Assistance</p>
            <p className="mt-1">Wait at the marked Fire-Rated Staircase Refuge Area on upper floors so trained clinical staff can coordinate transfer.</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-950">
            <p className="font-semibold">Outdoor Assembly Points</p>
            <p className="mt-1">Once outside, remain at South Lawn Plaza, West Courtyard, or East Ambulance Apron until cleared by safety officers.</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {exits.map((ex) => (
          <Card key={ex.exitId}>
            <CardContent className="space-y-2 p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <DoorOpen className="h-4 w-4 text-emerald-700" />
                  {ex.exitName}
                </span>
                <Badge variant={ex.availabilityStatus === 'available' ? 'success' : 'warning'}>
                  {ex.availabilityStatus}
                </Badge>
              </div>
              <p className="text-slate-600">{ex.location}</p>
              <p className="font-medium text-emerald-700">Muster Area: {ex.assemblyPointName}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
