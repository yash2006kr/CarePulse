import {
  createCrowdAlert,
  createSnapshot,
  findActiveZoneAlert,
  getZone,
  listCrowdAlerts,
  listZones,
  updateCamera,
  updateCrowdAlert,
  updateZone,
} from './crowdStore.js'
import { emitCrowdAlertNew, emitCrowdAlertUpdated, emitCrowdOccupancyUpdate } from './socketService.js'
import { createPersistentNotification } from './notificationStore.js'

const SNAPSHOT_INTERVAL_MS = 5000
const ALERT_COOLDOWN_MS = 60_000

const lastSnapshotAt = new Map()
const lastAlertAt = new Map()

export function classifyDensity(peopleCount, capacity, warningThreshold = 0.6, highThreshold = 0.85) {
  const safeCapacity = Math.max(1, Number(capacity) || 1)
  const ratio = Number((Math.max(0, Number(peopleCount) || 0) / safeCapacity).toFixed(2))
  let crowdStatus = 'low'
  if (ratio >= highThreshold) crowdStatus = 'high'
  else if (ratio >= warningThreshold) crowdStatus = 'medium'
  return { occupancyRatio: ratio, crowdStatus }
}

export async function processZoneOccupancyUpdate({
  zoneId,
  cameraId,
  peopleCount,
  sourceType = 'simulated',
  simulated = true,
}) {
  const zone = await getZone(zoneId)
  if (!zone) {
    throw new Error(`Unknown crowd zone: ${zoneId}`)
  }

  const prevStatus = zone.crowdStatus
  const { occupancyRatio, crowdStatus } = classifyDensity(
    peopleCount,
    zone.capacity,
    zone.warningThreshold,
    zone.highThreshold,
  )

  const now = new Date()
  const updatedZone = await updateZone(zoneId, {
    currentOccupancy: peopleCount,
    occupancyRatio,
    crowdStatus,
    isSimulated: Boolean(simulated),
    lastUpdatedAt: now,
  })

  if (cameraId) {
    await updateCamera(cameraId, {
      lastUpdatedAt: now,
      connectionStatus: simulated ? 'online' : 'processing',
      lastError: null,
    })
  }

  // Persist snapshot periodically (every >= 5s or on density status transition)
  const prevSnapTs = lastSnapshotAt.get(zoneId) || 0
  if (Date.now() - prevSnapTs >= SNAPSHOT_INTERVAL_MS || prevStatus !== crowdStatus) {
    await createSnapshot({
      zoneId,
      cameraId: cameraId || zone.cameraId,
      peopleCount,
      capacity: zone.capacity,
      occupancyRatio,
      crowdStatus,
      recordedAt: now,
      sourceType,
      simulated: Boolean(simulated),
    })
    lastSnapshotAt.set(zoneId, Date.now())
  }

  emitCrowdOccupancyUpdate({ zone: updatedZone })

  // Alert state management & cooldown
  const activeAlert = await findActiveZoneAlert(zoneId)
  const resolutionLimit = zone.resolutionThreshold ?? 0.5

  if (crowdStatus === 'medium' || crowdStatus === 'high') {
    const desiredPriority = crowdStatus
    const desiredType = crowdStatus === 'high' ? 'congestion' : 'approaching_capacity'
    const pct = Math.round(occupancyRatio * 100)
    const thresholdPct = Math.round(
      (crowdStatus === 'high' ? zone.highThreshold : zone.warningThreshold) * 100,
    )
    const reason = `${simulated ? 'Simulated' : 'CV'} occupancy at ${pct}% (${peopleCount}/${zone.capacity}), exceeding configured ${thresholdPct}% ${crowdStatus} threshold.`

    if (activeAlert) {
      // Escalate medium -> high if needed without spamming duplicate active alerts
      if (activeAlert.priority === 'medium' && desiredPriority === 'high') {
        const escalated = await updateCrowdAlert(activeAlert.id, {
          $set: {
            priority: 'high',
            alertType: 'congestion',
            peopleCount,
            occupancyRatio,
            crowdStatus,
            triggeringReason: reason,
          },
        })
        emitCrowdAlertUpdated({ alert: escalated })
        await createPersistentNotification({
          eventId: `crowd-high-${escalated.id}`,
          eventType: 'crowd_high',
          title: `High Crowd Congestion — ${zone.zoneName}`,
          description: reason,
          priority: 'critical',
          relatedModule: 'crowd',
          relatedAlertId: escalated.id,
          targetRoles: ['staff', 'admin'],
          linkToByRole: {
            staff: '/staff/crowd-management',
            admin: '/admin/crowd-management',
          },
          isSimulated: Boolean(simulated),
        })
      } else {
        await updateCrowdAlert(activeAlert.id, {
          $set: { peopleCount, occupancyRatio, crowdStatus },
        })
      }
    } else {
      const lastFired = lastAlertAt.get(`${zoneId}:${desiredPriority}`) || 0
      if (Date.now() - lastFired >= ALERT_COOLDOWN_MS || prevStatus !== crowdStatus) {
        const created = await createCrowdAlert({
          zoneId: zone.zoneId,
          zoneName: zone.zoneName,
          department: zone.department,
          floor: zone.floor,
          cameraId: cameraId || zone.cameraId,
          alertType: desiredType,
          priority: desiredPriority,
          peopleCount,
          capacity: zone.capacity,
          occupancyRatio,
          crowdStatus,
          triggeringReason: reason,
          status: 'active',
          acknowledgedAt: null,
          acknowledgedBy: null,
          responseNotes: [],
        })
        lastAlertAt.set(`${zoneId}:${desiredPriority}`, Date.now())
        emitCrowdAlertNew({ alert: created })
        await createPersistentNotification({
          eventId: `crowd-${desiredPriority}-${created.id}`,
          eventType: desiredPriority === 'high' ? 'crowd_high' : 'crowd_warning',
          title: `${desiredPriority === 'high' ? 'High Crowd Congestion' : 'Approaching Capacity'} — ${zone.zoneName}`,
          description: reason,
          priority: desiredPriority === 'high' ? 'critical' : 'warning',
          relatedModule: 'crowd',
          relatedAlertId: created.id,
          targetRoles: ['staff', 'admin'],
          linkToByRole: {
            staff: '/staff/crowd-management',
            admin: '/admin/crowd-management',
          },
          isSimulated: Boolean(simulated),
        })
      }
    }
  } else if (activeAlert && occupancyRatio <= resolutionLimit) {
    // Only resolve when actual occupancy drops below resolutionThreshold (never on camera disconnect)
    const resolved = await updateCrowdAlert(activeAlert.id, {
      $set: {
        priority: 'resolved',
        status: 'resolved',
        resolvedAt: now,
        peopleCount,
        occupancyRatio,
        crowdStatus,
      },
    })
    emitCrowdAlertUpdated({ alert: resolved })
  }

  return updatedZone
}

export async function getCrowdRecommendations() {
  const zones = await listZones()
  const activeAlerts = await listCrowdAlerts({ status: 'active' })
  const recommendations = []

  const byId = new Map(zones.map((z) => [z.zoneId, z]))

  for (const z of zones) {
    if (z.crowdStatus === 'low') continue

    const pct = Math.round(z.occupancyRatio * 100)
    const nameLower = z.zoneName.toLowerCase()

    if (nameLower.includes('pharmacy')) {
      const alt = byId.get('zone-reception') || byId.get('zone-billing')
      recommendations.push({
        id: `rec-${z.zoneId}`,
        zoneId: z.zoneId,
        zoneName: z.zoneName,
        floor: z.floor,
        severity: z.crowdStatus,
        suggestedAction:
          'Open an auxiliary pharmacy pickup counter or ask non-urgent visitors to wait at Ground Floor Reception until queue density drops.',
        alternativeZone: alt ? `${alt.zoneName} (${alt.currentOccupancy}/${alt.capacity})` : 'Ground Floor Reception',
        reason: `${z.zoneName} is at ${pct}% occupancy (${z.currentOccupancy}/${z.capacity}), crossing the configured ${z.crowdStatus} threshold.`,
      })
    } else if (nameLower.includes('opd') || nameLower.includes('registration') || nameLower.includes('lab')) {
      const lowZonesSameOrAdj = zones.filter((o) => o.zoneId !== z.zoneId && o.crowdStatus === 'low')
      const alt = lowZonesSameOrAdj[0]
      recommendations.push({
        id: `rec-${z.zoneId}`,
        zoneId: z.zoneId,
        zoneName: z.zoneName,
        floor: z.floor,
        severity: z.crowdStatus,
        suggestedAction: alt
          ? `Direct arriving visitors toward ${alt.zoneName} (${alt.floor}) or open an overflow registration/waiting desk.`
          : 'Open an overflow check-in counter and stagger non-urgent queue calls.',
        alternativeZone: alt ? `${alt.zoneName} (${alt.currentOccupancy}/${alt.capacity})` : 'Overflow Desk',
        reason: `${z.zoneName} reached ${pct}% of configured capacity (${z.currentOccupancy}/${z.capacity}).`,
      })
    } else if (nameLower.includes('corridor') || nameLower.includes('lobby') || nameLower.includes('emergency')) {
      recommendations.push({
        id: `rec-${z.zoneId}`,
        zoneId: z.zoneId,
        zoneName: z.zoneName,
        floor: z.floor,
        severity: z.crowdStatus,
        suggestedAction:
          'Notify floor coordinators to review pedestrian flow and keep primary passageways clear.',
        alternativeZone: 'Adjacent Floor Waiting Bay',
        reason: `${z.zoneName} is at ${pct}% occupancy (${z.currentOccupancy}/${z.capacity}); staff review recommended.`,
      })
    }
  }

  return {
    disclaimer:
      'Prototype rule-based occupancy recommendations only. Does not automatically redirect patients or override clinical priority.',
    activeAlertCount: activeAlerts.length,
    recommendations,
  }
}
