import { useState, type FormEvent } from 'react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { DemoBanner } from '@/components/common/DemoBanner'
import { SuccessBanner } from '@/components/common/StateViews'

export function PatientSettingsPage() {
  const { user } = useAuth()
  const [phone, setPhone] = useState('+91 98000 11204')
  const [emergencyContact, setEmergencyContact] = useState('Kavya Sharma (+91 98000 11299)')
  const [language, setLanguage] = useState('English')
  const [saved, setSaved] = useState(false)

  function handleSave(e: FormEvent) {
    e.preventDefault()
    setSaved(true)
  }

  return (
    <div className="space-y-6">
      <DemoBanner note="Profile preferences are previewed locally for Part 1." />

      {saved && <SuccessBanner message="Account preferences updated in demo session." />}

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Profile &amp; Account Settings</CardTitle>
          <CardDescription>
            Manage your contact information, emergency contact, and notification preferences.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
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
                onChange={(e) => setLanguage(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Kannada">Kannada</option>
              </select>
            </div>

            <Button type="submit">Save Preferences</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
