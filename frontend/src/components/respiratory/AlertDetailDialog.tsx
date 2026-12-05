import { useState } from 'react'
import { AlertTriangle, Check, CheckCircle2, MessageSquarePlus } from 'lucide-react'
import type { RespiratoryAlert } from '@/types'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Label } from '@/components/ui/input'

interface AlertDetailDialogProps {
  alert: RespiratoryAlert | null
  open: boolean
  onOpenChange: (open: boolean) => void
  canRespond: boolean
  onAcknowledge: (alertId: string, note?: string) => Promise<void>
  onAddNote: (alertId: string, note: string, markReviewed: boolean) => Promise<void>
}

export function AlertDetailDialog({
  alert,
  open,
  onOpenChange,
  canRespond,
  onAcknowledge,
  onAddNote,
}: AlertDetailDialogProps) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  if (!alert) return null

  async function handleAck() {
    if (!alert) return
    setBusy(true)
    try {
      await onAcknowledge(alert.id, note.trim() || undefined)
      setNote('')
    } finally {
      setBusy(false)
    }
  }

  async function handleNote(markReviewed: boolean) {
    if (!alert || !note.trim()) return
    setBusy(true)
    try {
      await onAddNote(alert.id, note.trim(), markReviewed)
      setNote('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-6">
            <StatusBadge status={alert.priority} />
            <StatusBadge status={alert.status} />
            <DialogTitle className="text-base">{alert.patientName} ({alert.patientCode})</DialogTitle>
          </div>
          <DialogDescription>
            Room {alert.roomNumber} · {alert.floor} · {alert.departmentName}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-3 space-y-4 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <p className="flex items-center gap-1.5 font-semibold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Triggering Reason
            </p>
            <p className="text-sm text-slate-800">{alert.triggeringReason}</p>
            <div className="grid gap-2 pt-2 sm:grid-cols-2">
              <div>
                <span className="text-slate-500">Recorded Value / Input: </span>
                <span className="font-semibold text-slate-900">{alert.recordedValue || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500">Generated: </span>
                <span className="font-medium text-slate-800">
                  {new Date(alert.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500">Configured Rule: </span>
                <span className="font-medium text-slate-800">{alert.configuredRule}</span>
              </div>
              {alert.acknowledgedAt && (
                <div className="sm:col-span-2 text-emerald-700">
                  Acknowledged by <strong>{alert.acknowledgedBy}</strong> at{' '}
                  {new Date(alert.acknowledgedAt).toLocaleString()}
                </div>
              )}
            </div>
          </div>

          {/* Audit / Response Notes */}
          <div className="space-y-2">
            <p className="font-semibold text-slate-800">Response &amp; Audit Notes</p>
            {alert.responseNotes.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-3 text-slate-500">
                No staff response notes recorded yet.
              </p>
            ) : (
              <div className="max-h-40 space-y-2 overflow-y-auto">
                {alert.responseNotes.map((item, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-900">
                        {item.author} ({item.role})
                      </span>
                      <span className="text-slate-400">
                        {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-700">{item.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {canRespond && (
            <div className="space-y-3 border-t border-slate-100 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="alert-note-input">Add Staff Response Note</Label>
                <Input
                  id="alert-note-input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Assessed patient at bedside, adjusted posture, monitoring..."
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                {alert.status === 'active' && (
                  <Button type="button" size="sm" disabled={busy} onClick={() => void handleAck()}>
                    <Check className="h-3.5 w-3.5" />
                    Acknowledge Alert
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy || !note.trim()}
                  onClick={() => void handleNote(false)}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  Add Note
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={busy || !note.trim()}
                  onClick={() => void handleNote(true)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  Save Note &amp; Mark Reviewed
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
