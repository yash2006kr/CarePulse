import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Camera,
  Check,
  Eye,
  FileText,
  Lightbulb,
  MapPin,
  Play,
  Plus,
  SlidersHorizontal,
  Square,
  Trash2,
  Upload,
  Users,
  Video,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useSocket } from '@/context/SocketContext'
import {
  acknowledgeCrowdAlert,
  addCrowdAlertNote,
  analyzeBrowserWebcamFrame,
  createCrowdCamera,
  createCrowdZone,
  deleteCrowdCamera,
  fetchCrowdAlerts,
  fetchCrowdOccupancy,
  fetchCrowdRecommendations,
  fetchProcessingStatus,
  fetchZoneDetail,
  simulateCrowdStep,
  startVideoProcessing,
  stopVideoProcessing,
  updateProcessingOptions,
  updateCrowdZone,
} from '@/services/crowdService'
import type {
  CameraSource,
  CrowdAlert,
  CrowdOccupancyResponse,
  CrowdRecommendation,
  CrowdSnapshot,
  CrowdZoneDetail,
  RegionPoint,
} from '@/types'
import { DemoBanner } from '@/components/common/DemoBanner'
import { StatCard } from '@/components/common/StatCard'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState, ErrorState, LoadingState, SuccessBanner } from '@/components/common/StateViews'
import { CrowdAlertDialog } from '@/components/crowd/CrowdAlertDialog'
import { CrowdAnalysisCharts } from '@/components/crowd/CrowdAnalysisCharts'
import { FloorSchematic2D } from '@/components/crowd/FloorSchematic2D'
import { RoiEditorCanvas } from '@/components/crowd/RoiEditorCanvas'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Label } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const SOURCE_BADGE: Record<string, { label: string; variant: 'info' | 'default' | 'secondary' | 'warning' }> = {
  demo_video: { label: 'DEMO VIDEO', variant: 'info' },
  webcam: { label: 'WEBCAM', variant: 'default' },
  simulated: { label: 'SIMULATED', variant: 'secondary' },
  rtsp_planned: { label: 'RTSP PLANNED', variant: 'warning' },
}

export function AdminCrowdPage() {
  const { token, user } = useAuth()
  const { connectionState, subscribe } = useSocket()

  const [data, setData] = useState<CrowdOccupancyResponse | null>(null)
  const [alerts, setAlerts] = useState<CrowdAlert[]>([])
  const [recommendations, setRecommendations] = useState<CrowdRecommendation[]>([])
  const [recDisclaimer, setRecDisclaimer] = useState('')
  const [visionOnline, setVisionOnline] = useState<boolean>(true)
  const [visionBackend, setVisionBackend] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Video & ROI processing state
  const [selectedCameraId, setSelectedCameraId] = useState('CAM-GRD-REG')
  const [selectedZoneId, setSelectedZoneId] = useState('zone-registration')
  const [inputMode, setInputMode] = useState<'demo_video' | 'webcam_browser' | 'webcam_server'>('demo_video')
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [showBoxes, setShowBoxes] = useState(true)
  const [showLabels, setShowLabels] = useState(true)
  const [frameStride, setFrameStride] = useState('4')
  const [processingActive, setProcessingActive] = useState(false)
  const [processingError, setProcessingError] = useState<string | null>(null)
  const [processingSuccess, setProcessingSuccess] = useState<string | null>(null)
  const [streamTick, setStreamTick] = useState(0)

  // Browser webcam capture refs
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const browserStreamRef = useRef<MediaStream | null>(null)
  const browserLoopRef = useRef<number | null>(null)
  const [browserAnnotatedSrc, setBrowserAnnotatedSrc] = useState<string | null>(null)

  // ROI & Zone inspection
  const [roiPoints, setRoiPoints] = useState<RegionPoint[]>([])
  const [roiSaving, setRoiSaving] = useState(false)
  const [inspectedZone, setInspectedZone] = useState<{
    zone: CrowdZoneDetail
    camera: CameraSource | null
    history: CrowdSnapshot[]
  } | null>(null)

  // Modals
  const [selectedAlert, setSelectedAlert] = useState<CrowdAlert | null>(null)
  const [zoneEditOpen, setZoneEditOpen] = useState(false)
  const [zoneForm, setZoneForm] = useState({
    mode: 'edit' as 'create' | 'edit',
    zoneId: '',
    zoneName: '',
    department: 'General Medicine & OPD',
    floor: 'Ground Floor',
    cameraId: 'CAM-GRD-REG',
    capacity: '20',
    warningThreshold: '60',
    highThreshold: '85',
  })

  const [camModalOpen, setCamModalOpen] = useState(false)
  const [camForm, setCamForm] = useState({
    cameraId: '',
    cameraName: '',
    departmentName: 'General Medicine & OPD',
    floor: 'Ground Floor',
    sourceType: 'demo_video',
    rtspUrlPlaceholder: '',
  })

  const loadAll = useCallback(async () => {
    if (!token) return
    try {
      const [occRes, alertsRes, recRes, procRes] = await Promise.all([
        fetchCrowdOccupancy(token),
        fetchCrowdAlerts(token),
        fetchCrowdRecommendations(token),
        fetchProcessingStatus(token),
      ])
      setData(occRes)
      setAlerts(alertsRes.alerts)
      setRecommendations(recRes.recommendations)
      setRecDisclaimer(recRes.disclaimer)
      setVisionOnline(procRes.visionOnline)
      if (procRes.modelBackend) setVisionBackend(procRes.modelBackend)

      const activeZone = occRes.zones.find((z) => z.zoneId === selectedZoneId) || occRes.zones[0]
      if (activeZone && roiPoints.length === 0) {
        setRoiPoints(activeZone.regionCoordinates || [])
      }
      const sess = procRes.sessions?.[selectedCameraId]
      if (sess?.running) setProcessingActive(true)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load crowd management workspace.')
    } finally {
      setLoading(false)
    }
  }, [token, selectedZoneId, selectedCameraId, roiPoints.length])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  // Real-time Socket.IO updates
  useEffect(() => {
    const unsubs = [
      subscribe('crowd:occupancy:update', () => void loadAll()),
      subscribe('crowd:alert:new', () => void loadAll()),
      subscribe('crowd:alert:updated', () => void loadAll()),
      subscribe('crowd:camera:status', () => void loadAll()),
    ]
    return () => unsubs.forEach((u) => u())
  }, [subscribe, loadAll])

  // Polling fallback when Socket.IO is reconnecting or processing is active
  useEffect(() => {
    if (connectionState === 'connected' && !processingActive) return
    const timer = setInterval(() => void loadAll(), 3500)
    return () => clearInterval(timer)
  }, [connectionState, processingActive, loadAll])

  const stopBrowserWebcam = useCallback(() => {
    if (browserLoopRef.current) {
      window.clearInterval(browserLoopRef.current)
      browserLoopRef.current = null
    }
    if (browserStreamRef.current) {
      browserStreamRef.current.getTracks().forEach((t) => t.stop())
      browserStreamRef.current = null
    }
    setBrowserAnnotatedSrc(null)
  }, [])

  useEffect(() => () => stopBrowserWebcam(), [stopBrowserWebcam])

  async function handleInspectZone(zone: CrowdZoneDetail) {
    if (!token) return
    setSelectedZoneId(zone.zoneId)
    if (zone.cameraId) setSelectedCameraId(zone.cameraId)
    setRoiPoints(zone.regionCoordinates || [])
    const detail = await fetchZoneDetail(token, zone.zoneId)
    setInspectedZone(detail)
  }

  async function handleStartProcessing() {
    if (!token) return
    setProcessingError(null)
    setProcessingSuccess(null)

    if (inputMode === 'webcam_browser') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360 } })
        browserStreamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }
        setProcessingActive(true)
        setProcessingSuccess('Local browser webcam active — streaming frames to OpenCV detector.')

        const canvas = document.createElement('canvas')
        canvas.width = 640
        canvas.height = 360
        browserLoopRef.current = window.setInterval(async () => {
          if (!videoRef.current || !token) return
          const ctx = canvas.getContext('2d')
          if (!ctx) return
          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height)
          canvas.toBlob(
            async (blob) => {
              if (!blob) return
              const fd = new FormData()
              fd.append('frame', blob, 'webcam.jpg')
              fd.append('cameraId', selectedCameraId)
              fd.append('zoneId', selectedZoneId)
              fd.append('showBoxes', String(showBoxes))
              fd.append('showLabels', String(showLabels))
              try {
                const res = await analyzeBrowserWebcamFrame(token, fd)
                if (res.annotatedImageBase64) setBrowserAnnotatedSrc(res.annotatedImageBase64)
              } catch {
                // Keep loop resilient across transient frames
              }
            },
            'image/jpeg',
            0.78,
          )
        }, 900)
      } catch (err) {
        setProcessingError(
          err instanceof Error ? err.message : 'Unable to access browser webcam. Check permissions.',
        )
      }
      return
    }

    const fd = new FormData()
    fd.append('cameraId', selectedCameraId)
    fd.append('zoneId', selectedZoneId)
    fd.append('sourceType', inputMode === 'demo_video' ? 'demo_video' : 'webcam')
    fd.append('frameStride', frameStride)
    fd.append('showBoxes', String(showBoxes))
    fd.append('showLabels', String(showLabels))
    if (inputMode === 'demo_video') {
      if (!videoFile) {
        setProcessingError('Please choose a recorded CCTV video file (.mp4, .avi, .mov) first.')
        return
      }
      fd.append('file', videoFile)
    }

    try {
      const res = await startVideoProcessing(token, fd)
      setProcessingActive(true)
      setStreamTick((t) => t + 1)
      setProcessingSuccess(
        `OpenCV processing started (${res.modelBackend || 'Person Detector'}) for zone ${selectedZoneId}.`,
      )
      await loadAll()
    } catch (err) {
      setProcessingError(err instanceof Error ? err.message : 'Unable to start video processing.')
    }
  }

  async function handleStopProcessing() {
    stopBrowserWebcam()
    if (!token) return
    try {
      await stopVideoProcessing(token, selectedCameraId)
      setProcessingActive(false)
      setProcessingSuccess('Video processing stopped cleanly and temporary video buffer cleared.')
      await loadAll()
    } catch (err) {
      setProcessingError(err instanceof Error ? err.message : 'Unable to stop processing.')
    }
  }

  async function handleToggleOverlay(nextBoxes: boolean, nextLabels: boolean) {
    setShowBoxes(nextBoxes)
    setShowLabels(nextLabels)
    if (!token || !processingActive) return
    await updateProcessingOptions(token, {
      cameraId: selectedCameraId,
      showBoxes: nextBoxes,
      showLabels: nextLabels,
    }).catch(() => {})
  }

  async function handleSaveRoi() {
    if (!token) return
    setRoiSaving(true)
    try {
      await updateCrowdZone(token, selectedZoneId, { regionCoordinates: roiPoints })
      if (processingActive) {
        await updateProcessingOptions(token, { cameraId: selectedCameraId, roiPoints }).catch(() => {})
      }
      setProcessingSuccess(`Saved ${roiPoints.length}-point ROI polygon for ${selectedZoneId}.`)
      await loadAll()
    } finally {
      setRoiSaving(false)
    }
  }

  async function handleSaveZone(e: FormEvent) {
    e.preventDefault()
    if (!token) return
    const payload = {
      zoneId: zoneForm.zoneId.trim(),
      zoneName: zoneForm.zoneName.trim(),
      department: zoneForm.department.trim(),
      floor: zoneForm.floor,
      cameraId: zoneForm.cameraId,
      capacity: Number(zoneForm.capacity),
      warningThreshold: Number(zoneForm.warningThreshold) / 100,
      highThreshold: Number(zoneForm.highThreshold) / 100,
    }
    if (zoneForm.mode === 'create') {
      await createCrowdZone(token, payload)
    } else {
      await updateCrowdZone(token, zoneForm.zoneId, payload)
    }
    setZoneEditOpen(false)
    await loadAll()
  }

  async function handleSaveCamera(e: FormEvent) {
    e.preventDefault()
    if (!token) return
    await createCrowdCamera(token, {
      cameraId: camForm.cameraId.trim(),
      cameraName: camForm.cameraName.trim(),
      departmentName: camForm.departmentName,
      floor: camForm.floor,
      sourceType: camForm.sourceType as CameraSource['sourceType'],
      rtspUrlPlaceholder: camForm.rtspUrlPlaceholder,
      zoneIds: [selectedZoneId],
    })
    setCamModalOpen(false)
    setCamForm({
      cameraId: '',
      cameraName: '',
      departmentName: 'General Medicine & OPD',
      floor: 'Ground Floor',
      sourceType: 'demo_video',
      rtspUrlPlaceholder: '',
    })
    await loadAll()
  }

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

  if (loading) return <LoadingState message="Loading crowd detection & congestion command..." />
  if (error || !data) return <ErrorState message={error || 'Unable to load crowd data.'} onRetry={() => void loadAll()} />

  const { overview, zones, cameras, departmentBreakdown, statusDistribution } = data
  const currentZone = zones.find((z) => z.zoneId === selectedZoneId) || zones[0]
  const currentCam = cameras.find((c) => c.cameraId === selectedCameraId) || cameras[0]
  const streamUrl =
    processingActive && inputMode !== 'webcam_browser' && token
      ? `/api/crowd/processing/stream/${encodeURIComponent(selectedCameraId)}?token=${encodeURIComponent(token)}&t=${streamTick}`
      : null

  return (
    <div className="space-y-6">
      <DemoBanner note="Prototype occupancy indicator only (not a certified crowd-safety assessment). Live CV feeds are marked DEMO VIDEO / WEBCAM; unattached zones are marked SIMULATED." />

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Hospital Administration · OpenCV Crowd Management
            </span>
            <Badge variant={visionOnline ? 'success' : 'warning'}>
              {visionOnline ? 'OpenCV Vision Online' : 'Vision Service Offline'}
            </Badge>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Crowd Detection &amp; Hospital Congestion Management
          </h1>
          <p className="text-xs text-slate-500">
            Privacy-first person counting only (temporary tracking IDs; no facial recognition or biometric storage).
            {visionBackend ? ` Model: ${visionBackend}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setZoneForm({
                mode: 'create',
                zoneId: `zone-custom-${Date.now().toString().slice(-4)}`,
                zoneName: '',
                department: 'General Medicine & OPD',
                floor: 'Ground Floor',
                cameraId: selectedCameraId,
                capacity: '20',
                warningThreshold: '60',
                highThreshold: '85',
              })
              setZoneEditOpen(true)
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Zone
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setCamModalOpen(true)}>
            <Camera className="h-3.5 w-3.5" />
            Add Camera
          </Button>
        </div>
      </div>

      {/* Overview Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard title="Active Cameras" value={overview.activeCameras} subtitle={`${cameras.length} configured`} icon={Camera} tone="teal" />
        <StatCard title="Monitored Zones" value={overview.totalZones} subtitle="Across 3 floors" icon={MapPin} tone="teal" />
        <StatCard title="People Detected" value={overview.totalPeopleDetected} subtitle="Total across zones" icon={Users} tone="default" />
        <StatCard
          title="High Congestion"
          value={overview.highCongestionZones}
          subtitle="Zones above high limit"
          icon={AlertTriangle}
          tone={overview.highCongestionZones > 0 ? 'danger' : 'success'}
        />
        <StatCard
          title="Active Crowd Alerts"
          value={overview.activeAlerts}
          subtitle="Cooldown-managed"
          icon={AlertTriangle}
          tone={overview.activeAlerts > 0 ? 'warning' : 'success'}
        />
      </div>

      {/* Video & OpenCV Detection Workspace (Top Priority) */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Video className="h-4.5 w-4.5 text-teal-700" />
                Live CCTV Video &amp; OpenCV Person Detection
              </CardTitle>
              <CardDescription>
                Upload a recorded CCTV clip or connect a webcam, define the polygon ROI, and observe real-time counts.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={processingActive ? 'success' : 'secondary'}>
                {processingActive ? 'Processing Active' : 'Idle'}
              </Badge>
              {currentZone && (
                <Badge variant="info">
                  Count: {currentZone.currentOccupancy} / {currentZone.capacity}
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="grid gap-5 lg:grid-cols-12">
          {/* Controls Column */}
          <div className="space-y-4 lg:col-span-5">
            {processingSuccess && <SuccessBanner message={processingSuccess} />}
            {processingError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {processingError}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cv-camera-select">Camera Source</Label>
                <select
                  id="cv-camera-select"
                  value={selectedCameraId}
                  onChange={(e) => setSelectedCameraId(e.target.value)}
                  className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                >
                  {cameras.map((c) => (
                    <option key={c.cameraId} value={c.cameraId}>
                      {c.cameraName} ({c.sourceType})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cv-zone-select">Target Monitoring Zone</Label>
                <select
                  id="cv-zone-select"
                  value={selectedZoneId}
                  onChange={(e) => {
                    const zid = e.target.value
                    setSelectedZoneId(zid)
                    const z = zones.find((item) => item.zoneId === zid)
                    if (z) setRoiPoints(z.regionCoordinates || [])
                  }}
                  className="h-9.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                >
                  {zones.map((z) => (
                    <option key={z.zoneId} value={z.zoneId}>
                      {z.zoneName} ({z.floor})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Input Source Mode</Label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'demo_video', label: 'Recorded Video' },
                  { id: 'webcam_browser', label: 'Browser Webcam' },
                  { id: 'webcam_server', label: 'Local OpenCV Cam' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setInputMode(m.id as typeof inputMode)}
                    className={`rounded-lg border px-2 py-2 text-xs font-medium cursor-pointer ${
                      inputMode === m.id
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {inputMode === 'demo_video' && (
              <div className="space-y-1.5">
                <Label htmlFor="cv-video-upload">Upload CCTV Video (.mp4, .avi, .mov)</Label>
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-600 hover:border-teal-500">
                  <span className="flex items-center gap-2 truncate">
                    <Upload className="h-4 w-4 text-teal-700" />
                    {videoFile ? videoFile.name : 'Choose recorded video file...'}
                  </span>
                  <input
                    id="cv-video-upload"
                    type="file"
                    accept=".mp4,.avi,.mov,.mkv,.webm,video/*"
                    className="sr-only"
                    onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showBoxes}
                  onChange={(e) => void handleToggleOverlay(e.target.checked, showLabels)}
                />
                Bounding Boxes
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showLabels}
                  onChange={(e) => void handleToggleOverlay(showBoxes, e.target.checked)}
                />
                Tracking IDs
              </label>
              <div className="flex items-center gap-1.5">
                <span>Sample 1/</span>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={frameStride}
                  onChange={(e) => setFrameStride(e.target.value)}
                  className="h-7 w-12 rounded border border-slate-200 bg-white px-1.5 text-center"
                />
                <span>frames</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {!processingActive ? (
                <Button type="button" onClick={() => void handleStartProcessing()} disabled={!visionOnline}>
                  <Play className="h-4 w-4" />
                  Start Processing
                </Button>
              ) : (
                <Button type="button" variant="destructive" onClick={() => void handleStopProcessing()}>
                  <Square className="h-4 w-4" />
                  Stop Processing
                </Button>
              )}

              {/* Quick simulated test button for Demo C multi-zone testing */}
              {currentZone && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    void simulateCrowdStep(
                      token || '',
                      currentZone.zoneId,
                      currentZone.crowdStatus === 'high'
                        ? Math.max(2, Math.floor(currentZone.capacity * 0.3))
                        : Math.ceil(currentZone.capacity * 0.92),
                    ).then(() => loadAll())
                  }
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  {currentZone.crowdStatus === 'high' ? 'Simulate Clear (Low)' : 'Simulate Congestion (High)'}
                </Button>
              )}
            </div>

            {/* Hidden video element used to sample browser webcam frames */}
            <video ref={videoRef} className="hidden" muted playsInline />

            {currentCam && (
              <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{currentCam.cameraName}</span>
                  <Badge variant={SOURCE_BADGE[currentCam.sourceType]?.variant || 'secondary'}>
                    {SOURCE_BADGE[currentCam.sourceType]?.label || currentCam.sourceType}
                  </Badge>
                </div>
                <p>
                  Zone: <strong>{currentZone?.zoneName}</strong> · Status:{' '}
                  <StatusBadge status={currentZone?.crowdStatus || 'low'} />
                </p>
              </div>
            )}
          </div>

          {/* Video + Interactive ROI Overlay Column */}
          <div className="lg:col-span-7">
            <RoiEditorCanvas
              points={roiPoints}
              onChange={setRoiPoints}
              onSave={() => void handleSaveRoi()}
              saving={roiSaving}
              streamUrl={streamUrl}
              previewImageSrc={inputMode === 'webcam_browser' ? browserAnnotatedSrc : null}
            />
          </div>
        </CardContent>
      </Card>

      {/* 2D Hospital Floor Schematic + Inspected Zone Details */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className={inspectedZone ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <FloorSchematic2D
            zones={zones}
            selectedZoneId={selectedZoneId}
            onSelectZone={(z) => void handleInspectZone(z)}
          />
        </div>

        {inspectedZone && (
          <Card className="lg:col-span-4">
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{inspectedZone.zone.zoneName}</CardTitle>
                  <CardDescription>
                    {inspectedZone.zone.floor} · {inspectedZone.zone.department}
                  </CardDescription>
                </div>
                <StatusBadge status={inspectedZone.zone.crowdStatus} />
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div>
                  <p className="text-slate-500">Current Count</p>
                  <p className="text-base font-bold text-slate-900">
                    {inspectedZone.zone.currentOccupancy} / {inspectedZone.zone.capacity}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Camera</p>
                  <p className="font-semibold text-slate-900">
                    {inspectedZone.camera?.cameraName || 'Unassigned'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Warning / High</p>
                  <p className="font-medium text-slate-800">
                    {Math.round(inspectedZone.zone.warningThreshold * 100)}% /{' '}
                    {Math.round(inspectedZone.zone.highThreshold * 100)}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Data Source</p>
                  <p className="font-medium text-slate-800">
                    {inspectedZone.zone.isSimulated ? 'SIMULATED' : 'Live CV'}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="font-semibold text-slate-800">Recent Occupancy Snapshots</p>
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {inspectedZone.history.slice(-6).reverse().map((s, i) => (
                    <div key={i} className="flex items-center justify-between rounded border border-slate-100 px-2.5 py-1.5">
                      <span>{new Date(s.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                      <span className="font-semibold text-slate-900">
                        {s.peopleCount} ({Math.round(s.occupancyRatio * 100)}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full"
                onClick={() => {
                  const z = inspectedZone.zone
                  setZoneForm({
                    mode: 'edit',
                    zoneId: z.zoneId,
                    zoneName: z.zoneName,
                    department: z.department,
                    floor: z.floor,
                    cameraId: z.cameraId || selectedCameraId,
                    capacity: String(z.capacity),
                    warningThreshold: String(Math.round(z.warningThreshold * 100)),
                    highThreshold: String(Math.round(z.highThreshold * 100)),
                  })
                  setZoneEditOpen(true)
                }}
              >
                Edit Zone Capacity &amp; Thresholds
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Live Monitoring Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Monitored Hospital Areas</CardTitle>
          <CardDescription>Real-time people count, configured capacity, and occupancy status</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Zone</TableHead>
                <TableHead>Floor</TableHead>
                <TableHead className="text-right">People Count</TableHead>
                <TableHead className="text-right">Capacity</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {zones.map((z) => (
                <TableRow key={z.zoneId}>
                  <TableCell>
                    <p className="font-semibold text-slate-900">{z.zoneName}</p>
                    <p className="text-xs text-slate-500">{z.department}</p>
                  </TableCell>
                  <TableCell>{z.floor}</TableCell>
                  <TableCell className="text-right font-semibold text-slate-900">{z.currentOccupancy}</TableCell>
                  <TableCell className="text-right">{z.capacity}</TableCell>
                  <TableCell>
                    <Badge variant={z.isSimulated ? 'secondary' : 'info'}>
                      {z.isSimulated ? 'SIMULATED' : 'OPENCV'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={z.crowdStatus}
                      label={`${z.crowdStatus.toUpperCase()} (${Math.round(z.occupancyRatio * 100)}%)`}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button type="button" size="sm" variant="ghost" onClick={() => void handleInspectZone(z)}>
                      <Eye className="h-3.5 w-3.5" />
                      Inspect
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Crowd Analysis Charts */}
      <CrowdAnalysisCharts
        zones={zones}
        departmentBreakdown={departmentBreakdown}
        statusDistribution={statusDistribution}
        selectedZoneHistory={
          inspectedZone
            ? { zoneName: inspectedZone.zone.zoneName, snapshots: inspectedZone.history }
            : null
        }
      />

      {/* Camera Management + Alerts + Recommendations */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Camera className="h-4.5 w-4.5 text-teal-700" />
              Camera Sources
            </CardTitle>
            <CardDescription>
              Configured video, webcam, simulated, and future RTSP sources
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {cameras.map((cam) => {
              const b = SOURCE_BADGE[cam.sourceType] || SOURCE_BADGE.simulated
              return (
                <div
                  key={cam.cameraId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{cam.cameraName}</span>
                      <Badge variant={b.variant} className="px-1.5 py-0 text-[10px]">
                        {b.label}
                      </Badge>
                      <Badge variant={cam.connectionStatus === 'error' ? 'destructive' : 'secondary'} className="px-1.5 py-0 text-[10px]">
                        {cam.connectionStatus}
                      </Badge>
                    </div>
                    <p className="text-slate-500">
                      {cam.cameraId} · {cam.floor} · {cam.departmentName}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Remove ${cam.cameraId}`}
                    onClick={() => void deleteCrowdCamera(token || '', cam.cameraId).then(() => loadAll())}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-slate-400 hover:text-rose-600" />
                  </Button>
                </div>
              )
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4.5 w-4.5 text-rose-600" />
              Crowd Alerts &amp; Suggested Actions
            </CardTitle>
            <CardDescription>{recDisclaimer}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {alerts.length === 0 ? (
              <EmptyState title="No crowd alerts recorded" />
            ) : (
              alerts.slice(0, 6).map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        status={alert.priority === 'high' ? 'high_priority' : alert.priority === 'medium' ? 'attention' : 'resolved'}
                        label={alert.priority.toUpperCase()}
                      />
                      <StatusBadge status={alert.status} />
                      <span className="font-semibold text-slate-900">{alert.zoneName}</span>
                    </div>
                    <p className="text-slate-600">{alert.triggeringReason}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button type="button" size="sm" variant="outline" onClick={() => setSelectedAlert(alert)}>
                      <FileText className="h-3.5 w-3.5" />
                      Inspect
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

            {recommendations.length > 0 && (
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                  Rule-Based Suggestions
                </p>
                {recommendations.map((rec) => (
                  <div key={rec.id} className="rounded-lg border border-amber-200/80 bg-amber-50/50 p-2.5 text-xs">
                    <p className="font-semibold text-slate-900">
                      {rec.zoneName} ({rec.floor}) → Alt: {rec.alternativeZone}
                    </p>
                    <p className="mt-0.5 text-slate-700">{rec.suggestedAction}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">Why: {rec.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Alert Modal */}
      <CrowdAlertDialog
        alert={selectedAlert}
        open={Boolean(selectedAlert)}
        onOpenChange={(open) => !open && setSelectedAlert(null)}
        onAcknowledge={handleAcknowledge}
        onAddNote={handleAddNote}
      />

      {/* Zone Add/Edit Dialog */}
      <Dialog open={zoneEditOpen} onOpenChange={setZoneEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{zoneForm.mode === 'create' ? 'Create Monitoring Zone' : 'Edit Monitoring Zone'}</DialogTitle>
            <DialogDescription>Configure capacity and occupancy alert thresholds.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveZone(e)} className="mt-3 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Zone ID</Label>
                <Input
                  value={zoneForm.zoneId}
                  disabled={zoneForm.mode === 'edit'}
                  onChange={(e) => setZoneForm({ ...zoneForm, zoneId: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Zone Name</Label>
                <Input
                  value={zoneForm.zoneName}
                  onChange={(e) => setZoneForm({ ...zoneForm, zoneName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Department</Label>
                <Input
                  value={zoneForm.department}
                  onChange={(e) => setZoneForm({ ...zoneForm, department: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Floor</Label>
                <select
                  value={zoneForm.floor}
                  onChange={(e) => setZoneForm({ ...zoneForm, floor: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="Ground Floor">Ground Floor</option>
                  <option value="First Floor">First Floor</option>
                  <option value="Second Floor">Second Floor</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Capacity (people)</Label>
                <Input
                  type="number"
                  min={1}
                  value={zoneForm.capacity}
                  onChange={(e) => setZoneForm({ ...zoneForm, capacity: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Warning / High (%)</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={10}
                    max={95}
                    value={zoneForm.warningThreshold}
                    onChange={(e) => setZoneForm({ ...zoneForm, warningThreshold: e.target.value })}
                  />
                  <Input
                    type="number"
                    min={20}
                    max={100}
                    value={zoneForm.highThreshold}
                    onChange={(e) => setZoneForm({ ...zoneForm, highThreshold: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setZoneEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Zone</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Camera Add Dialog */}
      <Dialog open={camModalOpen} onOpenChange={setCamModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Camera Source</DialogTitle>
            <DialogDescription>Register a recorded demo video, webcam, or future RTSP camera.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveCamera(e)} className="mt-3 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Camera ID</Label>
                <Input
                  placeholder="CAM-2F-OPD"
                  value={camForm.cameraId}
                  onChange={(e) => setCamForm({ ...camForm, cameraId: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Camera Name</Label>
                <Input
                  placeholder="Pharmacy East Cam"
                  value={camForm.cameraName}
                  onChange={(e) => setCamForm({ ...camForm, cameraName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Floor</Label>
                <select
                  value={camForm.floor}
                  onChange={(e) => setCamForm({ ...camForm, floor: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="Ground Floor">Ground Floor</option>
                  <option value="First Floor">First Floor</option>
                  <option value="Second Floor">Second Floor</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Source Type</Label>
                <select
                  value={camForm.sourceType}
                  onChange={(e) => setCamForm({ ...camForm, sourceType: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="demo_video">DEMO VIDEO</option>
                  <option value="webcam">WEBCAM</option>
                  <option value="simulated">SIMULATED</option>
                  <option value="rtsp_planned">RTSP PLANNED</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>RTSP Stream URL (Future Integration Placeholder)</Label>
              <Input
                placeholder="rtsp://hospital-nvr.local/stream-1"
                value={camForm.rtspUrlPlaceholder}
                onChange={(e) => setCamForm({ ...camForm, rtspUrlPlaceholder: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCamModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Register Camera</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
