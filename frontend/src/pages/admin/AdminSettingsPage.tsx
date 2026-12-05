import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { DemoBanner } from '@/components/common/DemoBanner'
import { SuccessBanner } from '@/components/common/StateViews'

export function AdminSettingsPage() {
  const [hospitalName, setHospitalName] = useState('CarePulse Smart Medical Center')
  const [crowdThreshold, setCrowdThreshold] = useState('80')
  const [emergencyContact, setEmergencyContact] = useState('Command Desk Ext. 100')
  const [saved, setSaved] = useState(false)

  function handleSave(e: FormEvent) {
    e.preventDefault()
    setSaved(true)
  }

  return (
    <div className="space-y-6">
      <DemoBanner note="Hospital configuration parameters are staged in demo mode for Part 1." />

      {saved && <SuccessBanner message="Facility configuration updated in demo session." />}

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Hospital Configuration</CardTitle>
          <CardDescription>
            Configure facility metadata, crowd density thresholds, and alert escalation defaults.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="hosp-name">Facility Name</Label>
              <Input
                id="hosp-name"
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="crowd-thresh">Crowd Warning Threshold (%)</Label>
                <Input
                  id="crowd-thresh"
                  type="number"
                  min={50}
                  max={100}
                  value={crowdThreshold}
                  onChange={(e) => setCrowdThreshold(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emerg-ext">Emergency Command Extension</Label>
                <Input
                  id="emerg-ext"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit">Save Configuration</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
