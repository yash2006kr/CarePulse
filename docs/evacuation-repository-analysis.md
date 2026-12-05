# Emergency Evacuation Repository Technical Analysis

> **Inspection Note:** The Part 1 prompt contained the placeholder `GitHub Repository URL: [PASTE YOUR GITHUB LINK HERE]`. Rather than guessing or inventing an architecture, this analysis inspects the existing local evacuation repository located at `C:\Btech_Projects\Fire_Evacuation` (`origin: https://github.com/thegoodengineers/Nikaas`), which includes the temple evacuation scene (`tirumala_temple.json` / `build-temple.ts`) alongside multi-floor building simulations. No files in the original repository were modified or copied into CarePulse during Part 1.

---

## 1. Existing Technology Stack

| Layer | Technology / Library | Notes from Repository Inspection |
|---|---|---|
| **Frontend Framework** | React `^19.1.0`, React DOM `^19.1.0`, TypeScript `~5.8.3`, Vite `^6.3.5` | Hash-based SPA routing (`web/src/Shell.tsx`) for static hosting compatibility (S3). |
| **3D Rendering Engine** | Three.js `0.160.0` (vendored under `web/src/vendor/three/`) | Includes `OrbitControls`, `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`, `RoomEnvironment`, and `BufferGeometryUtils`. |
| **Floor Plan & QR Utilities** | `pdfjs-dist` (`^4.10.38`) + vendored `qrcode` | Client-side PDF floor plan import, image wall-tracing worker (`traceWorker.ts`), and QR code generation. |
| **Backend API & Optimizer** | Python `3.11`, FastAPI, Uvicorn, Pydantic, Mangum | Wrapped with Mangum for AWS Lambda; runs locally via `uvicorn nikaas.api:app --reload`. |
| **Simulation & Optimization Math** | `numpy` (`>=2,<2.3`), `scipy` (`>=1.13,<1.16` — `scipy.optimize.linprog` / HiGHS) | SFPE hydraulic egress model (`nikaas/sim.py`), LP quickest-flow lower bound (`nikaas/optimise.py`), and time-expanded flow bound (`nikaas/tef.py`). |
| **Cloud / Platform Services** | AWS SAM (`template.yaml`), API Gateway HTTP API, S3, DynamoDB, Bedrock, Rekognition, SNS, Web Push (`cryptography>=42`) | Floor-plan vision parsing via Amazon Bedrock, fire confirmation via Amazon Rekognition, SMS/Web Push alerts. |
| **Testing** | `pytest`, `httpx` | Validated against SFPE Handbook Example 1 (`tests/test_sim.py`) and platform tests (`tests/test_platform.py`). |
| **Licence** | MIT License (`LICENSE`) | Copyright (c) 2026 TheGoodEngineers (`THIRD_PARTY_NOTICES.md` covers Three.js, pdf.js, qrcode). |

---

## 2. Project Architecture & Folder Structure

Nikaas is organized as a dual-runtime system: a Python simulation/optimization/platform backend (`nikaas/`) and a React + TypeScript + Three.js frontend (`web/`), sharing a unified building graph JSON schema (`docs/CONTRACT.md`).

```text
Fire_Evacuation/
├── nikaas/                     # Python backend & simulation engine
│   ├── api.py                  # FastAPI endpoints (/health, /validate, /qa, /simulate, /optimise, /vision, live platform)
│   ├── building.py             # Building dataclass, JSON validator, Dijkstra shortest_path, nearest_plan
│   ├── sim.py                  # SFPE hydraulic egress simulator (DT=0.25s, door/corridor/stair capacities, wheelchair routing)
│   ├── optimise.py             # Greedy local search room/door/share exit assignment + LP lower bound (linprog)
│   ├── tef.py                  # Time-expanded network quickest-flow lower bound
│   ├── crowd.py                # Edge crowd-density estimation (2.7 p/m² concern, 4.0 p/m² crush thresholds)
│   ├── graph_qa.py             # Structural, topological, and geometric graph QA scoring
│   ├── live.py                 # Live emergency platform (check-in, waves, hazard replanning, marshals)
│   ├── detect.py / vision.py   # Camera fire detection (Rekognition) and floor-plan photo-to-graph (Bedrock)
│   ├── push.py / sms.py        # VAPID Web Push & AWS SNS / Android SMS gateway notifications
│   ├── store.py / sites.py     # DynamoDB / local state storage and bundled sites_data/
│   └── sites_data/             # museum.json, office.json, tirumala.json
├── web/                        # Vite + React + TypeScript frontend
│   └── src/
│       ├── Shell.tsx           # Hash router (#/, #/control, #/buildings, #/sim, #/twin, #/evidence, #/go, #/cam, #/sign)
│       ├── App.tsx             # Digital Twin 2D/3D comparison view
│       ├── sim3d/              # Standalone Three.js 3D evacuation drill engine
│       │   ├── Sim3D.tsx       # React HUD shell wrapping DrillEngine
│       │   ├── engine.ts       # Three.js scene, EffectComposer/Bloom, camera tweens, timeline, raycasting hazard tools
│       │   ├── sim.ts          # Client-side 3D crowd agent simulator (Dijkstra fields, collision avoidance, stairs, wheelchairs)
│       │   ├── plan.ts         # Unified Plan abstraction (demo block or graphPlan)
│       │   ├── graph.ts        # Converts Building JSON into 3D strips, doors, shafts, walking NavGraph
│       │   ├── build.ts        # Procedural 3-storey demo block geometry + Batch geometry merger
│       │   ├── build-graph.ts  # Procedural 3D mesh builder for arbitrary building JSON graphs
│       │   ├── build-temple.ts # Dedicated Dravidian temple 3D builder (Tirumala Venkateswara Temple)
│       │   ├── effects.ts      # Custom GLSL Fire/Smoke/Dust particle clouds, Collapse debris, Beacon, Ribbon routes
│       │   ├── people.ts       # InstancedMesh human figures & wheelchairs (1 draw call per body part)
│       │   └── data/           # Bundled JSONs (tirumala_temple.json, multi_floor_office.json, multi_floor_tower.json, iit_kgp_museum.json)
│       ├── control/            # Control room dashboard panels (Alarm, Exits, Waves, Sensors, Cameras, QR)
│       ├── plans/              # Floor plan PDF/photo importer, 2D wall tracer & graph editor
│       ├── go/                 # Mobile occupant check-in & live route view
│       └── camera/             # Browser-based room camera fire/crowd detector
├── data/                       # Benchmark buildings & precomputed frame JSONs
├── docs/                       # Engineering methodology, contract, crowd research, deployment specs
├── scripts/                    # Dataset generators, Monte Carlo verification, Lambda packaging
├── tests/                      # Pytest validation suites
└── template.yaml               # AWS SAM deployment template
```

---

## 3. How the 3D Building Model Works

The 3D subsystem (`web/src/sim3d/`) decouples the **simulation model** (`Plan` interface in `plan.ts`) from the **3D geometry builders**:

1. **Unified Building Graph Contract (`docs/CONTRACT.md` & `graph.ts`):**
   - **Floors (`floors[]`):** Ordered levels with `id`, `name`, and `elevation_m`.
   - **Nodes (`nodes[]`):** `id`, `type` (`room` | `corridor` | `exit`), planar coordinates `(x, z)` in metres, `floor_id`, optional room dimensions (`w`, `d`), occupancy (`people`), and `label`.
   - **Edges (`edges[]`):** `from`, `to`, clear `width` (m), optional explicit `length` (m — mandatory for vertical stairs), `kind` (`door` | `corridor` | `stair`), and `capacity_group` (for coupled stairwell shafts).
2. **Three Geometry Builders:**
   - `build.ts`: Hardcoded procedural 3-storey teaching block (`Block C`).
   - `build-graph.ts`: Generic procedural 3D builder that converts any `Building` graph JSON (`graphPlan()`) into floor slabs, room boxes with door gaps/lintels, corridor strips with photoluminescent egress lines, switchback stair shafts, exit canopies with `EXIT` signs, and room furniture. Uses `Batch` (`mergeGeometries`) per material to minimize WebGL draw calls.
   - `build-temple.ts`: Custom architectural builder (`buildTempleWorld()`) invoked when `isTemple(key)` is true (matching `tirumala_temple.json`). Procedurally generates prakara perimeter walls, multi-tier gopurams, pillared mandapam, queue halls, and a golden vimana over the sanctum aligned to the graph coordinates.
3. **Floor/Wall Tracing Support (`traced.ts`, `traced3d.ts`):** If a site has traced wall masks from an uploaded floor plan image/PDF, `build-graph.ts` suppresses derived room walls where traced walls exist and renders the traced architectural walls and floor plan overlay directly.
4. **Crowd & Visual Effects Rendering:**
   - `people.ts` (`CrowdView`): Renders occupants using `THREE.InstancedMesh` (torso, head, hair, arms, thighs, shins, foot glow ring, plus wheelchair frames/wheels when `chair === true`).
   - `effects.ts`: Custom GLSL `ShaderMaterial` particle clouds for `Fire` (additive flames + ceiling-spreading smoke), `Collapse` (falling concrete slabs + dust cloud), pulsing `Beacon` exit markers, and animated `Ribbon` evacuation route lines.
   - **Performance Optimizations:** Pre-allocated lamp rigs and fire point lights are dimmed rather than added/removed dynamically to prevent Three.js shader recompilation freezes; `UnrealBloomPass` highlights lamps, fire, and exit signs subtly.

---

## 4. How the Evacuation Simulation Works

Nikaas actually operates **two complementary simulation engines**:

1. **Backend SFPE Hydraulic Simulator (`nikaas/sim.py` — Validated Analytics):**
   - Discrete time-stepped (`DT = 0.25 s`) flow-limited network model based on the SFPE Handbook hydraulic model.
   - Physical constants: `WALK_SPEED = 1.19 m/s`, `WHEELCHAIR_SPEED = 0.69 m/s`, `STAIR_SPEED = 0.915 m/s`, boundary layer deductions (`BOUNDARY`), and specific flows (`door`/`corridor`: `1.312 p/s/m`, `stair`: `1.012 p/s/m`).
   - Multi-floor stairwell coupling via `capacity_group`: prevents unphysical flow multiplication across stacked stair flights by enforcing a shared shaft entrance quota and fair round-robin floor admission.
   - Outputs total evacuation time, per-exit counts, bottleneck edge, peak queue, routes, and 1-second frame snapshots (`[[x, z, state]]`).
2. **Frontend 3D Agent Simulator (`web/src/sim3d/sim.ts` & `engine.ts` — Interactive Drill):**
   - Runs locally in the browser at animation frame rate inside `DrillEngine`.
   - **Drill Timeline Phases:** `briefing` → `calm` → `alarm` → `assess` (exit scan) → `evacuate` → `clear`.
   - **Interactive Hazard Injection:** Users can place fires (tool `1`), trigger ceiling collapses (`2`), block stairwells (`3`), trigger an earthquake (`4`), or run a false alarm (`5`).
   - **Agent Behavior:** Models seated/standing states, pre-movement reaction time, crowd compliance profiles (`guided` 90%, `mixed` 65%, `panic` 30%), local collision avoidance via spatial hash grid, stairwell queue progression, and wheelchair accessibility (`WHEELCHAIR_SHARE = 0.06`, step-free distance field `DA` or staff-assisted rescue after `ASSIST_DELAY = 40 s` if ramps are absent).

---

## 5. How Routes & Exits Are Calculated

1. **Backend Optimization (`nikaas/optimise.py` & `tef.py`):**
   - **Baseline (`nearest_plan`):** Dijkstra shortest path from each room to its closest open exit.
   - **Nikaas Optimiser (`optimise()`):** Iterative greedy local search (room-level, door-level `optimise_doors()`, and fractional split `optimise_shares()`) that reassigns rooms/doors across exits and evaluates each candidate directly against `simulate()`, keeping changes that reduce total evacuation time.
   - **Mathematical Lower Bounds:** Uses `scipy.optimize.linprog` (HiGHS) for quickest-flow exit/stairwell capacity cuts (`lower_bound()`) and a time-expanded network LP (`time_expanded_bound()`) to prove how close the plan is to theoretical optimality.
2. **Frontend 3D Live Re-Routing (`web/src/sim3d/sim.ts`):**
   - Precomputes reverse Dijkstra distance fields `D[exitId]` (and stair-free `DA[exitId]` for wheelchairs) from every open exit across `nav.nodes`.
   - When a fire or collapse hazard is placed, `Sim.recompute()` marks nodes within hazard radius (`h.r + 0.9` for fire, `h.r + 0.5` for collapse) as `blocked`, adds proximity cost penalties (`P[n]`) near smoke/fire zones (`h.r * 2 + 4`), and recalculates all Dijkstra distance fields in real time.
   - Agents dynamically switch exits if their current route becomes blocked or heavily penalized, and animated `Ribbon` paths update in 3D to show approved routes.
3. **Live Platform Re-Planning (`nikaas/live.py`):**
   - Evaluates candidate plans quickly on hazard arrival (e.g., smoke/heat sensors or camera alerts) and pushes updated step-by-step per-floor routes to checked-in occupants' phones.

---

## 6. Important Reusable Components & Algorithms

| Component / Module | Path | Reusability Assessment for CarePulse Part 5 |
|---|---|---|
| **Building Graph Schema & Validator** | `docs/CONTRACT.md`, `nikaas/building.py` | **High.** Clean JSON graph format (`floors`, `nodes`, `edges`, `capacity_group`) directly supports multi-floor hospitals. |
| **3D Engine & Procedural Graph Builder** | `web/src/sim3d/engine.ts`, `graph.ts`, `build-graph.ts`, `plan.ts` | **High.** `DrillEngine` and `buildGraphWorld` already convert any multi-floor JSON graph into an interactive 3D building with exploded floor view (`[` / `]`, `X`), minimap, and camera presets. |
| **Fire, Collapse, Beacon & Route Ribbon FX** | `web/src/sim3d/effects.ts` | **High.** Ready-made Three.js shaders for flames, ceiling-hugging smoke, debris, exit beacons, and animated evacuation ribbons. |
| **Instanced Crowd & Wheelchair Renderer** | `web/src/sim3d/people.ts` | **High.** Single-draw-call `InstancedMesh` avatars with seated/standing/walking/waving animations and wheelchair geometry. |
| **SFPE Hydraulic Simulator & Optimiser** | `nikaas/sim.py`, `optimise.py`, `crowd.py` | **High.** Validated egress time calculation, stairwell coupling, and crowd crush-risk density thresholds (2.7 / 4.0 p/m²). |
| **Client-Side Agent Pathfinding & Hazards** | `web/src/sim3d/sim.ts` | **High.** Real-time Dijkstra distance fields (`D` and `DA`), fire proximity penalty, compliance profiles, and impact analysis (`impact()`). |
| **Floor Plan Tracer & Editor** | `web/src/plans/*` | **Medium.** Useful if hospital administrators later upload CAD/PDF floor plans, though CarePulse will likely ship curated hospital ward layouts first. |
| **Temple 3D Builder** | `web/src/sim3d/build-temple.ts`, `tirumala_temple.json` | **Low (Replace).** Specific to Dravidian temple geometry (gopurams, mandapam, vimana); serves only as a structural pattern for writing a custom hospital builder if needed. |

---

## 7. Dependencies & Setup Requirements

- **Frontend (`web/`):**
  - Node.js + npm (observed working with Node `v22.19.0` in local environment).
  - Runtime packages: `react`, `react-dom`, `pdfjs-dist`.
  - Vendored packages (no npm install needed for Three.js): `three@0.160.0` + addons in `web/src/vendor/three/`.
  - Dev packages: `vite`, `typescript`, `@vitejs/plugin-react`, `eslint`, `typescript-eslint`.
- **Backend (`nikaas/`):**
  - Python `3.11+`
  - Packages in `requirements.txt`: `fastapi`, `uvicorn`, `pydantic`, `pytest`, `mangum`, `httpx`, `numpy>=2,<2.3`, `scipy>=1.13,<1.16`, `cryptography>=42`.
  - Optional AWS environment variables (`PHOTO_BUCKET`, `NIKAAS_TABLE`, `BEDROCK_REGION`, `NIKAAS_SMS`) — **not required** for local simulation/optimization runs.
- **Setup Commands (Reference Only — Do Not Run/Integrate in Part 1):**
  - Frontend: `cd web && npm install && npm run dev`
  - Backend: `uvicorn nikaas.api:app --reload`

---

## 8. Potential Compatibility & Integration Issues with CarePulse

1. **React 19 vs. Ecosystem Compatibility:** Nikaas `web/` uses React `19.1.0` with raw Three.js (`0.160.0` vendored), whereas CarePulse targets React + Tailwind CSS + shadcn/ui and plans React Three Fiber (`@react-three/fiber`) for future phases. Mixing vendored raw Three.js with `@react-three/fiber` in the same bundle can create version conflicts or duplicate Three.js instances unless Three.js is unified via npm (`three` + `@types/three`) or `DrillEngine` is mounted in a clean container ref (`useEffect` wrapper) inside React.
2. **Routing Mismatch:** Nikaas uses `location.hash` routing (`Shell.tsx` + `sourceFromHash()` reading `#/sim?file=...`). CarePulse uses React Router (`BrowserRouter` with `/admin/...`, `/staff/...`, `/patient/...`). `Sim3D.tsx` and `load.ts` must be refactored to accept `plan` / `buildingId` / `hazard` props directly rather than reading `window.location.hash`.
3. **CSS & Theme Collision:** Nikaas `sim3d.css`, `theme.css`, and `platform.css` define global CSS custom properties and dark-slate HUD styling (`#161c25` fog, dark overlays). CarePulse enforces a **strict light healthcare SaaS theme** with Tailwind CSS. When integrating in Part 5, simulation styles must be scoped strictly to the 3D canvas/HUD container so they never bleed into CarePulse's light UI.
4. **Backend Stack Split (Node/Express vs. Python/FastAPI):** CarePulse's core backend is Node.js + Express + MongoDB Atlas, whereas Nikaas's validated hydraulic simulator and `scipy.optimize.linprog` optimiser are written in Python/FastAPI. Rewriting SciPy's HiGHS LP solver in JavaScript is unnecessary and risky; instead, CarePulse should run the Python simulation engine as an internal microservice (or alongside the Python OpenCV crowd-counting service) proxied by Express.
5. **Client-Side `sim.ts` vs. Server `sim.py`:** As Nikaas's own README notes, the 3D scene (`sim.ts`) runs its own illustrative agent steering loop while validated hydraulic timings come from Python (`sim.py`). CarePulse should clearly distinguish live 3D visual simulation from validated SFPE egress analytics—or feed `POST /optimise` exit assignments into `sim.ts` so both agree.
6. **Hardcoded `isTemple` Branching:** `engine.ts` and `load.ts` contain special-case checks (`isTemple`) for `buildTempleWorld()`. This branching should be replaced by a clean `buildingTheme` / `geometryBuilder` registry (e.g., `'hospital' | 'graph'`).

---

## 9. What Needs to Change to Transform the Building into a Hospital

Transforming Nikaas from a temple / generic office block into a CarePulse smart hospital simulator requires both **structural/visual** and **clinical/domain** changes:

1. **Hospital Architectural Layout & Graph JSON:**
   - Replace `tirumala_temple.json` (mandapam, queue halls, gopurams) with a multi-floor hospital graph (`Ground: Emergency Triage, OPD Lobby, Radiology, Pharmacy`; `Floor 1: General Wards, Consultation Suites`; `Floor 2: ICU, Respiratory Care Unit, Operating Theatres`).
   - Add **hospital-specific node & room metadata**: `departmentId`, `wardType` (`icu` | `general_ward` | `opd` | `er` | `diagnostics`), `acuityLevel`, `nonAmbulatoryCount`, `oxygenSupplyZone`, and `refugeArea` nodes (fire-rated horizontal compartments/refuge zones required by hospital fire codes).
2. **Hospital-Specific 3D Visuals & Assets (`build-hospital.ts` / extended `build-graph.ts`):**
   - Replace temple elements (gopurams, vimana, prakara) and school desks/whiteboards (`build-graph.ts` lines 93–111) with hospital assets: **hospital beds, IV stands, nurses' stations, triage desks, medical equipment carts, double-leaf corridor fire doors, and ramp/elevator cores**.
   - Use clinical material palettes (light terrazzo/vinyl flooring, sterile walls, blue/teal department signage, illuminated green `EXIT` and `REFUGE` signs).
   - **Keep elevators visibly rendered as recalled/locked** (`OUT OF SERVICE — FIRE MODE`) per NBC/NFPA life-safety rules while allowing **bed-evacuation lifts** or **horizontal progressive evacuation** between smoke compartments if modeled.
3. **Patient Mobility & Acuity Modeling (Critical Hospital Requirement):**
   - Nikaas currently has a single global `wheelchair_fraction` (`0.06`) and `ASSIST_DELAY = 40 s`. In a hospital, mobility varies sharply by room: OPD waiting rooms are mostly ambulatory, whereas ICU/inpatient rooms contain **bedridden patients (requiring 2–4 staff per evacuation sled/bed), wheelchair patients, and oxygen-dependent patients**.
   - Extend `Agent` in `sim.ts` and `Person` in `sim.py` to support mobility classes: `ambulatory`, `wheelchair`, `bedridden_assisted` (with slower movement speeds and staff-escort dependency).
   - Model **progressive horizontal evacuation** (moving non-ambulatory patients laterally through fire-rated smoke doors to an adjacent safe smoke compartment on the same floor before vertical descent).
4. **Live Sensor & Ecosystem Integration:**
   - Connect CarePulse **Respiratory Distress Alerts** and **OpenCV Crowd Density** zones (`CrowdZone` occupancy counts) directly into the building graph's `people` counts and `blocked`/`hazard` triggers so evacuation simulations reflect real-time hospital occupancy rather than static numbers.

---

## 10. Recommended Approach for Integrating in Part 5

### Architectural Integration Strategy

1. **Microservice Architecture for Simulation & OpenCV:**
   - Keep CarePulse's **Express.js + MongoDB Atlas** backend as the primary API gateway, auth, persistence, and dashboard API.
   - Run a **Python FastAPI service** (combining CarePulse's Part 3 OpenCV crowd module + Nikaas's `nikaas/sim.py`, `optimise.py`, `crowd.py`, `building.py`) behind Express (`/api/evacuation/*` proxy endpoints) and Socket.IO for live hazard/re-route broadcasts.
2. **Modular 3D Host Component in CarePulse Frontend:**
   - Install `three` and `@types/three` properly via npm in `frontend/package.json` (instead of vendored JS files).
   - Refactor `DrillEngine` into a clean, prop-driven class mounted inside a dedicated React page (`EmergencyEvacuationPage.tsx`) under CarePulse's `DashboardLayout`, replacing hash routing with React state/props and scoping HUD controls to match CarePulse's light clinical aesthetic.
3. **Reuse vs. Build Breakdown:**

| Reuse from Nikaas (`Fire_Evacuation`) | Build New for CarePulse Hospital Simulator |
|---|---|
| `nikaas/sim.py` (SFPE hydraulic engine, stairwell `capacity_group`) | Hospital mobility classes (`bedridden_assisted`, staff escort allocation, horizontal smoke-compartment refuge logic) |
| `nikaas/optimise.py` & `tef.py` (LP bounds & exit assignment) | Live MongoDB/Socket.IO adapter feeding real-time room occupancy (`CrowdZone`, `Room`) and sensor hazards |
| `nikaas/crowd.py` (2.7 / 4.0 p/m² density alerts) | CarePulse Express proxy routes (`/api/evacuation/simulate`, `/api/evacuation/optimise`, scenario persistence in MongoDB) |
| `web/src/sim3d/engine.ts`, `graph.ts`, `sim.ts` (3D loop, Dijkstra fields, minimap, floor explode) | `build-hospital.ts` + `hospital_campus.json` (wards, ICU, OPD, triage, nurses' stations, beds, fire-compartment doors) |
| `web/src/sim3d/effects.ts` & `people.ts` (fire/smoke GLSL, route ribbons, instanced avatars/wheelchairs) | Hospital patient/staff/bed avatar variants + CarePulse light-mode HUD & role-aware evacuation controls (Admin/Staff command vs. Patient/Visitor wayfinding) |
