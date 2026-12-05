import { Badge } from '@/components/ui/badge'

const TONE_MAP: Record<
  string,
  { label: string; variant: 'success' | 'warning' | 'destructive' | 'info' | 'secondary' | 'default' }
> = {
  normal: { label: 'Normal', variant: 'success' },
  available: { label: 'Available', variant: 'success' },
  scheduled: { label: 'Scheduled', variant: 'info' },
  completed: { label: 'Completed', variant: 'success' },
  low: { label: 'Low Density', variant: 'success' },
  acknowledged: { label: 'Acknowledged', variant: 'info' },
  reviewed: { label: 'Resolved', variant: 'success' },
  resolved: { label: 'Resolved', variant: 'success' },
  submitted: { label: 'Submitted', variant: 'warning' },
  busy: { label: 'Elevated Load', variant: 'warning' },
  attention: { label: 'Attention Required', variant: 'warning' },
  warning: { label: 'Warning', variant: 'warning' },
  stale: { label: 'Missing / Stale', variant: 'secondary' },
  moderate: { label: 'Moderate', variant: 'info' },
  medium: { label: 'Medium', variant: 'warning' },
  high: { label: 'High', variant: 'destructive' },
  in_consultation: { label: 'In Consultation', variant: 'info' },
  on_rounds: { label: 'On Rounds', variant: 'info' },
  checked_in: { label: 'Checked In', variant: 'default' },
  in_progress: { label: 'In Progress', variant: 'default' },
  critical: { label: 'High Priority', variant: 'destructive' },
  high_priority: { label: 'High Priority', variant: 'destructive' },
  congested: { label: 'Congested', variant: 'destructive' },
  active: { label: 'Active', variant: 'destructive' },
  cancelled: { label: 'Cancelled', variant: 'secondary' },
  admitted: { label: 'Admitted', variant: 'info' },
  observation: { label: 'Observation', variant: 'warning' },
  outpatient: { label: 'Outpatient', variant: 'secondary' },
  pending_verification: { label: 'Pending Verification', variant: 'warning' },
  verified: { label: 'Verified', variant: 'success' },
  rejected: { label: 'Verification Declined', variant: 'destructive' },
  placeholder: { label: 'Part 2 Module', variant: 'secondary' },
  planned: { label: 'Part 3 Planned', variant: 'secondary' },
  info: { label: 'Info', variant: 'info' },
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const entry = TONE_MAP[status] ?? { label: status, variant: 'secondary' as const }
  return <Badge variant={entry.variant}>{label || entry.label}</Badge>
}
