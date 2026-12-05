# CarePulse — AI-Powered Smart Hospital Ecosystem

Full-stack smart hospital platform combining role-based clinical & operational portals, OpenCV crowd density management, interactive 3D hospital navigation and appointment booking, automated respiratory monitoring, 3D emergency evacuation simulation, persistent notifications, and a Gemini-powered AI hospital assistant.

---

## MongoDB Atlas Configuration

1. Create a MongoDB Atlas cluster (e.g., `Cluster0`) and a database user with read/write permissions.
2. In Atlas **Network Access**, allow your development machine IP address (or `0.0.0.0/0` during development).
3. Copy your Atlas connection string and configure `backend/.env`:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<url_encoded_password>@<cluster-host>/carepulse?retryWrites=true&w=majority
DEMO_SEED_PASSWORD=<your-demo-password>
JWT_SECRET=<long-random-secret>
CORS_ORIGIN=http://localhost:5173,http://localhost:5174
NODE_ENV=development
GEMINI_API_KEY=<your-gemini-api-key>
```

> Note: Keep `backend/.env` private and untracked in Git (`.env` is listed in `.gitignore`). If connecting directly to `mongodb+srv://.../` without a path suffix, CarePulse explicitly targets the **`carepulse`** database via Mongoose (`dbName: 'carepulse'`).

---

## Automatic Collection Creation & Demo Seeding

On startup, `backend/src/config/db.js` automatically registers all Mongoose models, creates missing collections, and synchronizes unique/query indexes inside the **`carepulse`** database.

To populate clean, idempotent demo data across all modules (hashing demo user passwords cleanly with `DEMO_SEED_PASSWORD` via salted `scrypt`):

```bash
npm run seed:demo
```

Running `npm run seed:demo` multiple times is safe and idempotent — it uses stable identifiers and upsert operations (`$set` / `$setOnInsert`) without duplicating seeded records or deleting user-created records. By default, no permanent active critical alerts or random notifications are seeded.

### Generated Collections in `carepulse`

| Collection | Purpose |
|---|---|
| `users` | Patient, medical staff, and administrator accounts (salted `scrypt` password hashes) |
| `patients` | Patient demographics, admission status, and room assignments |
| `staff` | Doctors and nurses roster records |
| `departments` | Hospital clinical & operational departments |
| `rooms` | Hospital rooms, capacities, and wing locations |
| `appointments` | Core outpatient and inpatient appointment bookings |
| `patientmonitoringprofiles` | Respiratory rule thresholds and patient baseline configurations |
| `sensorreadings` | Simulated SpO₂, heart rate, respiratory rate, and PEF telemetry |
| `patientsymptomreports` | Patient-reported symptom logs |
| `respiratoryalerts` | Automated respiratory alert episodes and nurse triage history |
| `camerasources` | CCTV / webcam / simulated camera source configurations |
| `crowdzones` | Hospital crowd-monitoring zones, capacities, and alert thresholds |
| `crowdsnapshots` | Time-series people counts and occupancy history |
| `crowdalerts` | Threshold-triggered congestion alerts |
| `visitorshares` | Time-limited visitor navigation passes and hashed access tokens |
| `visitorcheckpoints` | Visitor checkpoint updates |
| `notifications` | Persistent, event-driven application notifications with read tracking |
| `evacuationscenarios` | 3D emergency evacuation simulation configurations |
| `emergencyexits` | Configured hospital emergency exits and assembly points |
| `simulationoccupants` | Simulated evacuation occupants and mobility profiles |
| `evacuationprogress` | Floor-wise evacuation progress snapshots |
| `emergencyincidents` | Emergency incident drill records |
| `emergencyacknowledgements` | Staff acknowledgement audit records |

*(Additional Part 4 3D twin collections initialized alongside: `hospitalfloors`, `hospitaldepartments`, `hospitalrooms`, `doctorprofiles`, `hospitalappointments`, `navigationnodes`, and `patientpreferences`.)*

---

## Demo Login Accounts

Passwords use the value configured in `DEMO_SEED_PASSWORD` inside `backend/.env`:

| Role | Name | User ID | Email |
|---|---|---|---|
| **Patient** | Aarav Sharma | `PT-2048` | `patient.demo@carepulse.test` |
| **Medical Staff** | Dr. Priya Nair | `ST-1084` | `staff.demo@carepulse.test` |
| **Administrator** | Vikram Menon | `AD-1001` | `admin.demo@carepulse.test` |

---

## Inspecting with MongoDB Compass

1. Open **MongoDB Compass** and paste your Atlas `MONGODB_URI` connection string (`mongodb+srv://<username>:<password>@<cluster-host>/carepulse`).
2. Click **Connect**.
3. Expand the **`carepulse`** database in the left sidebar.
4. Browse any collection (`users`, `patients`, `appointments`, `notifications`, `crowdzones`, `respiratoryalerts`, `evacuationscenarios`, etc.) to inspect live documents, verify relational links (e.g., `PT-2048` -> Room `204` -> Pulmonology -> `Dr. Priya Nair`), and view updates performed by the running application.

---

## Running Locally

```bash
# 1. Seed MongoDB Atlas (carepulse database)
npm run seed:demo

# 2. Start Express + Socket.IO backend (port 5000)
npm run start:backend

# 3. Start Vite React frontend (port 5173/5174)
npm run dev:frontend
```
