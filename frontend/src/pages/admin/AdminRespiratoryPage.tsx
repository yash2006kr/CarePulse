import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Activity, AlertTriangle, Building2, CheckCircle2, Settings2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useSocket } from '@/context/SocketContext'
import {
  fetchAdminRespiratoryOverview,
  updatePatientMonitoringProfile,
} from '@/services/respiratoryService'
import type { AdminRespiratoryOverviewResponse } from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ErrorState, LoadingState, SuccessBanner } from '@/components/common/StateViews'
import { SimulationControlPanel } from '@/components/respiratory/SimulationControlPanel'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export function AdminRespiratoryPage() {
  const { token } = useAuth()
  const { subscribe } = useSocket()

  const [overview, setOverview] = useState<AdminRespiratoryOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [editPatientId, setEditPatientId] = useState('pat-1')
  const [spo2Attn, setSpo2Attn] = useState('94')
  const [spo2High, setSpo2High] = useState('90')
  const [rrAttn, setRrAttn] = useState('22')
  const [rrHigh, setRrHigh] = useState('28')
  const [pefBaseline, setPefBaseline] = useState('460')
  const [ruleSaved, setRuleSaved] = useState<string | null>(null)

  const loadOverview = useCallback(async () => {
    if (!token) return
    try {
      const res = await fetchAdminRespiratoryOverview(token)
      setOverview(res)
      const selected = res.profilesSummary.find((p) => p.patientId === editPatientId) || res.profilesSummary[0]
      if (selected) {
        setSpo2Attn(String(selected.configuredMonitoringRules.spo2AttentionBelow))
        setSpo2High(String(selected.configuredMonitoringRules.spo2HighPriorityBelow))
        setRrAttn(String(selected.configuredMonitoringRules.rrAttentionAbove))
        setRrHigh(String(selected.configuredMonitoringRules.rrHighPriorityAbove))
        setPefBaseline(selected.referenceValues.pefBaselineLpm ? String(selected.referenceValues.pefBaselineLpm) : '')
      }
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load respiratory administration overview.')
    } finally {
      setLoading(false)
    }
  }, [token, editPatientId])

  useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  useEffect(() => {
    const unsubs = [
      subscribe('respiratory:alert:new', () => void loadOverview()),
      subscribe('respiratory:sos:new', () => void loadOverview()),
      subscribe('respiratory:alert:updated', () => void loadOverview()),
      subscribe('respiratory:simulation:status', () => void loadOverview()),
    ]
    return () => unsubs.forEach((u) => u())
  }, [subscribe, loadOverview])

  async function handleSaveRules(e: FormEvent) {
    e.preventDefault()
    if (!token) return
    setRuleSaved(null)
    await updatePatientMonitoringProfile(token, editPatientId, {
      configuredMonitoringRules: {
        spo2AttentionBelow: Number(spo2Attn),
        spo2HighPriorityBelow: Number(spo2High),
        rrAttentionAbove: Number(rrAttn),
        rrHighPriorityAbove: Number(rrHigh),
      },
      referenceValues: {
        pefBaselineLpm: pefBaseline.trim() ? Number(pefBaseline) : null,
        configuredBy: 'Hospital Admin (Demo Profile)',
      },
    })
    setRuleSaved(`Updated demo monitoring rules for ${editPatientId}.`)
    await loadOverview()
  }

  if (loading) return <LoadingState message="Loading respiratory administration overview..." />
  if (error || !overview) return <ErrorState message={error || 'Unable to load overview.'} onRetry={() => void loadOverview()} />

  return (
    <div className="space-y-6">
      <DemoBanner note="Administrator view shows aggregate department statistics, anonymized patient codes, and configurable demo alert profiles." />

      <div className="space-y-1 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
          Hospital Administration · Respiratory System Governance
        </p>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Respiratory Monitoring &amp; Demo Alert Rules
        </h1>
        <p className="text-sm text-slate-600">
          Track facility-wide enrollment, alert status distribution, and configure demo monitoring limits.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Enrolled Patients"
          value={overview.enrolledPatients}
          subtitle="Active monitoring profiles"
          icon={Activity}
          tone="teal"
        />
        <StatCard
          title="Active Alerts"
          value={overview.activeAlertsCount}
          subtitle="Unacknowledged escalations"
          icon={AlertTriangle}
          tone={overview.activeAlertsCount > 0 ? 'danger' : 'success'}
        />
        <StatCard
          title="Acknowledged"
          value={overview.statusDistribution.acknowledged}
          subtitle="Nurse response started"
          icon={CheckCircle2}
          tone="teal"
        />
        <StatCard
          title="Reviewed"
          value={overview.statusDistribution.reviewed}
          subtitle="Completed clinical notes"
          icon={Building2}
          tone="success"
        />
      </div>

      {/* Department-wise Overview & Recent Alert Activity */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Department-Wise Monitoring Overview</CardTitle>
            <CardDescription>Enrolled patients and current priority counts</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Department</TableHead>
                  <TableHead>Enrolled</TableHead>
                  <TableHead>Attention</TableHead>
                  <TableHead>High Priority</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overview.departmentOverview.map((d) => (
                  <TableRow key={d.departmentId}>
                    <TableCell className="font-medium text-slate-900">{d.departmentName}</TableCell>
                    <TableCell>{d.enrolledPatients}</TableCell>
                    <TableCell>{d.attentionCount}</TableCell>
                    <TableCell className="font-semibold text-rose-700">{d.highPriorityCount}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Recent Alert Activity (Role-Scoped)</CardTitle>
            <CardDescription>Patient codes &amp; room locations without exposing sensitive notes</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {overview.recentAlertActivity.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {item.patientCode} · Room {item.roomNumber}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {item.departmentName} · {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <StatusBadge status={item.priority} />
                  <StatusBadge status={item.status} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Demo Monitoring Profile Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings2 className="h-4.5 w-4.5 text-teal-700" />
            Manage Demo Monitoring Profiles &amp; Alert Rules
          </CardTitle>
          <CardDescription>
            Thresholds below belong to clearly labelled demo profiles and are adjustable per patient.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {ruleSaved && <SuccessBanner message={ruleSaved} />}

          <form onSubmit={(e) => void handleSaveRules(e)} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 items-end">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="rule-patient">Patient Profile</Label>
              <select
                id="rule-patient"
                value={editPatientId}
                onChange={(e) => setEditPatientId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
              >
                {overview.profilesSummary.map((p) => (
                  <option key={p.patientId} value={p.patientId}>
                    {p.patientCode} · Room {p.roomNumber} ({p.departmentName})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="spo2-attn">SpO₂ Attn &lt;</Label>
              <Input id="spo2-attn" type="number" value={spo2Attn} onChange={(e) => setSpo2Attn(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="spo2-high">SpO₂ High &lt;</Label>
              <Input id="spo2-high" type="number" value={spo2High} onChange={(e) => setSpo2High(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rr-attn">RR Attn &gt;</Label>
              <Input id="rr-attn" type="number" value={rrAttn} onChange={(e) => setRrAttn(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pef-base">PEF Ref (L/min)</Label>
              <Input
                id="pef-base"
                type="number"
                placeholder="Optional"
                value={pefBaseline}
                onChange={(e) => setPefBaseline(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-6 flex items-center justify-between pt-1">
              <p className="text-xs text-slate-500">
                High-Priority RR rule currently set to &gt; {rrHigh}/min.
              </p>
              <Button type="submit">Save Demo Monitoring Rules</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <SimulationControlPanel onActionComplete={() => void loadOverview()} />
    </div>
  )
}
