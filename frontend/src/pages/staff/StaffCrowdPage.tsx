import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, FileText, Lightbulb, MapPin, Users } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useSocket } from '@/context/SocketContext'
import {
  acknowledgeCrowdAlert,
  addCrowdAlertNote,
  fetchCrowdAlerts,
  fetchCrowdOccupancy,
  fetchCrowdRecommendations,
} from '@/services/crowdService'
import type { CrowdAlert, CrowdOccupancyResponse, CrowdRecommendation } from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews'
import { CrowdAlertDialog } from '@/components/crowd/CrowdAlertDialog'
import { FloorSchematic2D } from '@/components/crowd/FloorSchematic2D'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export function StaffCrowdPage() {
  const { token, user } = useAuth()
  const { connectionState, subscribe } = useSocket()

  const [data, setData] = useState<CrowdOccupancyResponse | null>(null)
  const [alerts, setAlerts] = useState<CrowdAlert[]>([])
  const [recommendations, setRecommendations] = useState<CrowdRecommendation[]>([])
  const [disclaimer, setDisclaimer] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedAlert, setSelectedAlert] = useState<CrowdAlert | null>(null)
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null)

  const loadAll = useCallback(async () => {
    if (!token) return
    try {
      const [occRes, alertsRes, recRes] = await Promise.all([
        fetchCrowdOccupancy(token),
        fetchCrowdAlerts(token),
        fetchCrowdRecommendations(token),
      ])
      setData(occRes)
      setAlerts(alertsRes.alerts)
      setRecommendations(recRes.recommendations)
      setDisclaimer(recRes.disclaimer)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load hospital crowd status.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  useEffect(() => {
    const unsubs = [
      subscribe('crowd:occupancy:update', () => void loadAll()),
      subscribe('crowd:alert:new', () => void loadAll()),
      subscribe('crowd:alert:updated', () => void loadAll()),
    ]
    return () => unsubs.forEach((u) => u())
  }, [subscribe, loadAll])

  useEffect(() => {
    if (connectionState === 'connected') return
    const timer = setInterval(() => void loadAll(), 5000)
    return () => clearInterval(timer)
  }, [connectionState, loadAll])

  async function handleAcknowledge(alertId: string, note?: string) {
    if (!token || !user) return
    const res = await acknowledgeCrowdAlert(token, alertId, { acknowledgedBy: user.name, note })
    setSelectedAlert(res.alert)
    await loadAll()
  }

  async function handleAddNote(alertId: string, note: string, markReviewed: boolean) {
    if (!token || !user) return
    const res = await addCrowdAlertNote(token, alertId, { author: user.name, note, markReviewed })
    setSelectedAlert(res.alert)
    await loadAll()
  }

  if (loading) return <LoadingState message="Loading crowd status & congestion guidance..." />
  if (error || !data) return <ErrorState message={error || 'Unable to load crowd status.'} onRetry={() => void loadAll()} />

  const { overview, zones, departmentBreakdown } = data
  const attentionZones = zones.filter((z) => z.crowdStatus !== 'low')

  return (
    <div className="space-y-6">
      <DemoBanner note="Staff crowd view provides occupancy awareness and alternative counter suggestions. Camera setup and threshold configuration are restricted to Administrators." />

      <div className="space-y-1 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
          Medical Staff · Hospital Crowd Monitoring
        </p>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Live Crowd Status &amp; Congestion Guidance
        </h1>
        <p className="text-sm text-slate-600">
          Monitor waiting hall congestion, review alerts, and check alternative waiting areas.
        </p>
      </div>

      {/* Overview KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Monitored Zones" value={overview.totalZones} subtitle="Across 3 hospital floors" icon={MapPin} tone="teal" />
        <StatCard title="People Detected" value={overview.totalPeopleDetected} subtitle="Facility-wide occupancy" icon={Users} tone="default" />
        <StatCard
          title="Areas Requiring Attention"
          value={attentionZones.length}
          subtitle="Medium or High occupancy"
          icon={AlertTriangle}
          tone={attentionZones.length > 0 ? 'warning' : 'success'}
        />
        <StatCard
          title="Active Congestion Alerts"
          value={overview.activeAlerts}
          subtitle="Needs staff review"
          icon={AlertTriangle}
          tone={overview.activeAlerts > 0 ? 'danger' : 'success'}
        />
      </div>

      {/* Congestion Alerts & Recommendations */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4.5 w-4.5 text-rose-600" />
              Recent Congestion Alerts
            </CardTitle>
            <CardDescription>Open an alert to view zone details, add a note, or mark reviewed.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {alerts.length === 0 ? (
              <EmptyState title="No active congestion alerts" />
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        status={alert.priority === 'high' ? 'high_priority' : alert.priority === 'medium' ? 'attention' : 'resolved'}
                        label={alert.priority.toUpperCase()}
                      />
                      <StatusBadge status={alert.status} />
                      <span className="font-semibold text-slate-900">{alert.zoneName}</span>
                    </div>
                    <p className="text-slate-700">{alert.triggeringReason}</p>
                    <p className="text-[11px] text-slate-500">
                      {alert.floor} · {alert.department}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button type="button" size="sm" variant="outline" onClick={() => setSelectedAlert(alert)}>
                      <FileText className="h-3.5 w-3.5" />
                      Review
                    </Button>
                    {alert.status === 'active' && (
                      <Button type="button" size="sm" onClick={() => void handleAcknowledge(alert.id)}>
                        <Check className="h-3.5 w-3.5" />
                        Ack
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lightbulb className="h-4.5 w-4.5 text-amber-600" />
              Suggested Alternative Waiting Areas &amp; Counters
            </CardTitle>
            <CardDescription>{disclaimer}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recommendations.length === 0 ? (
              <EmptyState
                title="All hospital areas flowing normally"
                description="Alternative counter suggestions appear automatically when any zone enters medium or high occupancy."
              />
            ) : (
              recommendations.map((rec) => (
                <div key={rec.id} className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {rec.zoneName} · {rec.floor}
                    </span>
                    <StatusBadge status={rec.severity} label={rec.severity.toUpperCase()} />
                  </div>
                  <p className="text-slate-800">{rec.suggestedAction}</p>
                  <p className="text-[11px] text-slate-600">
                    <strong>Suggested Alternative:</strong> {rec.alternativeZone}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    <strong>Why generated:</strong> {rec.reason}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* 2D Floor Schematic (Read-only for staff) */}
      <FloorSchematic2D
        zones={zones}
        selectedZoneId={selectedZoneId}
        onSelectZone={(z) => setSelectedZoneId(z.zoneId)}
      />

      {/* Department-wise Crowd Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Department-Wise Crowd Status</CardTitle>
          <CardDescription>Live occupancy breakdown across hospital departments</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead className="text-right">Zones</TableHead>
                <TableHead className="text-right">People</TableHead>
                <TableHead className="text-right">Capacity</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {departmentBreakdown.map((d) => {
                const pct = Math.round((d.people / Math.max(1, d.capacity)) * 100)
                return (
                  <TableRow key={d.department}>
                    <TableCell className="font-semibold text-slate-900">{d.department}</TableCell>
                    <TableCell className="text-right">{d.zones}</TableCell>
                    <TableCell className="text-right font-semibold">{d.people}</TableCell>
                    <TableCell className="text-right">{d.capacity}</TableCell>
                    <TableCell>
                      <Badge variant={pct >= 85 ? 'destructive' : pct >= 60 ? 'warning' : 'success'}>
                        {pct}% occupied
                      </Badge>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <CrowdAlertDialog
        alert={selectedAlert}
        open={Boolean(selectedAlert)}
        onOpenChange={(open) => !open && setSelectedAlert(null)}
        onAcknowledge={handleAcknowledge}
        onAddNote={handleAddNote}
      />
    </div>
  )
}
