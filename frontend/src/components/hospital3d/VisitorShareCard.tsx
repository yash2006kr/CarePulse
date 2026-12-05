import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, MapPin, QrCode, Share2, ShieldOff } from 'lucide-react'
import QRCode from 'qrcode'
import { useAuth } from '@/context/AuthContext'
import {
  createVisitorShareLink,
  fetchMyVisitorLinks,
  revokeVisitorShareById,
} from '@/services/hospitalService'
import type { VisitorShareSummary } from '@/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function VisitorShareCard({ roomId = 'rm-206' }: { roomId?: string }) {
  const { token } = useAuth()
  const [expiryHours, setExpiryHours] = useState(6)
  const [shares, setShares] = useState<VisitorShareSummary[]>([])
  const [latestLink, setLatestLink] = useState<{
    url: string
    qrDataUrl: string
    roomNumber: string
    floorName: string
    expiresAt: string
  } | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)

  const loadLinks = useCallback(async () => {
    if (!token) return
    try {
      const res = await fetchMyVisitorLinks(token)
      setShares(res.shares)
    } catch {
      // ignore transient error
    }
  }, [token])

  useEffect(() => {
    void loadLinks()
  }, [loadLinks])

  async function handleGenerate() {
    if (!token) return
    setBusy(true)
    try {
      const res = await createVisitorShareLink(token, { expiresInHours: expiryHours, roomId })
      const fullUrl = `${window.location.origin}${res.sharePath}`
      const qrDataUrl = await QRCode.toDataURL(fullUrl, { width: 180, margin: 1 })
      setLatestLink({
        url: fullUrl,
        qrDataUrl,
        roomNumber: res.roomNumber,
        floorName: res.floorName,
        expiresAt: res.expiresAt,
      })
      await loadLinks()
    } finally {
      setBusy(false)
    }
  }

  async function handleCopy() {
    if (!latestLink) return
    await navigator.clipboard.writeText(latestLink.url).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function handleRevoke(shareId: string) {
    if (!token) return
    await revokeVisitorShareById(token, shareId)
    setLatestLink(null)
    await loadLinks()
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Share2 className="h-4.5 w-4.5 text-teal-700" />
            Share My Hospital Location
          </CardTitle>
          <CardDescription>
            Generate an expiring visitor QR code &amp; navigation link (exposes room location only, never medical records).
          </CardDescription>
        </div>
        <Badge variant="info">Privacy Protected</Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Link expiration"
            value={expiryHours}
            onChange={(e) => setExpiryHours(Number(e.target.value))}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800"
          >
            <option value={2}>Expires in 2 hours</option>
            <option value={6}>Expires in 6 hours</option>
            <option value={12}>Expires in 12 hours</option>
            <option value={24}>Expires in 24 hours</option>
          </select>

          <Button type="button" size="sm" disabled={busy} onClick={() => void handleGenerate()}>
            <QrCode className="h-3.5 w-3.5" />
            {busy ? 'Generating...' : 'Generate Visitor QR & Link'}
          </Button>
        </div>

        {latestLink && (
          <div className="flex flex-col items-center gap-4 rounded-xl border border-teal-200 bg-teal-50/50 p-4 sm:flex-row">
            <img
              src={latestLink.qrDataUrl}
              alt="Visitor navigation QR code"
              className="h-32 w-32 shrink-0 rounded-lg border border-slate-200 bg-white p-1"
            />
            <div className="min-w-0 flex-1 space-y-2 text-xs">
              <p className="font-semibold text-slate-900">
                Room {latestLink.roomNumber} ({latestLink.floorName}) Visitor Pass
              </p>
              <p className="break-all rounded border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-700">
                {latestLink.url}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => void handleCopy()}>
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy Link'}
                </Button>
                <Button asChild type="button" size="sm" variant="secondary">
                  <a href={latestLink.url} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Visitor View
                  </a>
                </Button>
              </div>
              <p className="text-[11px] text-slate-500">
                Valid until {new Date(latestLink.expiresAt).toLocaleString()}
              </p>
            </div>
          </div>
        )}

        {shares.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Shared Visitor Passes</span>
              <button
                type="button"
                onClick={() => void loadLinks()}
                className="text-[11px] font-medium text-teal-700 hover:underline cursor-pointer"
              >
                Refresh Checkpoints
              </button>
            </div>
            <div className="space-y-2">
              {shares.slice(0, 4).map((s) => (
                <div
                  key={s.shareId}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5 text-xs sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-900">
                        Room {s.roomNumber} ({s.floorName})
                      </span>
                      <Badge variant={s.isActive ? 'success' : 'secondary'}>
                        {s.revokedAt ? 'Revoked' : s.isActive ? 'Active' : 'Expired'}
                      </Badge>
                    </div>
                    {s.latestCheckpoint ? (
                      <p className="flex items-center gap-1 text-[11px] text-teal-800">
                        <MapPin className="h-3 w-3" />
                        Visitor checkpoint: <strong>{s.latestCheckpoint.lastKnownLocation}</strong> (
                        {new Date(s.latestCheckpoint.recordedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        )
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        {s.visitorSharingStatus === 'paused'
                          ? 'Visitor paused location checkpoint sharing'
                          : 'No visitor checkpoint scanned yet'}
                      </p>
                    )}
                  </div>

                  {s.isActive && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 shrink-0"
                      onClick={() => void handleRevoke(s.shareId)}
                    >
                      <ShieldOff className="h-3.5 w-3.5" />
                      Revoke
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
