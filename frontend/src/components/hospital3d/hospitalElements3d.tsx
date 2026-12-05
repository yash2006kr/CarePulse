import { Edges } from '@react-three/drei'
import type { Mats } from '@/sim3d/materials'
import type { HospitalFloor, HospitalRoom3D } from '@/types'

function CanopyTree({
  position,
  scale = 1,
  M,
}: {
  position: [number, number, number]
  scale?: number
  M: Mats
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.3, 0]} castShadow material={M.bark}>
        <cylinderGeometry args={[0.16, 0.24, 2.6, 8]} />
      </mesh>
      <mesh position={[0, 3.1, 0]} castShadow material={M.plantDark}>
        <dodecahedronGeometry args={[1.35, 1]} />
      </mesh>
      <mesh position={[0.55, 2.75, 0.35]} castShadow material={M.plant}>
        <dodecahedronGeometry args={[0.92, 1]} />
      </mesh>
      <mesh position={[-0.45, 2.85, -0.35]} castShadow material={M.plant}>
        <dodecahedronGeometry args={[0.88, 1]} />
      </mesh>
    </group>
  )
}

function StreetLamp({ position, M }: { position: [number, number, number]; M: Mats }) {
  return (
    <group position={position}>
      <mesh position={[0, 2.1, 0]} castShadow material={M.darkMetal}>
        <cylinderGeometry args={[0.07, 0.1, 4.2, 8]} />
      </mesh>
      <mesh position={[0.35, 4.15, 0]} material={M.darkMetal}>
        <boxGeometry args={[0.7, 0.08, 0.12]} />
      </mesh>
      <mesh position={[0.62, 4.07, 0]} material={M.lamp}>
        <boxGeometry args={[0.26, 0.06, 0.18]} />
      </mesh>
    </group>
  )
}

function AmbulanceVehicle({
  position,
  rotationY = 0,
  M,
}: {
  position: [number, number, number]
  rotationY?: number
  M: Mats
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Cab + medical box */}
      <mesh position={[0, 0.85, -0.35]} castShadow material={M.whiteLam}>
        <boxGeometry args={[1.85, 1.3, 3.0]} />
      </mesh>
      <mesh position={[0, 0.65, 1.45]} castShadow material={M.whiteLam}>
        <boxGeometry args={[1.8, 0.9, 1.1]} />
      </mesh>
      {/* Windshield */}
      <mesh position={[0, 0.92, 1.72]} material={M.darkMetal}>
        <boxGeometry args={[1.64, 0.45, 0.65]} />
      </mesh>
      {/* Emergency stripe & lightbar */}
      <mesh position={[0, 0.72, -0.35]} material={M.red}>
        <boxGeometry args={[1.89, 0.2, 2.9]} />
      </mesh>
      <mesh position={[0, 1.56, 0.9]} material={M.red}>
        <boxGeometry args={[0.9, 0.12, 0.25]} />
      </mesh>
      {/* Wheels */}
      {[
        [-0.88, 0.3, -1.2],
        [0.88, 0.3, -1.2],
        [-0.88, 0.3, 1.3],
        [0.88, 0.3, 1.3],
      ].map(([wx, wy, wz], idx) => (
        <mesh key={idx} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]} material={M.rubber}>
          <cylinderGeometry args={[0.3, 0.3, 0.22, 12]} />
        </mesh>
      ))}
    </group>
  )
}

function ParkedCar({
  position,
  colorIndex = 0,
  M,
}: {
  position: [number, number, number]
  colorIndex?: number
  M: Mats
}) {
  const mat = M.cars[colorIndex % M.cars.length] || M.steel
  return (
    <group position={position}>
      <mesh position={[0, 0.48, 0]} castShadow material={mat}>
        <boxGeometry args={[1.65, 0.56, 3.4]} />
      </mesh>
      <mesh position={[0, 0.92, -0.15]} castShadow material={mat}>
        <boxGeometry args={[1.45, 0.44, 1.85]} />
      </mesh>
      {[
        [-0.78, 0.24, -1.05],
        [0.78, 0.24, -1.05],
        [-0.78, 0.24, 1.05],
        [0.78, 0.24, 1.05],
      ].map(([wx, wy, wz], idx) => (
        <mesh key={idx} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]} material={M.rubber}>
          <cylinderGeometry args={[0.24, 0.24, 0.18, 10]} />
        </mesh>
      ))}
    </group>
  )
}

export function HospitalCampus({ M }: { M: Mats }) {
  return (
    <group position={[0, -0.14, 0]}>
      {/* Green campus lawn base */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow material={M.grass}>
        <planeGeometry args={[150, 120]} />
      </mesh>

      {/* Paved pedestrian hospital apron & courtyard walkways */}
      <mesh position={[0, 0.02, 0]} receiveShadow material={M.paving}>
        <boxGeometry args={[66, 0.06, 42]} />
      </mesh>
      <mesh position={[0, 0.03, 21]} receiveShadow material={M.paving}>
        <boxGeometry args={[14, 0.06, 12]} />
      </mesh>

      {/* Asphalt perimeter driveway & ambulance lane */}
      <mesh position={[0, 0.01, 29.5]} receiveShadow material={M.asphalt}>
        <boxGeometry args={[92, 0.04, 8.5]} />
      </mesh>
      <mesh position={[-35, 0.01, 4]} receiveShadow material={M.asphalt}>
        <boxGeometry args={[10, 0.04, 52]} />
      </mesh>

      {/* Yellow ambulance bay markings & pedestrian crosswalk lines */}
      {[-6, -3, 0, 3, 6].map((x) => (
        <mesh key={x} position={[x, 0.04, 24.8]} material={M.paint}>
          <boxGeometry args={[1.1, 0.015, 2.2]} />
        </mesh>
      ))}
      <mesh position={[-22, 0.04, 24.4]} material={M.paintYellow}>
        <boxGeometry args={[8.5, 0.02, 0.16]} />
      </mesh>

      {/* Main South Entrance porte-cochere canopy */}
      <group position={[0, 0.05, 19.6]}>
        <mesh position={[-4.4, 2.1, 2.2]} castShadow material={M.steel}>
          <cylinderGeometry args={[0.16, 0.18, 4.2, 10]} />
        </mesh>
        <mesh position={[4.4, 2.1, 2.2]} castShadow material={M.steel}>
          <cylinderGeometry args={[0.16, 0.18, 4.2, 10]} />
        </mesh>
        <mesh position={[0, 4.25, 0.8]} castShadow material={M.claddingDark}>
          <boxGeometry args={[11.2, 0.36, 5.4]} />
          <Edges color="#0f766e" />
        </mesh>
        <mesh position={[0, 4.48, 3.35]} material={M.cross}>
          <boxGeometry args={[1.1, 1.1, 0.14]} />
        </mesh>
      </group>

      {/* Ambulance & visitor parking */}
      <AmbulanceVehicle position={[-21.5, 0.04, 27.6]} rotationY={Math.PI / 2} M={M} />
      <ParkedCar position={[15, 0.04, 29.8]} colorIndex={0} M={M} />
      <ParkedCar position={[19, 0.04, 29.8]} colorIndex={2} M={M} />
      <ParkedCar position={[23, 0.04, 29.8]} colorIndex={5} M={M} />

      {/* Courtyard hedge borders */}
      <mesh position={[-17, 0.42, 20.4]} castShadow material={M.hedge}>
        <boxGeometry args={[16, 0.85, 1.1]} />
      </mesh>
      <mesh position={[17, 0.42, 20.4]} castShadow material={M.hedge}>
        <boxGeometry args={[16, 0.85, 1.1]} />
      </mesh>

      {/* Landscaping trees & campus lamps */}
      {[
        [-34, 0, -21],
        [-22, 0, -23],
        [22, 0, -23],
        [34, 0, -21],
        [-34, 0, 21],
        [35, 0, 18],
        [35, 0, -4],
      ].map(([tx, ty, tz], idx) => (
        <CanopyTree key={idx} position={[tx, ty, tz]} scale={0.9 + (idx % 3) * 0.14} M={M} />
      ))}

      {[
        [-11, 0, 23.6],
        [11, 0, 23.6],
        [-28, 0, 23.6],
        [28, 0, 23.6],
      ].map(([lx, ly, lz], idx) => (
        <StreetLamp key={idx} position={[lx, ly, lz]} M={M} />
      ))}
    </group>
  )
}

export function FloorArchitecture({
  floor,
  faded,
  M,
}: {
  floor: HospitalFloor
  faded: boolean
  M: Mats
}) {
  const { width, depth } = floor.footprint
  const y = floor.elevationY
  const opacity = faded ? 0.16 : 0.96
  const slabH = 0.24

  // Architectural facade mullions along North & South curtain wall bands
  const mullionXs: number[] = []
  for (let x = -width / 2 + 4; x <= width / 2 - 4; x += 6) {
    mullionXs.push(x)
  }

  return (
    <group position={[0, y, 0]}>
      {/* Textured Structural Concrete Slab + Tile Finish */}
      <mesh position={[0, 0, 0]} receiveShadow>
        <boxGeometry args={[width, slabH, depth]} />
        <meshStandardMaterial
          map={faded ? null : M.tile.map}
          color={faded ? '#e2e8f0' : '#f1f5f9'}
          transparent={faded}
          opacity={opacity}
          roughness={0.55}
        />
        <Edges color={faded ? '#cbd5e1' : '#94a3b8'} />
      </mesh>

      {/* Perimeter architectural spandrel edge trim (Sim3D cladding style) */}
      <mesh position={[0, -0.02, depth / 2]} material={faded ? undefined : M.claddingDark}>
        <boxGeometry args={[width + 0.16, 0.28, 0.22]} />
        {faded && <meshStandardMaterial color="#94a3b8" transparent opacity={0.14} />}
      </mesh>
      <mesh position={[0, -0.02, -depth / 2]} material={faded ? undefined : M.claddingDark}>
        <boxGeometry args={[width + 0.16, 0.28, 0.22]} />
        {faded && <meshStandardMaterial color="#94a3b8" transparent opacity={0.14} />}
      </mesh>

      {/* Main East-West terrazzo corridor & cross corridors */}
      <mesh position={[0, 0.13, 0]} receiveShadow>
        <boxGeometry args={[width - 2.4, 0.03, 4.4]} />
        <meshStandardMaterial
          map={faded ? null : M.marble.map}
          color="#e2e8f0"
          transparent={faded}
          opacity={opacity}
          roughness={0.35}
        />
      </mesh>
      {[-16, 0, 16].map((cx) => (
        <mesh key={cx} position={[cx, 0.13, 0]} receiveShadow>
          <boxGeometry args={[3.4, 0.03, depth - 2.4]} />
          <meshStandardMaterial
            map={faded ? null : M.marble.map}
            color="#e2e8f0"
            transparent={faded}
            opacity={opacity}
            roughness={0.35}
          />
        </mesh>
      ))}

      {/* Subtle architectural curtain glazing + structural corner piers */}
      {!faded && (
        <group>
          <mesh position={[0, 1.05, 0]}>
            <boxGeometry args={[width + 0.08, 1.85, depth + 0.08]} />
            <meshStandardMaterial
              color="#93c5fd"
              transparent
              opacity={0.08}
              roughness={0.1}
              metalness={0.25}
              depthWrite={false}
            />
            <Edges color="#64748b" />
          </mesh>

          {/* Corner architectural columns */}
          {[
            [-width / 2 + 0.25, 1.05, -depth / 2 + 0.25],
            [width / 2 - 0.25, 1.05, -depth / 2 + 0.25],
            [-width / 2 + 0.25, 1.05, depth / 2 - 0.25],
            [width / 2 - 0.25, 1.05, depth / 2 - 0.25],
          ].map(([px, py, pz], idx) => (
            <mesh key={idx} position={[px, py, pz]} castShadow material={M.claddingDark}>
              <boxGeometry args={[0.55, 2.0, 0.55]} />
            </mesh>
          ))}

          {/* Exterior facade window mullions */}
          {mullionXs.map((mx) => (
            <group key={mx}>
              <mesh position={[mx, 1.05, depth / 2 + 0.04]} material={M.frame}>
                <boxGeometry args={[0.1, 1.9, 0.1]} />
              </mesh>
              <mesh position={[mx, 1.05, -depth / 2 - 0.04]} material={M.frame}>
                <boxGeometry args={[0.1, 1.9, 0.1]} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  )
}

function HospitalBedProp({
  position,
  M,
  accentMat,
}: {
  position: [number, number, number]
  M: Mats
  accentMat: Mats['fabricTeal']
}) {
  return (
    <group position={position}>
      {/* Frame */}
      <mesh position={[0, 0.24, 0]} castShadow material={M.steel}>
        <boxGeometry args={[1.75, 0.12, 0.92]} />
      </mesh>
      {/* Headboard */}
      <mesh position={[-0.84, 0.48, 0]} castShadow material={M.wood}>
        <boxGeometry args={[0.08, 0.56, 0.92]} />
      </mesh>
      {/* Mattress + Pillow + Blanket */}
      <mesh position={[0, 0.36, 0]} castShadow material={M.bedding}>
        <boxGeometry args={[1.65, 0.16, 0.84]} />
      </mesh>
      <mesh position={[-0.6, 0.48, 0]} material={M.whiteLam}>
        <boxGeometry args={[0.32, 0.09, 0.6]} />
      </mesh>
      <mesh position={[0.25, 0.45, 0]} material={accentMat}>
        <boxGeometry args={[1.05, 0.06, 0.86]} />
      </mesh>
      {/* IV Pole & Vitals monitor */}
      <mesh position={[-0.78, 0.78, 0.52]} material={M.steel}>
        <cylinderGeometry args={[0.02, 0.02, 1.15, 6]} />
      </mesh>
      <mesh position={[-0.75, 0.65, -0.52]} material={M.darkMetal}>
        <boxGeometry args={[0.24, 0.24, 0.18]} />
      </mesh>
      <mesh position={[-0.75, 0.66, -0.42]} material={M.ledBlue}>
        <boxGeometry args={[0.18, 0.14, 0.02]} />
      </mesh>
    </group>
  )
}

export function RoomClinicalInterior({
  room,
  M,
}: {
  room: HospitalRoom3D
  M: Mats
}) {
  const { w, d } = room.coordinates3D
  const type = room.roomType

  if (type === 'ward' || type === 'icu') {
    const spreadX = w > 5.5 ? 1.5 : 0
    return (
      <group position={[0, 0.18, 0]}>
        <HospitalBedProp position={[-spreadX, 0, -Math.min(0.8, d * 0.18)]} M={M} accentMat={type === 'icu' ? M.fabricBlue : M.fabricTeal} />
        {spreadX > 0 && (
          <HospitalBedProp position={[spreadX, 0, Math.min(0.8, d * 0.18)]} M={M} accentMat={type === 'icu' ? M.fabricBlue : M.fabricTeal} />
        )}
      </group>
    )
  }

  if (type === 'operation_theatre') {
    return (
      <group position={[0, 0.18, 0]}>
        {/* OR Table */}
        <mesh position={[0, 0.28, 0]} castShadow material={M.darkMetal}>
          <cylinderGeometry args={[0.28, 0.36, 0.56, 10]} />
        </mesh>
        <mesh position={[0, 0.58, 0]} castShadow material={M.steel}>
          <boxGeometry args={[2.1, 0.12, 0.85]} />
        </mesh>
        <mesh position={[0, 0.67, 0]} material={M.bedding}>
          <boxGeometry args={[1.95, 0.08, 0.78]} />
        </mesh>
        {/* Surgical overhead boom lamps */}
        <mesh position={[-0.35, 1.55, 0]} material={M.lamp}>
          <cylinderGeometry args={[0.38, 0.28, 0.08, 12]} />
        </mesh>
        <mesh position={[0.55, 1.48, 0.25]} material={M.lamp}>
          <cylinderGeometry args={[0.3, 0.22, 0.08, 12]} />
        </mesh>
        {/* Instrument trolley & monitor rack */}
        <mesh position={[1.35, 0.45, -0.9]} material={M.steel}>
          <boxGeometry args={[0.75, 0.72, 0.45]} />
        </mesh>
        <mesh position={[-1.4, 0.65, -0.8]} material={M.darkMetal}>
          <boxGeometry args={[0.5, 1.1, 0.5]} />
        </mesh>
        <mesh position={[-1.4, 0.95, -0.53]} material={M.ledBlue}>
          <boxGeometry args={[0.38, 0.26, 0.04]} />
        </mesh>
      </group>
    )
  }

  if (type === 'radiology') {
    return (
      <group position={[0, 0.18, 0]}>
        {/* CT/MRI Gantry Ring + Table */}
        <mesh position={[-0.4, 0.95, 0]} rotation={[0, Math.PI / 2, 0]} castShadow material={M.whiteLam}>
          <torusGeometry args={[0.72, 0.24, 12, 24]} />
        </mesh>
        <mesh position={[-0.4, 0.28, 0]} material={M.greyMetal}>
          <boxGeometry args={[0.7, 0.52, 1.9]} />
        </mesh>
        <mesh position={[0.7, 0.48, 0]} castShadow material={M.whiteLam}>
          <boxGeometry args={[2.1, 0.14, 0.75]} />
        </mesh>
        <mesh position={[0.7, 0.22, 0]} material={M.darkMetal}>
          <boxGeometry args={[0.9, 0.4, 0.55]} />
        </mesh>
        {/* Control console */}
        <mesh position={[-1.6, 0.42, Math.min(1.1, d * 0.28)]} material={M.wood}>
          <boxGeometry args={[1.1, 0.7, 0.55]} />
        </mesh>
        <mesh position={[-1.6, 0.92, Math.min(1.1, d * 0.28)]} material={M.ledBlue}>
          <boxGeometry args={[0.55, 0.34, 0.05]} />
        </mesh>
      </group>
    )
  }

  if (type === 'emergency') {
    return (
      <group position={[0, 0.18, 0]}>
        <HospitalBedProp position={[-1.3, 0, -0.3]} M={M} accentMat={M.fabricRed} />
        <HospitalBedProp position={[1.3, 0, -0.3]} M={M} accentMat={M.fabricRed} />
        {/* Emergency red crash cart & triage desk */}
        <mesh position={[0, 0.46, Math.min(1.3, d * 0.28)]} castShadow material={M.red}>
          <boxGeometry args={[0.85, 0.85, 0.55]} />
        </mesh>
      </group>
    )
  }

  if (type === 'pharmacy' || type === 'laboratory') {
    return (
      <group position={[0, 0.18, 0]}>
        {/* Counter / bench */}
        <mesh position={[0, 0.48, 0.5]} castShadow material={type === 'pharmacy' ? M.counter : M.whiteLam}>
          <boxGeometry args={[Math.max(1.8, w * 0.65), 0.88, 0.7]} />
        </mesh>
        {/* Shelving rack / analyzers */}
        <mesh position={[0, 0.78, -Math.min(1.1, d * 0.28)]} castShadow material={M.whiteLam}>
          <boxGeometry args={[Math.max(2.0, w * 0.7), 1.45, 0.48]} />
        </mesh>
        {type === 'pharmacy' ? (
          <mesh position={[0, 1.05, 0.88]} material={M.cross}>
            <boxGeometry args={[0.45, 0.45, 0.06]} />
          </mesh>
        ) : (
          <mesh position={[-0.4, 0.98, 0.5]} material={M.ledBlue}>
            <boxGeometry args={[0.45, 0.3, 0.3]} />
          </mesh>
        )}
      </group>
    )
  }

  if (type === 'reception' || type === 'entrance' || type === 'waiting' || type === 'opd') {
    return (
      <group position={[0, 0.18, 0]}>
        {/* Main reception/triage desk */}
        <mesh position={[0, 0.52, -Math.min(0.9, d * 0.22)]} castShadow material={M.counter}>
          <boxGeometry args={[Math.max(2.2, w * 0.58), 0.96, 0.72]} />
        </mesh>
        <mesh position={[0, 1.02, -Math.min(0.9, d * 0.22)]} material={M.woodDark}>
          <boxGeometry args={[Math.max(2.25, w * 0.6), 0.08, 0.82]} />
        </mesh>
        {/* Waiting chair rows */}
        {[-0.9, 0.9].map((cx) => (
          <mesh key={cx} position={[cx, 0.28, Math.min(1.0, d * 0.22)]} castShadow material={M.fabricBlue}>
            <boxGeometry args={[1.3, 0.36, 0.56]} />
          </mesh>
        ))}
        {/* Potted plant */}
        <mesh position={[w * 0.35, 0.28, 0]} material={M.pot}>
          <cylinderGeometry args={[0.2, 0.15, 0.44, 8]} />
        </mesh>
        <mesh position={[w * 0.35, 0.7, 0]} material={M.plant}>
          <dodecahedronGeometry args={[0.32, 0]} />
        </mesh>
      </group>
    )
  }

  if (type === 'staircase') {
    const steps = 6
    return (
      <group position={[0, 0.15, 0]}>
        {Array.from({ length: steps }).map((_, i) => {
          const sy = (i + 0.5) * 0.26
          const sz = -d * 0.32 + (i / (steps - 1)) * (d * 0.64)
          return (
            <group key={i} position={[0, sy, sz]}>
              <mesh castShadow material={M.concrete}>
                <boxGeometry args={[w * 0.72, 0.22, d * 0.14]} />
              </mesh>
              <mesh position={[0, 0.115, d * 0.06]} material={M.nosing}>
                <boxGeometry args={[w * 0.72, 0.02, 0.04]} />
              </mesh>
            </group>
          )
        })}
        <mesh position={[-w * 0.36, 0.95, 0]} rotation={[0.45, 0, 0]} material={M.steel}>
          <boxGeometry args={[0.06, 0.06, d * 0.78]} />
        </mesh>
        <mesh position={[w * 0.36, 0.95, 0]} rotation={[0.45, 0, 0]} material={M.steel}>
          <boxGeometry args={[0.06, 0.06, d * 0.78]} />
        </mesh>
      </group>
    )
  }

  if (type === 'elevator') {
    return (
      <group position={[0, 0.18, 0]}>
        {/* Brushed stainless elevator doors + glowing floor indicator */}
        <mesh position={[0, 1.5, d / 2 + 0.03]} material={M.steel}>
          <boxGeometry args={[Math.min(2.2, w * 0.7), 2.4, 0.08]} />
        </mesh>
        <mesh position={[0, 2.85, d / 2 + 0.05]} material={M.ledBlue}>
          <boxGeometry args={[0.6, 0.18, 0.06]} />
        </mesh>
      </group>
    )
  }

  if (type === 'exit') {
    return (
      <group position={[0, 0.18, 0]}>
        {/* Green illuminated exit frame & sign */}
        <mesh position={[0, 0.05, 0]} material={M.egress}>
          <boxGeometry args={[w * 0.7, 0.04, d * 0.7]} />
        </mesh>
        <mesh position={[0, 1.8, 0]} material={M.exitSign}>
          <boxGeometry args={[1.45, 0.45, 0.12]} />
        </mesh>
      </group>
    )
  }

  // Consultation / general rooms: physician desk + chair + exam couch
  return (
    <group position={[0, 0.18, 0]}>
      <mesh position={[-0.55, 0.38, -0.35]} castShadow material={M.wood}>
        <boxGeometry args={[1.35, 0.68, 0.68]} />
      </mesh>
      <mesh position={[-0.55, 0.88, -0.45]} material={M.ledBlue}>
        <boxGeometry args={[0.42, 0.28, 0.04]} />
      </mesh>
      <mesh position={[0.95, 0.32, 0.35]} castShadow material={M.fabricTeal}>
        <boxGeometry args={[0.85, 0.44, 1.65]} />
      </mesh>
    </group>
  )
}
