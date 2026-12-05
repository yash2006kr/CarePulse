import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Edges, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { CalculatedPath, HospitalFloor, HospitalRoom3D } from '@/types'
import { AnimatedRoute3D } from './AnimatedRoute3D'
import { Hospital2DFallback } from './Hospital2DFallback'

function BillboardLabel3D({
  text,
  position,
  accent = '#0f766e',
  scale = [5.6, 1.35, 1],
}: {
  text: string
  position: [number, number, number]
  accent?: string
  scale?: [number, number, number]
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 112
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)'
      ctx.strokeStyle = accent
      ctx.lineWidth = 4
      const r = 24
      ctx.beginPath()
      ctx.moveTo(r + 8, 10)
      ctx.lineTo(canvas.width - r - 8, 10)
      ctx.quadraticCurveTo(canvas.width - 8, 10, canvas.width - 8, r + 10)
      ctx.lineTo(canvas.width - 8, canvas.height - r - 10)
      ctx.quadraticCurveTo(canvas.width - 8, canvas.height - 10, canvas.width - r - 8, canvas.height - 10)
      ctx.lineTo(r + 8, canvas.height - 10)
      ctx.quadraticCurveTo(8, canvas.height - 10, 8, canvas.height - r - 10)
      ctx.lineTo(8, r + 10)
      ctx.quadraticCurveTo(8, 10, r + 8, 10)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = '#0f172a'
      ctx.font = 'bold 28px Inter, system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const clipped = text.length > 30 ? `${text.slice(0, 29)}…` : text
      ctx.fillText(clipped, canvas.width / 2, canvas.height / 2 + 1)
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.needsUpdate = true
    return tex
  }, [text, accent])

  useEffect(() => {
    return () => {
      texture.dispose()
    }
  }, [texture])

  return (
    <sprite position={position} scale={scale}>
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  )
}

interface Hospital3DCanvasProps {
  floors: HospitalFloor[]
  rooms: HospitalRoom3D[]
  selectedFloorId: string // 'all' | 'floor-0' ...
  isolateFloor: boolean
  selectedRoomId: string | null
  highlightedRoomId: string | null
  selectedDepartmentId: string | null
  normalRoute: CalculatedPath | null
  alternativeRoute: CalculatedPath | null
  showAlternativeRoute: boolean
  cameraResetTick: number
  zoomDeltaTick: { tick: number; dir: 'in' | 'out' }
  onSelectRoom: (room: HospitalRoom3D) => void
  onSelectFloor: (floorId: string) => void
}

const ROOM_PALETTE: Record<string, string> = {
  consultation: '#99f6e4',
  ward: '#bae6fd',
  icu: '#c7d2fe',
  operation_theatre: '#ddd6fe',
  emergency: '#fecdd3',
  pharmacy: '#a7f3d0',
  laboratory: '#bbf7d0',
  radiology: '#fde68a',
  entrance: '#7dd3fc',
  reception: '#bae6fd',
  opd: '#ccfbf1',
  waiting: '#e2e8f0',
  restroom: '#e2e8f0',
  elevator: '#cbd5e1',
  staircase: '#cbd5e1',
  exit: '#bbf7d0',
}

class WebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    )
  } catch {
    return false
  }
}

function CameraRig({
  selectedFloorId,
  floors,
  highlightedRoom,
  cameraResetTick,
  zoomDeltaTick,
}: {
  selectedFloorId: string
  floors: HospitalFloor[]
  highlightedRoom: HospitalRoom3D | null
  cameraResetTick: number
  zoomDeltaTick: { tick: number; dir: 'in' | 'out' }
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controlsRef = useRef<any>(null)
  const { camera } = useThree()
  const desiredTarget = useRef(new THREE.Vector3(0, 5, 0))
  const desiredPos = useRef(new THREE.Vector3(34, 28, 42))
  const transitioning = useRef(false)

  useEffect(() => {
    if (highlightedRoom) {
      const { x, y, z } = highlightedRoom.coordinates3D
      desiredTarget.current.set(x, y + 1.2, z)
      desiredPos.current.set(x + 18, y + 18, z + 24)
      transitioning.current = true
      return
    }
    if (selectedFloorId === 'all') {
      desiredTarget.current.set(0, 5.5, 0)
      desiredPos.current.set(36, 30, 44)
      transitioning.current = true
      return
    }
    const fl = floors.find((f) => f.floorId === selectedFloorId)
    if (fl) {
      desiredTarget.current.set(0, fl.elevationY + 0.5, 0)
      desiredPos.current.set(24, fl.elevationY + 26, 34)
      transitioning.current = true
    }
  }, [selectedFloorId, floors, highlightedRoom, cameraResetTick])

  useEffect(() => {
    if (zoomDeltaTick.tick === 0 || !controlsRef.current) return
    const dir = new THREE.Vector3().subVectors(camera.position, controlsRef.current.target)
    const factor = zoomDeltaTick.dir === 'in' ? 0.82 : 1.22
    dir.multiplyScalar(factor)
    const len = dir.length()
    if (len >= 12 && len <= 95) {
      camera.position.copy(controlsRef.current.target).add(dir)
    }
  }, [zoomDeltaTick, camera])

  useFrame((_state, delta) => {
    if (!transitioning.current || !controlsRef.current) return
    const t = Math.min(1, delta * 5)
    controlsRef.current.target.lerp(desiredTarget.current, t)
    camera.position.lerp(desiredPos.current, t)
    controlsRef.current.update()
    if (
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.15 &&
      camera.position.distanceTo(desiredPos.current) < 0.25
    ) {
      transitioning.current = false
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.05}
      minDistance={12}
      maxDistance={95}
      onStart={() => {
        transitioning.current = false
      }}
    />
  )
}

function RoomMesh({
  room,
  faded,
  selected,
  highlighted,
  deptMatched,
  onSelect,
  onHoverChange,
}: {
  room: HospitalRoom3D
  faded: boolean
  selected: boolean
  highlighted: boolean
  deptMatched: boolean
  onSelect: (room: HospitalRoom3D) => void
  onHoverChange: (room: HospitalRoom3D | null) => void
}) {
  const [hovered, setHovered] = useState(false)
  const { x, y, z, w, d } = room.coordinates3D
  const wallH = room.roomType === 'elevator' ? 3.8 : 1.15
  const baseColor = ROOM_PALETTE[room.roomType] || '#e2e8f0'
  const activeColor = highlighted
    ? '#14b8a6'
    : selected
      ? '#38bdf8'
      : deptMatched
        ? '#5eead4'
        : hovered
          ? '#a5f3fc'
          : baseColor

  const opacity = faded ? 0.18 : room.roomType === 'elevator' ? 0.65 : 0.94

  return (
    <group
      position={[x, y, z]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(room)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        onHoverChange(room)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        onHoverChange(null)
        document.body.style.cursor = 'auto'
      }}
    >
      {/* Room floor pad */}
      <mesh position={[0, 0.16, 0]} receiveShadow>
        <boxGeometry args={[w - 0.12, 0.08, d - 0.12]} />
        <meshStandardMaterial color={activeColor} transparent={faded} opacity={opacity} roughness={0.6} />
      </mesh>

      {/* Architectural low cutaway walls for visibility */}
      <mesh position={[0, wallH / 2 + 0.15, 0]} castShadow={!faded} receiveShadow>
        <boxGeometry args={[w, wallH, d]} />
        <meshStandardMaterial
          color={highlighted ? '#0d9488' : '#f8fafc'}
          transparent
          opacity={faded ? 0.1 : highlighted ? 0.35 : room.roomType === 'elevator' ? 0.45 : 0.72}
          roughness={0.5}
        />
        <Edges color={highlighted ? '#0f766e' : selected ? '#0284c7' : '#64748b'} />
      </mesh>

      {/* Lightweight interior medical furniture cues */}
      {!faded && (room.roomType === 'ward' || room.roomType === 'icu') && (
        <group position={[0, 0.35, 0]}>
          <mesh position={[-1.4, 0.15, 0]}>
            <boxGeometry args={[1.9, 0.3, 1.0]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh position={[1.4, 0.15, 0]}>
            <boxGeometry args={[1.9, 0.3, 1.0]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        </group>
      )}
      {!faded && (room.roomType === 'consultation' || room.roomType === 'reception') && (
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[1.8, 0.45, 0.9]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
      )}

      {/* Room label when hovered, selected, highlighted, or department matched */}
      {!faded && (hovered || selected || highlighted || deptMatched) && (
        <BillboardLabel3D
          text={`${room.roomNumber} · ${room.roomName}`}
          position={[0, wallH + 1.25, 0]}
          accent={highlighted ? '#0d9488' : selected ? '#0284c7' : '#64748b'}
          scale={[6.2, 1.35, 1]}
        />
      )}
    </group>
  )
}

function FloorSlab({ floor, faded }: { floor: HospitalFloor; faded: boolean }) {
  const { width, depth } = floor.footprint
  const y = floor.elevationY
  const opacity = faded ? 0.16 : 0.96

  return (
    <group position={[0, y, 0]}>
      {/* Main architectural floor slab */}
      <mesh position={[0, 0, 0]} receiveShadow>
        <boxGeometry args={[width, 0.22, depth]} />
        <meshStandardMaterial color="#f1f5f9" transparent={faded} opacity={opacity} roughness={0.85} />
        <Edges color="#cbd5e1" />
      </mesh>

      {/* Main East-West central corridor strip */}
      <mesh position={[0, 0.13, 0]} receiveShadow>
        <boxGeometry args={[width - 3, 0.04, 4.4]} />
        <meshStandardMaterial color="#e2e8f0" transparent={faded} opacity={opacity} />
      </mesh>

      {/* North-South cross corridor strips */}
      {[-16, 0, 16].map((cx) => (
        <mesh key={cx} position={[cx, 0.13, 0]} receiveShadow>
          <boxGeometry args={[3.4, 0.04, depth - 3]} />
          <meshStandardMaterial color="#e2e8f0" transparent={faded} opacity={opacity} />
        </mesh>
      ))}

      {/* Subtle glass perimeter facade band */}
      {!faded && (
        <mesh position={[0, 0.85, 0]}>
          <boxGeometry args={[width + 0.1, 1.5, depth + 0.1]} />
          <meshStandardMaterial color="#cbd5e1" transparent opacity={0.1} depthWrite={false} />
          <Edges color="#94a3b8" />
        </mesh>
      )}

      {/* Floor badge */}
      {!faded && (
        <BillboardLabel3D
          text={floor.floorName.toUpperCase()}
          position={[-width / 2 + 5.5, 1.5, depth / 2 - 1.5]}
          accent="#334155"
          scale={[4.8, 1.05, 1]}
        />
      )}
    </group>
  )
}

export function Hospital3DCanvas(props: Hospital3DCanvasProps) {
  const webglSupported = useMemo(() => canUseWebGL(), [])
  const [force2D, setForce2D] = useState(false)
  const [hoveredRoom, setHoveredRoom] = useState<HospitalRoom3D | null>(null)

  const highlightedRoom = useMemo(
    () =>
      props.rooms.find(
        (r) => r.roomId === props.highlightedRoomId || r.roomId === props.selectedRoomId,
      ) || null,
    [props.rooms, props.highlightedRoomId, props.selectedRoomId],
  )

  const fallbackView = (
    <Hospital2DFallback
      floors={props.floors}
      rooms={props.rooms}
      selectedFloorId={props.selectedFloorId === 'all' ? 'floor-0' : props.selectedFloorId}
      selectedRoomId={props.selectedRoomId}
      highlightedRoomId={props.highlightedRoomId}
      route={
        props.showAlternativeRoute && props.alternativeRoute
          ? props.alternativeRoute
          : props.normalRoute
      }
      onSelectFloor={props.onSelectFloor}
      onSelectRoom={props.onSelectRoom}
    />
  )

  if (!webglSupported || force2D) {
    return (
      <div className="relative h-full w-full">
        {fallbackView}
        {webglSupported && (
          <button
            type="button"
            onClick={() => setForce2D(false)}
            className="absolute right-4 bottom-4 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 shadow-sm hover:bg-slate-50 cursor-pointer"
          >
            Switch to 3D View
          </button>
        )}
      </div>
    )
  }

  return (
    <WebGLErrorBoundary fallback={fallbackView}>
      <div className="relative h-full w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center text-sm font-medium text-slate-600">
              Initializing 3D Hospital Digital Twin...
            </div>
          }
        >
          <Canvas
            style={{ width: '100%', height: '100%' }}
            shadows
            dpr={[1, 1.75]}
            camera={{ position: [36, 30, 44], fov: 42, near: 0.5, far: 300 }}
          >
            <color attach="background" args={['#f1f5f9']} />
            <ambientLight intensity={0.78} />
            <directionalLight
              position={[28, 45, 25]}
              intensity={0.95}
              castShadow
              shadow-mapSize-width={1024}
              shadow-mapSize-height={1024}
            />
            <directionalLight position={[-25, 20, -20]} intensity={0.35} />

            {/* Ground lawn/campus base */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.15, 0]} receiveShadow>
              <planeGeometry args={[120, 90]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>

            {props.floors.map((floor) => {
              const isSelected =
                props.selectedFloorId === 'all' || props.selectedFloorId === floor.floorId
              if (!isSelected && props.isolateFloor) return null
              const faded = !isSelected
              const floorRooms = props.rooms.filter((r) => r.floorId === floor.floorId)

              return (
                <group key={floor.floorId}>
                  <FloorSlab floor={floor} faded={faded} />
                  {floorRooms.map((room) => (
                    <RoomMesh
                      key={room.roomId}
                      room={room}
                      faded={faded}
                      selected={props.selectedRoomId === room.roomId}
                      highlighted={props.highlightedRoomId === room.roomId}
                      deptMatched={
                        Boolean(props.selectedDepartmentId) &&
                        room.departmentId === props.selectedDepartmentId
                      }
                      onSelect={props.onSelectRoom}
                      onHoverChange={setHoveredRoom}
                    />
                  ))}
                </group>
              )
            })}

            {props.normalRoute && (
              <AnimatedRoute3D
                route={props.normalRoute}
                color="#0284c7"
                dashed={Boolean(props.showAlternativeRoute && props.alternativeRoute)}
                animatePulse={!props.showAlternativeRoute || !props.alternativeRoute}
              />
            )}

            {props.showAlternativeRoute && props.alternativeRoute && (
              <AnimatedRoute3D route={props.alternativeRoute} color="#0d9488" animatePulse />
            )}

            <CameraRig
              selectedFloorId={props.selectedFloorId}
              floors={props.floors}
              highlightedRoom={highlightedRoom}
              cameraResetTick={props.cameraResetTick}
              zoomDeltaTick={props.zoomDeltaTick}
            />
          </Canvas>
        </Suspense>

        {hoveredRoom && (
          <div className="pointer-events-none absolute top-3 left-3 z-10 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1 text-xs font-semibold text-slate-900 shadow-xs">
            <span className="text-teal-700">{hoveredRoom.roomNumber}</span> · {hoveredRoom.roomName}
            <span className="ml-1.5 text-[11px] font-normal text-slate-500">
              ({hoveredRoom.departmentName})
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setHoveredRoom(null)
            setForce2D(true)
          }}
          className="absolute bottom-3 left-3 z-10 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-xs hover:bg-slate-50 cursor-pointer"
        >
          2D Fallback Map
        </button>
      </div>
    </WebGLErrorBoundary>
  )
}
