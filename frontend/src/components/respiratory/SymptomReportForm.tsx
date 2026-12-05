import { useState, type FormEvent } from 'react'
import { ShieldAlert, Stethoscope } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/input'
import { SuccessBanner } from '@/components/common/StateViews'
import { cn } from '@/utils/cn'

const SYMPTOM_OPTIONS = [
  'Difficulty breathing',
  'Wheezing',
  'Chest tightness',
  'Persistent coughing',
  'Other',
]

interface SymptomReportFormProps {
  onSubmitReport: (payload: {
    symptoms: string[]
    reportedSeverity: 'mild' | 'moderate' | 'severe'
    notes: string
    isSos: boolean
  }) => Promise<void>
}

export function SymptomReportForm({ onSubmitReport }: SymptomReportFormProps) {
  const [selected, setSelected] = useState<string[]>([])
  const [severity, setSeverity] = useState<'mild' | 'moderate' | 'severe'>('moderate')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  function toggleSymptom(item: string) {
    setSelected((prev) => (prev.includes(item) ? prev.filter((s) => s !== item) : [...prev, item]))
  }

  async function handleSubmit(e: FormEvent, isSos = false) {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (!isSos && selected.length === 0 && !notes.trim()) {
      setError('Please select at least one symptom or describe what you are feeling.')
      return
    }

    setBusy(true)
    try {
      await onSubmitReport({
        symptoms: selected.length ? selected : isSos ? ['Difficulty breathing'] : [],
        reportedSeverity: isSos ? 'severe' : severity,
        notes: notes.trim(),
        isSos,
      })
      setSuccess(
        isSos
          ? 'SOS assistance alert sent immediately to medical staff with your room details.'
          : 'Your symptom report has been shared with your medical care team.',
      )
      setSelected([])
      setNotes('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Stethoscope className="h-4.5 w-4.5 text-teal-700" />
              Report Breathing Difficulty
            </CardTitle>
            <CardDescription>
              Tell your nurse or doctor how you feel — works immediately without sensor dependency.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={(e) => void handleSubmit(e, true)}
          >
            <ShieldAlert className="h-4 w-4" />
            SOS / Request Immediate Assistance
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {success && (
          <div className="mb-4">
            <SuccessBanner message={success} />
          </div>
        )}
        {error && <p className="mb-3 text-xs font-medium text-rose-600">{error}</p>}

        <form onSubmit={(e) => void handleSubmit(e, false)} className="space-y-4">
          <div className="space-y-2">
            <Label>Select Symptoms</Label>
            <div className="flex flex-wrap gap-2">
              {SYMPTOM_OPTIONS.map((item) => {
                const active = selected.includes(item)
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleSymptom(item)}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                    )}
                  >
                    {item}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Severity (as you feel right now)</Label>
            <div className="grid grid-cols-3 gap-2 max-w-md">
              {(['mild', 'moderate', 'severe'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSeverity(lvl)}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-xs font-semibold capitalize transition-colors cursor-pointer',
                    severity === lvl
                      ? lvl === 'severe'
                        ? 'border-rose-500 bg-rose-50 text-rose-800'
                        : lvl === 'moderate'
                          ? 'border-amber-500 bg-amber-50 text-amber-800'
                          : 'border-teal-600 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                  )}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="symptom-notes">Optional Notes</Label>
            <textarea
              id="symptom-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Feeling short of breath after walking to the corridor..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            />
          </div>

          <Button type="submit" disabled={busy}>
            Submit Symptom Report
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
