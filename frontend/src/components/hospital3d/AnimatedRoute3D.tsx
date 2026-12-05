import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import type { CalculatedPath } from '@/types'

interface AnimatedRoute3DProps {
  route: CalculatedPath
  color?: string
  dashed?: boolean
  animatePulse?: boolean
}

export function AnimatedRoute3D({
  route,
  color = '#0284c7',
  dashed = false,
  animatePulse = true,
}: AnimatedRoute3DProps) {
  const pulseRef = useRef<THREE.Mesh>(null)
  const progressRef = useRef(0)

  const points = useMemo(() => {
    if (!route?.nodes?.length) return []
    return route.nodes.map(
      (n) => new THREE.Vector3(n.coordinates.x, n.coordinates.y + 0.35, n.coordinates.z),
    )
  }, [route])

  // Compute cumulative segment lengths so the moving indicator traverses waypoints cleanly without cutting walls
  const segmentData = useMemo(() => {
    if (points.length < 2) return null
    const segs: { a: THREE.Vector3; b: THREE.Vector3; len: number; cumStart: number }[] = []
    let total = 0
    for (let i = 0; i < points.length - 1; i++) {
      const len = points[i].distanceTo(points[i + 1])
      segs.push({ a: points[i], b: points[i + 1], len, cumStart: total })
      total += len
    }
    return { segs, total: Math.max(0.1, total) }
  }, [points])

  useFrame((_state, delta) => {
    if (!animatePulse || !pulseRef.current || !segmentData) return
    progressRef.current = (progressRef.current + delta * 0.22) % 1
    const targetDist = progressRef.current * segmentData.total

    for (const seg of segmentData.segs) {
      if (targetDist <= seg.cumStart + seg.len || seg === segmentData.segs[segmentData.segs.length - 1]) {
        const localT = seg.len > 0 ? Math.min(1, Math.max(0, (targetDist - seg.cumStart) / seg.len)) : 0
        pulseRef.current.position.lerpVectors(seg.a, seg.b, localT)
        break
      }
    }
  })

  if (points.length < 2) return null

  const startPt = points[0]
  const endPt = points[points.length - 1]

  return (
    <group>
      <Line
        points={points}
        color={color}
        lineWidth={dashed ? 3 : 5}
        dashed={dashed}
        dashSize={0.8}
        gapSize={0.5}
      />

      {/* Glowing directional breadcrumb spheres along waypoints */}
      {points.slice(1, -1).map((pt, idx) => (
        <mesh key={idx} position={[pt.x, pt.y - 0.1, pt.z]}>
          <sphereGeometry args={[0.18, 10, 10]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.65} />
        </mesh>
      ))}

      {/* Start marker */}
      <mesh position={startPt}>
        <sphereGeometry args={[0.42, 16, 16]} />
        <meshStandardMaterial color="#0d9488" emissive="#0d9488" emissiveIntensity={0.4} />
      </mesh>

      {/* Destination pin sphere */}
      <mesh position={[endPt.x, endPt.y + 0.55, endPt.z]}>
        <coneGeometry args={[0.48, 1.1, 16]} />
        <meshStandardMaterial color="#e11d48" emissive="#e11d48" emissiveIntensity={0.3} />
      </mesh>

      {/* Animated route traveler */}
      {animatePulse && (
        <mesh ref={pulseRef} position={startPt}>
          <sphereGeometry args={[0.36, 16, 16]} />
          <meshStandardMaterial color="#ffffff" emissive={color} emissiveIntensity={0.85} />
        </mesh>
      )}
    </group>
  )
}
