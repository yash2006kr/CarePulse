import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Compass, MapPin, QrCode, ShieldAlert, ShieldCheck } from 'lucide-react'
import { fetchPublicVisitorPass, submitVisitorCheckpoint } from '@/services/hospitalService'
import type { PublicVisitorPassPayload } from '@/types'
import { Logo } from '@/components/common/Logo'
import { LoadingState, SuccessBanner } from '@/components/common/StateViews'
import { Hospital3DCanvas } from '@/components/hospital3d/Hospital3DCanvas'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const CHECKPOINTS = [
  { id: 'cp-entrance', label: 'Main Entrance Kiosk (Ground Floor)', floorId: 'floor-0' },
  { id: 'cp-elev-g', label: 'Ground Floor Elevator Lobby', floorId: 'floor-0' },
  { id: 'cp-elev-2f', label: 'Second Floor Elevator Lobby', floorId: 'floor-2' },
  { id: 'cp-ward-2a', label: 'Ward 2A Nursing Reception (2nd Floor)', floorId: 'floor-2' },
]

export function VisitorNavigationPage() {
  const { token = '' } = useParams<{ token: string }>()

  const [pass, setPass] = useState<PublicVisitorPassPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedFloorId, setSelectedFloorId] = useState('floor-2')
  const [sharingEnabled, setSharingEnabled] = useState(true)
  const [selectedCheckpointId, setSelectedCheckpointId] = useState(CHECKPOINTS[0].id)
  const [cpFeedback, setCpFeedback] = useState<string | null>(null)
  const [cameraResetTick, setCameraResetTick] = useState(0)

  const loadPass = useCallback(async () => {
    try {
      const res = await fetchPublicVisitorPass(token)
      setPass(res)
      setSelectedFloorId(res.room.floorId)
      if (res.latestCheckpoint) {
        setSharingEnabled(res.latestCheckpoint.sharingStatus === 'active')
      }
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Visitor link is invalid or expired.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void loadPass()
  }, [loadPass])

  async function handleScanCheckpoint(nextSharing = sharingEnabled) {
    const cp = CHECKPOINTS.find((c) => c.id === selectedCheckpointId) || CHECKPOINTS[0]
    await submitVisitorCheckpoint(token, {
      checkpointId: cp.id,
      checkpointLabel: cp.label,
      floorId: cp.floorId,
      sharingStatus: nextSharing ? 'active' : 'paused',
    })
    setCpFeedback(
      nextSharing
        ? `Checkpoint "${cp.label}" shared with patient.`
        : 'Checkpoint sharing paused. Your location is not shared.',
    )
    await loadPass()
  }

  if (loading) return <LoadingState message="Loading visitor room finder..." />

  if (error || !pass) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <Card className="w-full max-w-md border-rose-200">
          <CardContent className="space-y-4 p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold text-slate-900">Visitor Link Unavailable</h1>
              <p className="text-sm text-slate-600">{error || 'This link has expired or been revoked.'}</p>
            </div>
            <Button asChild variant="outline" className="w-full">
              <Link to="/">Go to CarePulse Home</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <Logo subtitle={`${pass.hospitalName} · Visitor Wayfinding`} />
          <Badge variant="success">
            <ShieldCheck className="h-3 w-3" /> Authorised Room Pass
          </Badge>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
        <Card className="border-teal-200 bg-white">
          <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                {pass.authorizedPassLabel}
              </p>
              <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
                Destination: Room {pass.room.roomNumber} — {pass.room.roomName}
              </h1>
              <p className="text-xs text-slate-600">
                {pass.room.floorName} · {pass.room.departmentName} · Pass expires{' '}
                {new Date(pass.expiresAt).toLocaleString()}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {pass.layout.floors.map((f) => (
                <button
                  key={f.floorId}
                  type="button"
                  onClick={() => setSelectedFloorId(f.floorId)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    selectedFloorId === f.floorId
                      ? 'border-teal-600 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {f.floorName}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-[400px] min-w-0 w-full sm:h-[520px] lg:col-span-8">
            <Hospital3DCanvas
              floors={pass.layout.floors}
              rooms={pass.layout.rooms}
              selectedFloorId={selectedFloorId}
              isolateFloor={false}
              selectedRoomId={pass.room.roomId}
              highlightedRoomId={pass.room.roomId}
              selectedDepartmentId={null}
              normalRoute={pass.route.normalRoute}
              alternativeRoute={pass.route.alternativeRoute}
              showAlternativeRoute={true}
              cameraResetTick={cameraResetTick}
              zoomDeltaTick={{ tick: 0, dir: 'in' }}
              onSelectFloor={setSelectedFloorId}
              onSelectRoom={() => setCameraResetTick((t) => t + 1)}
            />
          </div>

          <div className="min-w-0 w-full space-y-4 lg:col-span-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Compass className="h-4.5 w-4.5 text-teal-700" />
                  Route from Main Entrance
                </CardTitle>
                <CardDescription>
                  Total distance: {pass.route.normalRoute.distanceMeters} m
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="space-y-2 text-xs">
                  {pass.route.normalRoute.directions.map((step) => (
                    <li
                      key={step.stepNumber}
                      className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                    >
                      <strong className="text-teal-700">{step.stepNumber}.</strong> {step.instruction}
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            {/* Privacy-conscious QR Checkpoint Check-in */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <QrCode className="h-4.5 w-4.5 text-sky-700" />
                  Arrival Checkpoint (Optional)
                </CardTitle>
                <CardDescription>
                  Scan a hospital wall QR checkpoint to let the patient know where you are. No continuous tracking or GPS.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {cpFeedback && <SuccessBanner message={cpFeedback} />}

                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="font-medium text-slate-800">Share my checkpoint with patient</span>
                  <input
                    type="checkbox"
                    checked={sharingEnabled}
                    onChange={(e) => {
                      const next = e.target.checked
                      setSharingEnabled(next)
                      void handleScanCheckpoint(next)
                    }}
                  />
                </label>

                <select
                  aria-label="Select hospital checkpoint"
                  value={selectedCheckpointId}
                  onChange={(e) => setSelectedCheckpointId(e.target.value)}
                  className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                >
                  {CHECKPOINTS.map((cp) => (
                    <option key={cp.id} value={cp.id}>
                      {cp.label}
                    </option>
                  ))}
                </select>

                <Button
                  type="button"
                  size="sm"
                  className="w-full"
                  disabled={!sharingEnabled}
                  onClick={() => void handleScanCheckpoint(true)}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Scan &amp; Update Location Checkpoint
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
