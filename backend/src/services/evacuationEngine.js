/**
 * CarePulse Hospital Fire Evacuation Routing & Simulation Engine
 *
 * Adapts hazard-field masking, smoke proximity cost penalties, reverse Dijkstra
 * exit distance fields (D and step-free DA), and greedy load-balanced exit assignment
 * from the MIT-licensed Nikaas project (Copyright (c) 2026 TheGoodEngineers).
 * Reuses CarePulse Part 4's unified NavigationNode graph and HospitalRoom coordinates.
 */

import { getFloor, listFloors, listNavNodes, listRooms } from './hospitalStore.js'
import { listZones } from './crowdStore.js'
import {
  getEvacuationScenario,
  listAcknowledgements,
  listEmergencyExits,
  listEvacuationProgress,
  listSimulationOccupants,
  replaceEvacuationProgress,
  replaceSimulationOccupants,
  resolveIncidentsForScenario,
  updateEvacuationScenario,
  upsertIncidentForScenario,
} from './emergencyStore.js'
import { emitRealtimeEvent } from './socketService.js'
import { createPersistentNotification } from './notificationStore.js'

const CATEGORY_SPEED = {
  mobile_patient: 1.25,
  wheelchair_user: 0.78,
  bedridden_patient: 0.55,
  icu_patient: 0.5,
  visitor: 1.4,
  staff: 1.55,
}

/**
 * Reverse Dijkstra from a single target node to all reachable nodes.
 * Enforces hospital fire-safety rules:
 * - Excludes fire-affected rooms/zones and manually blocked corridor/path nodes.
 * - Excludes ordinary passenger elevators during fire unless approveEvacuationLift === true.
 * - Excludes staircases when stepFree === true.
 */
function reverseDijkstra(nodeMap, targetNodeId, blockedSet, penaltyMap, { stepFree = false, allowElevator = false } = {}) {
  const dist = new Map()
  const nextHop = new Map()
  const visited = new Set()

  if (!nodeMap.has(targetNodeId) || blockedSet.has(targetNodeId)) {
    return { dist, nextHop }
  }

  dist.set(targetNodeId, 0)

  while (true) {
    let u = null
    let best = Infinity
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < best) {
        best = d
        u = id
      }
    }
    if (!u) break
    visited.add(u)

    const uNode = nodeMap.get(u)
    if (!uNode) continue

    // Since links in NavigationNode are symmetric corridor/stair/door/elevator edges,
    // traverse incoming edges (for undirected/symmetric graph, u.connections point to neighbors v).
    for (const edge of uNode.connections || []) {
      const vId = edge.targetNodeId
      if (blockedSet.has(vId)) continue
      if (!allowElevator && edge.edgeKind === 'elevator') continue
      if (stepFree && (edge.edgeKind === 'stair' || edge.accessible === false)) continue

      const stepPenalty = penaltyMap.get(vId) || 0
      const stairFactor = edge.edgeKind === 'stair' ? 1.25 : 1.0
      const candidateCost = best + edge.distance * stairFactor + stepPenalty
      if (candidateCost < (dist.get(vId) ?? Infinity)) {
        dist.set(vId, candidateCost)
        nextHop.set(vId, u)
      }
    }
  }

  return { dist, nextHop }
}

function reconstructPath(nodeMap, nextHop, startNodeId, targetNodeId) {
  if (!startNodeId || !nextHop.has(startNodeId) && startNodeId !== targetNodeId) {
    return null
  }
  const path = []
  let cur = startNodeId
  const seen = new Set()
  while (cur) {
    if (seen.has(cur)) break
    seen.add(cur)
    const n = nodeMap.get(cur)
    if (!n) break
    path.push({
      nodeId: n.nodeId,
      label: n.label,
      floorId: n.floorId,
      floorNumber: n.floorNumber,
      nodeType: n.nodeType,
      coordinates: n.coordinates,
    })
    if (cur === targetNodeId) break
    cur = nextHop.get(cur)
  }
  if (path.length === 0 || path[path.length - 1].nodeId !== targetNodeId) {
    return null
  }
  return path
}

export async function buildScenarioRoutingContext(scenario) {
  const [nodes, rooms, floors, exits, crowdZones] = await Promise.all([
    listNavNodes(),
    listRooms(),
    listFloors(),
    listEmergencyExits(),
    listZones(),
  ])

  const nodeMap = new Map(nodes.map((n) => [n.nodeId, n]))
  const roomMap = new Map(rooms.map((r) => [r.roomId, r]))
  const floorMap = new Map(floors.map((f) => [f.floorId, f]))

  const blockedSet = new Set(scenario.blockedPaths || [])
  const affectedRoomIds = new Set([
    ...(scenario.affectedZones || []),
    scenario.incidentLocationRoomId,
  ].filter(Boolean))

  const firePoints = []
  for (const rId of affectedRoomIds) {
    const rm = roomMap.get(rId)
    if (rm) {
      blockedSet.add(rm.navNodeId)
      firePoints.push({
        floorId: rm.floorId,
        floorNumber: rm.floorNumber,
        x: rm.coordinates3D.x,
        z: rm.coordinates3D.z,
      })
    }
  }

  // Ordinary passenger elevators are locked in Fire Mode unless explicitly designated as evacuation lifts
  if (!scenario.approveEvacuationLift) {
    for (const n of nodes) {
      if (n.nodeType === 'elevator') {
        blockedSet.add(n.nodeId)
      }
    }
  }

  // Add blocked/restricted exits
  const openExits = exits.filter(
    (ex) =>
      ex.availabilityStatus === 'available' &&
      !(scenario.blockedExits || []).includes(ex.exitId) &&
      !blockedSet.has(ex.navNodeId),
  )

  // Smoke & heat proximity cost penalty field P[nodeId] (adapted from Nikaas sim.ts)
  const penaltyMap = new Map()
  for (const n of nodes) {
    for (const fp of firePoints) {
      if (n.floorId !== fp.floorId) continue
      const d = Math.hypot(n.coordinates.x - fp.x, n.coordinates.z - fp.z)
      if (d < 4.5 && n.nodeType !== 'exit') {
        blockedSet.add(n.nodeId)
      } else if (d < 14) {
        const prev = penaltyMap.get(n.nodeId) || 0
        penaltyMap.set(n.nodeId, prev + 38 * (1 - d / 14))
      }
    }
  }

  // Compute reverse Dijkstra distance fields from every approved open exit
  const exitFields = new Map()
  for (const ex of openExits) {
    const standard = reverseDijkstra(nodeMap, ex.navNodeId, blockedSet, penaltyMap, {
      stepFree: false,
      allowElevator: Boolean(scenario.approveEvacuationLift),
    })
    const accessible = ex.accessibility
      ? reverseDijkstra(nodeMap, ex.navNodeId, blockedSet, penaltyMap, {
          stepFree: true,
          allowElevator: Boolean(scenario.approveEvacuationLift),
        })
      : { dist: new Map(), nextHop: new Map() }
    exitFields.set(ex.exitId, { exit: ex, standard, accessible })
  }

  // Upper-floor Fire-Rated Staircase Refuge Bays (for wheelchair / bedridden awaiting fire team / rescue)
  const refugeNodes = nodes.filter(
    (n) => n.nodeType === 'staircase' && !blockedSet.has(n.nodeId),
  )
  const refugeFields = new Map()
  for (const rn of refugeNodes) {
    const stepFreeField = reverseDijkstra(nodeMap, rn.nodeId, blockedSet, penaltyMap, {
      stepFree: true,
      allowElevator: Boolean(scenario.approveEvacuationLift),
    })
    refugeFields.set(rn.nodeId, { node: rn, field: stepFreeField })
  }

  return {
    nodeMap,
    roomMap,
    floorMap,
    exits,
    openExits,
    blockedSet,
    penaltyMap,
    exitFields,
    refugeFields,
    crowdZones,
    affectedRoomIds,
    firePoints,
  }
}

export function routeOccupantWithContext(occ, ctx, scenario, exitLoad = new Map()) {
  const needsAssisted =
    occ.occupantCategory === 'wheelchair_user' ||
    occ.occupantCategory === 'bedridden_patient' ||
    occ.occupantCategory === 'icu_patient'

  const speed = CATEGORY_SPEED[occ.occupantCategory] || 1.2
  const startNode = ctx.nodeMap.get(occ.startingNodeId)
  // If starting node is directly blocked by fire, allow stepping from adjacent unblocked corridor junction ONLY if an unblocked neighbor exists
  let effectiveStartId = occ.startingNodeId
  if (!startNode || ctx.blockedSet.has(effectiveStartId)) {
    const rm = ctx.roomMap.get(occ.startingRoom)
    const fallbackCorr =
      rm &&
      Array.from(ctx.nodeMap.values()).find(
        (n) => n.floorId === rm.floorId && n.nodeType === 'corridor' && !ctx.blockedSet.has(n.nodeId),
      )
    if (!fallbackCorr && (!startNode || ctx.blockedSet.has(effectiveStartId))) {
      return {
        ...occ,
        destinationExit: null,
        destinationExitName: 'NO SAFE ROUTE — HUMAN RESCUE REQUIRED',
        assemblyPointName: 'Awaiting Fire / Clinical Rescue Team',
        assignedRoute: [],
        routeStatus: 'no_route_intervention_required',
        assistanceRequired: true,
        assignedStaffTeam: occ.assignedStaffTeam || 'Emergency Rescue Team',
        movementStatus: 'awaiting_staff_coordination',
        speedMps: speed,
      }
    }
    if (ctx.blockedSet.has(effectiveStartId) && fallbackCorr) {
      // Room directly on fire cannot invent an internal safe exit without intervention
      return {
        ...occ,
        destinationExit: null,
        destinationExitName: 'BLOCKED / FIRE ZONE — TEAM INTERVENTION REQUIRED',
        assemblyPointName: 'Immediate Rescue Required',
        assignedRoute: [],
        routeStatus: 'no_route_intervention_required',
        assistanceRequired: true,
        assignedStaffTeam: 'Fire Response & Clinical Rescue Team',
        movementStatus: 'awaiting_staff_coordination',
        speedMps: speed,
      }
    }
  }

  // Try direct approved exit route first
  let bestChoice = null
  let bestScore = Infinity

  for (const [exitId, fields] of ctx.exitFields.entries()) {
    const chosenField = needsAssisted ? fields.accessible : fields.standard
    const d = chosenField.dist.get(effectiveStartId)
    if (d === undefined || !Number.isFinite(d)) continue
    const loadPenalty = (exitLoad.get(exitId) || 0) / Math.max(0.8, fields.exit.capacityFlow || 2)
    const score = d / speed + loadPenalty
    if (score < bestScore) {
      bestScore = score
      bestChoice = { exit: fields.exit, field: chosenField }
    }
  }

  if (bestChoice) {
    const path = reconstructPath(ctx.nodeMap, bestChoice.field.nextHop, effectiveStartId, bestChoice.exit.navNodeId)
    if (path && path.length > 0) {
      // Extend final outdoor hop to Assembly Point coordinates for visual clarity outside the hospital
      const routeWithAsm = [
        ...path,
        {
          nodeId: bestChoice.exit.assemblyPointId,
          label: bestChoice.exit.assemblyPointName,
          floorId: 'floor-0',
          floorNumber: 0,
          nodeType: 'assembly',
          coordinates: bestChoice.exit.assemblyCoordinates,
        },
      ]
      exitLoad.set(bestChoice.exit.exitId, (exitLoad.get(bestChoice.exit.exitId) || 0) + 1)
      return {
        ...occ,
        destinationExit: bestChoice.exit.exitId,
        destinationExitName: bestChoice.exit.exitName,
        assemblyPointName: bestChoice.exit.assemblyPointName,
        assignedRoute: routeWithAsm,
        routeStatus: 'approved',
        assistanceRequired: needsAssisted,
        assignedStaffTeam:
          occ.occupantCategory === 'bedridden_patient'
            ? 'Ward Mobility Escort Team'
            : occ.occupantCategory === 'icu_patient'
              ? 'ICU Critical Care Evacuation Team'
              : occ.occupantCategory === 'wheelchair_user'
                ? 'Accessible Ground Escort'
                : occ.assignedStaffTeam || null,
        movementStatus: needsAssisted ? 'assistance_required' : 'awaiting_evacuation',
        speedMps: speed,
      }
    }
  }

  // If upper-floor wheelchair / bedridden / ICU patient cannot take stairs directly and lifts are locked,
  // route horizontally to an unblocked same-floor Fire-Rated Staircase Refuge Assistance Bay (horizontal compartment)
  if (needsAssisted && occ.floorNumber > 0) {
    let bestRefuge = null
    let bestDist = Infinity
    for (const [, rf] of ctx.refugeFields.entries()) {
      if (rf.node.floorId !== occ.floorId) continue
      const d = rf.field.dist.get(effectiveStartId)
      if (d !== undefined && Number.isFinite(d) && d < bestDist) {
        bestDist = d
        bestRefuge = rf
      }
    }
    if (bestRefuge) {
      const refugePath = reconstructPath(ctx.nodeMap, bestRefuge.field.nextHop, effectiveStartId, bestRefuge.node.nodeId)
      if (refugePath && refugePath.length > 0) {
        return {
          ...occ,
          destinationExit: bestRefuge.node.nodeId,
          destinationExitName: `Refuge Assistance Point — ${bestRefuge.node.label}`,
          assemblyPointName: 'Awaiting Staff Assisted Vertical Transfer (Lift Locked in Fire Mode)',
          assignedRoute: refugePath,
          routeStatus: 'assisted_refuge',
          assistanceRequired: true,
          assignedStaffTeam:
            occ.occupantCategory === 'icu_patient'
              ? 'ICU Sled & Critical Care Team (2–3 Staff)'
              : 'Floor Evacuation Stair-Chair Team',
          movementStatus: 'assistance_required',
          speedMps: speed,
        }
      }
    }
  }

  // If no approved route exists, NEVER invent an unsafe path — flag human emergency intervention!
  return {
    ...occ,
    destinationExit: null,
    destinationExitName: 'NO APPROVED ROUTE AVAILABLE',
    assemblyPointName: 'Human Emergency-Team Intervention Required',
    assignedRoute: [],
    routeStatus: 'no_route_intervention_required',
    assistanceRequired: true,
    assignedStaffTeam: 'Fire Service & Hospital Command Rescue',
    movementStatus: 'awaiting_staff_coordination',
    speedMps: speed,
  }
}

export function generateDemoOccupants(scenarioId, rooms, floors) {
  const floorById = new Map(floors.map((f) => [f.floorId, f]))
  const templates = [
    // Ground floor
    { room: 'rm-g01', cat: 'visitor', count: 3, labelPrefix: 'Demo Visitor' },
    { room: 'rm-g01', cat: 'staff', count: 1, labelPrefix: 'Reception Coordinator' },
    { room: 'rm-g05', cat: 'mobile_patient', count: 3, labelPrefix: 'Demo Patient (Waiting)' },
    { room: 'rm-g05', cat: 'wheelchair_user', count: 1, labelPrefix: 'Demo Wheelchair Patient' },
    { room: 'rm-g02', cat: 'bedridden_patient', count: 1, labelPrefix: 'Demo ER Triage Bed' },
    { room: 'rm-g02', cat: 'staff', count: 1, labelPrefix: 'ER Triage Nurse' },
    { room: 'rm-g04', cat: 'mobile_patient', count: 1, labelPrefix: 'Demo Radiology Patient' },
    // First floor
    { room: 'rm-101', cat: 'mobile_patient', count: 3, labelPrefix: 'Demo OPD Patient' },
    { room: 'rm-101', cat: 'visitor', count: 2, labelPrefix: 'Demo OPD Visitor' },
    { room: 'rm-102', cat: 'mobile_patient', count: 1, labelPrefix: 'Demo Consultation Patient' },
    { room: 'rm-104', cat: 'wheelchair_user', count: 1, labelPrefix: 'Demo Paediatrics Wheelchair' },
    { room: 'rm-106', cat: 'staff', count: 1, labelPrefix: 'Lab Technician' },
    // Second floor
    { room: 'rm-201', cat: 'visitor', count: 2, labelPrefix: 'Demo Lounge Visitor' },
    { room: 'rm-202', cat: 'mobile_patient', count: 1, labelPrefix: 'Demo Pulmonary Patient' },
    { room: 'rm-206', cat: 'bedridden_patient', count: 2, labelPrefix: 'Demo Ward 2A Bedridden' },
    { room: 'rm-206', cat: 'staff', count: 1, labelPrefix: 'Ward 2A Nurse' },
    { room: 'rm-207', cat: 'wheelchair_user', count: 1, labelPrefix: 'Demo Ward 2B Wheelchair' },
    // Third floor
    { room: 'rm-301', cat: 'icu_patient', count: 2, labelPrefix: 'Demo ICU Patient' },
    { room: 'rm-301', cat: 'staff', count: 1, labelPrefix: 'ICU Escort Clinician' },
    { room: 'rm-304', cat: 'bedridden_patient', count: 1, labelPrefix: 'Demo Post-Op Recovery Bed' },
    { room: 'rm-305', cat: 'visitor', count: 1, labelPrefix: 'Demo Family Lounge Visitor' },
  ]

  const roomMap = new Map(rooms.map((r) => [r.roomId, r]))
  const list = []
  let idx = 1
  for (const tpl of templates) {
    const rm = roomMap.get(tpl.room)
    if (!rm) continue
    const fl = floorById.get(rm.floorId)
    for (let k = 0; k < tpl.count; k++) {
      list.push({
        simulationOccupantId: `SIM-OCC-${String(idx).padStart(2, '0')}`,
        scenarioId,
        displayLabel: `${tpl.labelPrefix} #${idx}`,
        occupantCategory: tpl.cat,
        startingRoom: rm.roomId,
        startingRoomNumber: rm.roomNumber,
        startingNodeId: rm.navNodeId,
        floorId: rm.floorId,
        floorNumber: fl?.floorNumber ?? rm.floorNumber,
        progressRatio: 0,
        notes: 'Simulated non-PHI occupant for evacuation planning only',
        isDemo: true,
      })
      idx += 1
    }
  }
  return list
}

export function computeFloorProgress(scenarioId, floors, occupants) {
  return floors.map((f) => {
    const rows = occupants.filter((o) => o.floorId === f.floorId)
    const evacuatedCount = rows.filter((o) => o.movementStatus === 'reached_safe_exit').length
    const evacuatingCount = rows.filter((o) => o.movementStatus === 'evacuating').length
    const assistanceRequiredCount = rows.filter(
      (o) => o.assistanceRequired && o.movementStatus !== 'reached_safe_exit',
    ).length
    const awaitingCoordinationCount = rows.filter(
      (o) => o.movementStatus === 'awaiting_staff_coordination',
    ).length
    const noRouteCount = rows.filter((o) => o.routeStatus === 'no_route_intervention_required').length
    const remainingCount = rows.length - evacuatedCount
    return {
      scenarioId,
      floorId: f.floorId,
      floorNumber: f.floorNumber,
      floorName: f.floorName,
      totalOccupants: rows.length,
      evacuatedCount,
      evacuatingCount,
      assistanceRequiredCount,
      awaitingCoordinationCount,
      remainingCount,
      noRouteCount,
      recordedAt: new Date(),
    }
  })
}

export async function recomputeScenarioPlan(scenarioId, { regenerateOccupants = false } = {}) {
  const scenario = await getEvacuationScenario(scenarioId)
  if (!scenario) throw new Error('Evacuation scenario not found.')

  const floors = await listFloors()
  const rooms = await listRooms()
  const ctx = await buildScenarioRoutingContext(scenario)

  let rawOccupants = await listSimulationOccupants(scenarioId)
  if (regenerateOccupants || rawOccupants.length === 0) {
    rawOccupants = generateDemoOccupants(scenarioId, rooms, floors)
  }

  const exitLoad = new Map()
  const routedOccupants = rawOccupants.map((occ) => routeOccupantWithContext(occ, ctx, scenario, exitLoad))
  const savedOccupants = await replaceSimulationOccupants(scenarioId, routedOccupants)
  const floorProgress = computeFloorProgress(scenarioId, floors, savedOccupants)
  await replaceEvacuationProgress(scenarioId, floorProgress)

  return { scenario, occupants: savedOccupants, floorProgress, ctx }
}

export async function buildScenarioRoutesSummary(scenarioId) {
  const { scenario, occupants, floorProgress, ctx } = await recomputeScenarioPlan(scenarioId, {
    regenerateOccupants: false,
  })

  // Group unique approved paths by floor + category for 3D Ribbon rendering
  const ribbonMap = new Map()
  for (const occ of occupants) {
    if (!occ.assignedRoute || occ.assignedRoute.length < 2) continue
    const key = `${occ.floorId}:${occ.destinationExit}:${occ.routeStatus}`
    if (!ribbonMap.has(key)) {
      ribbonMap.set(key, {
        routeId: key,
        floorId: occ.floorId,
        floorNumber: occ.floorNumber,
        destinationExit: occ.destinationExit,
        destinationExitName: occ.destinationExitName,
        routeStatus: occ.routeStatus,
        accessibleOnly: occ.occupantCategory === 'wheelchair_user',
        waypoints: occ.assignedRoute,
      })
    }
  }

  return {
    scenario,
    exits: ctx.exits,
    openExits: ctx.openExits,
    affectedRoomIds: Array.from(ctx.affectedRoomIds),
    blockedNodeIds: Array.from(ctx.blockedSet),
    evacuationRoutes: Array.from(ribbonMap.values()),
    occupants,
    floorProgress,
  }
}

// Active scenario timer loop
const activeIntervals = new Map() // scenarioId -> interval

async function stepScenarioSimulation(scenarioId) {
  const scenario = await getEvacuationScenario(scenarioId)
  if (!scenario || scenario.scenarioStatus !== 'running') {
    stopScenarioLoop(scenarioId)
    return
  }

  const [floors, occupants] = await Promise.all([
    listFloors(),
    listSimulationOccupants(scenarioId),
  ])

  const speedMult = Number(scenario.simulationSpeed) || 1
  const dt = 0.5 * speedMult
  const nextElapsed = Number((scenario.elapsedSeconds || 0) + dt)

  let activeLeft = 0
  const updatedOccupants = occupants.map((o) => {
    if (o.routeStatus === 'no_route_intervention_required' || !o.assignedRoute || o.assignedRoute.length < 2) {
      return { ...o, movementStatus: 'awaiting_staff_coordination' }
    }
    if (o.movementStatus === 'reached_safe_exit') {
      return o
    }

    // Assisted patients pause briefly for staff escort coordination at start
    if (o.assistanceRequired && o.progressRatio === 0 && nextElapsed < 3.5) {
      activeLeft += 1
      return { ...o, movementStatus: 'assistance_required' }
    }

    // Approximate route length in metres
    let routeLen = 0
    for (let i = 0; i < o.assignedRoute.length - 1; i++) {
      const a = o.assignedRoute[i].coordinates
      const b = o.assignedRoute[i + 1].coordinates
      routeLen += Math.hypot(b.x - a.x, (b.y - a.y) * 1.1, b.z - a.z)
    }
    routeLen = Math.max(8, routeLen)

    const stepFraction = ((o.speedMps || 1.2) * dt) / routeLen
    const nextRatio = Math.min(1, Number((o.progressRatio + stepFraction).toFixed(4)))

    if (nextRatio >= 1) {
      return {
        ...o,
        progressRatio: 1,
        movementStatus: o.routeStatus === 'assisted_refuge' ? 'awaiting_staff_coordination' : 'reached_safe_exit',
      }
    }

    activeLeft += 1
    return {
      ...o,
      progressRatio: nextRatio,
      movementStatus: 'evacuating',
    }
  })

  await replaceSimulationOccupants(scenarioId, updatedOccupants)
  const floorProgress = computeFloorProgress(scenarioId, floors, updatedOccupants)
  await replaceEvacuationProgress(scenarioId, floorProgress)

  const newStatus = activeLeft === 0 ? 'completed' : 'running'
  const updatedScenario = await updateEvacuationScenario(scenarioId, {
    elapsedSeconds: nextElapsed,
    scenarioStatus: newStatus,
  })

  if (newStatus === 'completed') {
    stopScenarioLoop(scenarioId)
  }

  emitRealtimeEvent('emergency:simulation_tick', {
    scenarioId,
    scenarioStatus: newStatus,
    elapsedSeconds: nextElapsed,
    floorProgress,
    occupants: updatedOccupants,
  })

  return updatedScenario
}

export function stopScenarioLoop(scenarioId) {
  const timer = activeIntervals.get(scenarioId)
  if (timer) {
    clearInterval(timer)
    activeIntervals.delete(scenarioId)
  }
}

export async function startScenarioSimulation(scenarioId, { userId = 'usr-admin-1' } = {}) {
  const existing = await getEvacuationScenario(scenarioId)
  if (!existing) throw new Error('Scenario not found.')
  if (existing.scenarioStatus === 'running') {
    // Prevent duplicate concurrent interval loops
    if (!activeIntervals.has(scenarioId)) {
      const timer = setInterval(() => void stepScenarioSimulation(scenarioId), 600)
      activeIntervals.set(scenarioId, timer)
    }
    return buildScenarioRoutesSummary(scenarioId)
  }

  const { scenario, occupants, floorProgress, ctx } = await recomputeScenarioPlan(scenarioId, {
    regenerateOccupants: existing.scenarioStatus === 'draft' || existing.scenarioStatus === 'reset' || existing.scenarioStatus === 'completed',
  })

  // Reset progressRatio to 0 on fresh start
  const resetOccs = occupants.map((o) => ({
    ...o,
    progressRatio: 0,
    movementStatus:
      o.routeStatus === 'no_route_intervention_required'
        ? 'awaiting_staff_coordination'
        : o.assistanceRequired
          ? 'assistance_required'
          : 'evacuating',
  }))
  await replaceSimulationOccupants(scenarioId, resetOccs)
  const floors = await listFloors()
  const freshProgress = computeFloorProgress(scenarioId, floors, resetOccs)
  await replaceEvacuationProgress(scenarioId, freshProgress)

  const updated = await updateEvacuationScenario(scenarioId, {
    scenarioStatus: 'running',
    elapsedSeconds: 0,
  })

  const fl = await getFloor(scenario.affectedFloor)
  const assistanceCount = resetOccs.filter((o) => o.assistanceRequired).length
  const openExitNames = ctx.openExits.map((e) => `${e.exitName} (${e.assemblyPointName})`)

  const incident = await upsertIncidentForScenario(scenarioId, {
    incidentId: `INC-${scenarioId}-${Date.now().toString().slice(-4)}`,
    scenarioId,
    scenarioName: scenario.scenarioName,
    incidentLocation: scenario.incidentLocationLabel,
    affectedFloorId: scenario.affectedFloor,
    affectedFloorName: fl?.floorName || `Floor ${scenario.affectedFloorNumber}`,
    affectedDepartment: scenario.affectedDepartment,
    affectedZones: scenario.affectedZones,
    blockedPaths: scenario.blockedPaths,
    severityLabel: 'SIMULATED FIRE DRILL — NOT REAL EMERGENCY',
    status: 'active',
    approvedRoutesSummary: openExitNames,
    assistanceSummary: `${assistanceCount} simulated occupant(s) require wheelchair, stretcher, or ICU transport assistance.`,
    isSimulated: true,
    createdBy: userId,
    closedAt: null,
  })

  emitRealtimeEvent('emergency:incident_started', {
    incident,
    scenario: updated,
    floorProgress: freshProgress,
  })

  await createPersistentNotification({
    eventId: `emergency-start-${incident.incidentId}`,
    eventType: 'emergency_evacuation',
    title: `Simulated Fire Drill Activated — ${scenario.scenarioName}`,
    description: `${scenario.incidentLocationLabel} · Recommended exits: ${openExitNames.join(', ') || 'See 3D simulator'}.`,
    priority: 'critical',
    relatedModule: 'emergency',
    relatedAlertId: incident.incidentId,
    targetRoles: ['staff', 'admin'],
    linkToByRole: {
      staff: '/staff/emergency-alerts',
      admin: '/admin/emergency-simulation',
    },
    isSimulated: true,
  })

  stopScenarioLoop(scenarioId)
  const timer = setInterval(() => void stepScenarioSimulation(scenarioId), 600)
  activeIntervals.set(scenarioId, timer)

  return {
    ...(await buildScenarioRoutesSummary(scenarioId)),
    scenario: updated,
    incident,
  }
}

export async function pauseScenarioSimulation(scenarioId) {
  stopScenarioLoop(scenarioId)
  const updated = await updateEvacuationScenario(scenarioId, { scenarioStatus: 'paused' })
  await upsertIncidentForScenario(scenarioId, { status: 'paused' }).catch(() => null)
  emitRealtimeEvent('emergency:simulation_status', { scenarioId, scenarioStatus: 'paused' })
  return updated
}

export async function resumeScenarioSimulation(scenarioId) {
  const existing = await getEvacuationScenario(scenarioId)
  if (!existing) throw new Error('Scenario not found.')
  const updated = await updateEvacuationScenario(scenarioId, { scenarioStatus: 'running' })
  await upsertIncidentForScenario(scenarioId, { status: 'active' }).catch(() => null)
  if (!activeIntervals.has(scenarioId)) {
    const timer = setInterval(() => void stepScenarioSimulation(scenarioId), 600)
    activeIntervals.set(scenarioId, timer)
  }
  emitRealtimeEvent('emergency:simulation_status', { scenarioId, scenarioStatus: 'running' })
  return updated
}

export async function resetScenarioSimulation(scenarioId) {
  stopScenarioLoop(scenarioId)
  await resolveIncidentsForScenario(scenarioId)
  await updateEvacuationScenario(scenarioId, {
    scenarioStatus: 'reset',
    elapsedSeconds: 0,
  })
  const summary = await recomputeScenarioPlan(scenarioId, { regenerateOccupants: true })
  emitRealtimeEvent('emergency:simulation_status', {
    scenarioId,
    scenarioStatus: 'reset',
    floorProgress: summary.floorProgress,
    occupants: summary.occupants,
  })
  return buildScenarioRoutesSummary(scenarioId)
}

export async function getScenarioStatusPayload(scenarioId) {
  const [scenario, occupants, floorProgress, acks] = await Promise.all([
    getEvacuationScenario(scenarioId),
    listSimulationOccupants(scenarioId),
    listEvacuationProgress(scenarioId),
    listAcknowledgements(),
  ])
  if (!scenario) return null
  return {
    scenario,
    occupants,
    floorProgress,
    acknowledgements: acks.filter((a) => a.scenarioId === scenarioId),
  }
}
