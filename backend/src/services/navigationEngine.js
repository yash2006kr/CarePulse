import { listZones } from './crowdStore.js'
import { listNavNodes } from './hospitalStore.js'

const CROWD_PENALTY = {
  low: 0,
  medium: 14,
  high: 34,
}

function runDijkstra(nodeMap, startId, goalId, { accessible = false, crowdPenaltyMap = new Map() } = {}) {
  const dist = new Map()
  const prev = new Map()
  const visited = new Set()

  dist.set(startId, 0)
  const queue = [{ id: startId, cost: 0 }]

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost)
    const { id: u } = queue.shift()
    if (visited.has(u)) continue
    visited.add(u)
    if (u === goalId) break

    const node = nodeMap.get(u)
    if (!node) continue

    for (const edge of node.connections || []) {
      if (accessible && (!edge.accessible || edge.edgeKind === 'stair')) {
        continue
      }
      const penalty = crowdPenaltyMap.get(edge.targetNodeId) || 0
      const alt = (dist.get(u) ?? Infinity) + edge.distance + penalty
      if (alt < (dist.get(edge.targetNodeId) ?? Infinity)) {
        dist.set(edge.targetNodeId, alt)
        prev.set(edge.targetNodeId, { from: u, edge })
        queue.push({ id: edge.targetNodeId, cost: alt })
      }
    }
  }

  if (!prev.has(goalId) && startId !== goalId) {
    return null
  }

  const pathNodes = []
  const edgesUsed = []
  let cur = goalId
  while (cur !== startId) {
    const n = nodeMap.get(cur)
    if (!n) return null
    pathNodes.push(n)
    const step = prev.get(cur)
    if (!step) return null
    edgesUsed.push(step.edge)
    cur = step.from
  }
  pathNodes.push(nodeMap.get(startId))
  pathNodes.reverse()
  edgesUsed.reverse()

  let physicalDistance = 0
  for (const e of edgesUsed) {
    physicalDistance += e.distance
  }

  return {
    nodes: pathNodes,
    edges: edgesUsed,
    distanceMeters: Number(physicalDistance.toFixed(1)),
  }
}

function buildDirections(nodes, edges) {
  if (!nodes.length) return []
  const steps = [
    {
      stepNumber: 1,
      instruction: `Start at ${nodes[0].label}`,
      floorNumber: nodes[0].floorNumber,
      edgeKind: 'start',
      distanceMeters: 0,
    },
  ]

  for (let i = 0; i < edges.length; i++) {
    const from = nodes[i]
    const to = nodes[i + 1]
    const edge = edges[i]
    let verb = `Continue along corridor to ${to.label}`
    if (edge.edgeKind === 'elevator') {
      const dir = to.floorNumber > from.floorNumber ? 'up' : 'down'
      verb = `Take Elevator ${dir} to ${to.floorNumber === 0 ? 'Ground Floor' : `Floor ${to.floorNumber}`}`
    } else if (edge.edgeKind === 'stair') {
      const dir = to.floorNumber > from.floorNumber ? 'up' : 'down'
      verb = `Take Staircase ${dir} to ${to.floorNumber === 0 ? 'Ground Floor' : `Floor ${to.floorNumber}`}`
    } else if (edge.edgeKind === 'door') {
      verb = `Enter ${to.label}`
    }

    steps.push({
      stepNumber: steps.length + 1,
      instruction: verb,
      floorNumber: to.floorNumber,
      edgeKind: edge.edgeKind,
      distanceMeters: Number(edge.distance.toFixed(1)),
    })
  }
  return steps
}

export async function calculateIndoorRoute({
  fromNodeId = 'node-entrance',
  toNodeId,
  accessible = false,
  crowdAware = true,
}) {
  const [navNodes, crowdZones] = await Promise.all([listNavNodes(), listZones()])
  const nodeMap = new Map(navNodes.map((n) => [n.nodeId, n]))

  if (!nodeMap.has(fromNodeId)) {
    throw new Error(`Unknown starting node: ${fromNodeId}`)
  }
  if (!nodeMap.has(toNodeId)) {
    throw new Error(`Unknown destination node: ${toNodeId}`)
  }

  const normalRoute = runDijkstra(nodeMap, fromNodeId, toNodeId, { accessible })
  if (!normalRoute) {
    throw new Error('No valid indoor route found between the selected locations.')
  }

  const zoneById = new Map(crowdZones.map((z) => [z.zoneId, z]))
  const crowdPenaltyMap = new Map()
  let hasLiveOrSimulatedCrowd = false
  const congestedNodesOnNormal = []

  for (const n of navNodes) {
    if (n.crowdZoneId && zoneById.has(n.crowdZoneId)) {
      const z = zoneById.get(n.crowdZoneId)
      hasLiveOrSimulatedCrowd = true
      const pen = CROWD_PENALTY[z.crowdStatus] || 0
      if (pen > 0) {
        crowdPenaltyMap.set(n.nodeId, pen)
      }
    }
  }

  for (const n of normalRoute.nodes) {
    if (n.crowdZoneId && zoneById.has(n.crowdZoneId)) {
      const z = zoneById.get(n.crowdZoneId)
      if (z.crowdStatus === 'medium' || z.crowdStatus === 'high') {
        congestedNodesOnNormal.push({
          zoneName: z.zoneName,
          crowdStatus: z.crowdStatus,
          occupancy: `${z.currentOccupancy}/${z.capacity}`,
        })
      }
    }
  }

  let alternativeRoute = null
  if (crowdAware && crowdPenaltyMap.size > 0) {
    const candidate = runDijkstra(nodeMap, fromNodeId, toNodeId, {
      accessible,
      crowdPenaltyMap,
    })
    if (candidate) {
      const samePath =
        candidate.nodes.length === normalRoute.nodes.length &&
        candidate.nodes.every((n, idx) => n.nodeId === normalRoute.nodes[idx].nodeId)
      if (!samePath) {
        alternativeRoute = {
          ...candidate,
          directions: buildDirections(candidate.nodes, candidate.edges),
          label: 'Lower-Congestion Alternative Route',
          usesElevator: candidate.edges.some((e) => e.edgeKind === 'elevator'),
          usesStairs: candidate.edges.some((e) => e.edgeKind === 'stair'),
        }
      }
    }
  }

  return {
    fromNodeId,
    toNodeId,
    accessible,
    crowdAware,
    crowdNote: hasLiveOrSimulatedCrowd
      ? 'Incorporates Part 3 Crowd Management occupancy data (for normal wayfinding only, not emergency evacuation).'
      : 'Live crowd data unavailable; using standard shortest indoor path.',
    congestedZonesEncountered: congestedNodesOnNormal,
    normalRoute: {
      ...normalRoute,
      directions: buildDirections(normalRoute.nodes, normalRoute.edges),
      label: accessible ? 'Wheelchair-Accessible Route' : 'Standard Shortest Route',
      usesElevator: normalRoute.edges.some((e) => e.edgeKind === 'elevator'),
      usesStairs: normalRoute.edges.some((e) => e.edgeKind === 'stair'),
    },
    alternativeRoute,
  }
}
