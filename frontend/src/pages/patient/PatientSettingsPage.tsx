import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useNotifications } from '@/context/NotificationContext'
import { fetchPatientPreferences, updatePatientPreferences } from '@/services/notificationService'
import { localizeNotificationText, type AlertLanguage } from '@/utils/alertTranslations'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { ErrorState, LoadingState, SuccessBanner } from '@/components/common/StateViews'

export function PatientSettingsPage() {
  const { user, token } = useAuth()
  const { setPreferredAlertLanguage } = useNotifications()

  const [phone, setPhone] = useState('+91 98000 11204')
  const [emergencyContact, setEmergencyContact] = useState('Kavya Sharma (+91 98000 11299)')
  const [language, setLanguage] = useState<AlertLanguage>('English')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    let active = true
    setLoading(true)
    fetchPatientPreferences(token)
      .then((res) => {
        if (!active) return
        setPhone(res.preferences.phone)
        setEmergencyContact(res.preferences.emergencyContact)
        setLanguage(res.preferences.preferredAlertLanguage)
        setPreferredAlertLanguage(res.preferences.preferredAlertLanguage)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unable to load settings.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token, setPreferredAlertLanguage])

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!token) return
    setSaving(true)
    setError(null)
    setSavedMessage(null)
    try {
      const res = await updatePatientPreferences(token, {
        phone,
        emergencyContact,
        preferredAlertLanguage: language,
      })
      setLanguage(res.preferences.preferredAlertLanguage)
      setPreferredAlertLanguage(res.preferences.preferredAlertLanguage)
      setSavedMessage(
        `Preferences saved. Alerts & notifications now use ${res.preferences.preferredAlertLanguage}.`,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save preferences.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState message="Loading profile preferences..." />

  const preview = localizeNotificationText(
    'CRITICAL RESPIRATORY ALERT — AUTOMATICALLY GENERATED',
    'SpO₂ 89% · HR 126 bpm · RR 29/min',
    language,
  )

  return (
    <div className="space-y-5">
      {error && <ErrorState message={error} />}
      {savedMessage && <SuccessBanner message={savedMessage} />}

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Profile &amp; Account Settings</CardTitle>
          <CardDescription>
            Manage your contact information, emergency contact, and alert language preference.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input value={user?.name || ''} disabled />
              </div>
              <div className="space-y-1.5">
                <Label>Patient ID</Label>
                <Input value={user?.userCode || ''} disabled />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pt-phone">Mobile Number</Label>
              <Input id="pt-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pt-emergency">Emergency Contact</Label>
              <Input
                id="pt-emergency"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pt-lang">Preferred Alert Language</Label>
              <select
                id="pt-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as AlertLanguage)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi (हिन्दी)</option>
                <option value="Kannada">Kannada (ಕನ್ನಡ)</option>
              </select>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Alert Preview ({language})
              </p>
              <p className="text-xs font-semibold text-rose-700">{preview.title}</p>
              <p className="text-xs text-slate-600">{preview.description}</p>
            </div>

            <Button type="submit" disabled={saving}>
              {saving ? 'Saving Preferences...' : 'Save Preferences'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
