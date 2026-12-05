import { Activity, Building2, Compass, ShieldCheck, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export function HospitalVisual() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900">CarePulse Command Overview</p>
            <p className="text-[11px] text-slate-500">Unified Hospital Ecosystem Preview</p>
          </div>
        </div>
        <Badge variant="success">Foundation Ready</Badge>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Patient Care</span>
            <Activity className="h-3.5 w-3.5 text-teal-700" />
          </div>
          <p className="mt-1.5 text-sm font-semibold text-slate-900">Respiratory Triage</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Early warning workflow</p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Crowd Flow</span>
            <Users className="h-3.5 w-3.5 text-sky-700" />
          </div>
          <p className="mt-1.5 text-sm font-semibold text-slate-900">Zone Density</p>
          <p className="mt-0.5 text-[11px] text-slate-500">OPD &amp; lobby telemetry</p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Wayfinding</span>
            <Compass className="h-3.5 w-3.5 text-teal-700" />
          </div>
          <p className="mt-1.5 text-sm font-semibold text-slate-900">3D Room Routing</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Department navigation</p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Safety Twin</span>
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
          </div>
          <p className="mt-1.5 text-sm font-semibold text-slate-900">Fire-Exit Routing</p>
          <p className="mt-0.5 text-[11px] text-slate-500">SFPE egress readiness</p>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-slate-200/80 bg-white p-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-700">Role-Synchronized Workspaces</span>
          <span className="font-semibold text-teal-700">3 Portals</span>
        </div>
        <div className="mt-2.5 space-y-2">
          {[
            { role: 'Patient / Visitor', detail: 'Appointments, room details & SOS', tone: 'bg-teal-600 w-full' },
            { role: 'Medical Staff', detail: 'Triage alerts, rounds & records', tone: 'bg-sky-600 w-5/6' },
            { role: 'Administrator', detail: 'Bed occupancy, zones & config', tone: 'bg-slate-700 w-4/5' },
          ].map((row) => (
            <div key={row.role} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-800">{row.role}</span>
                <span className="text-slate-500">{row.detail}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100">
                <div className={`h-1.5 rounded-full ${row.tone}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
