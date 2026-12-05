# CarePulse Architecture — Part 1 Foundation

## Overview

CarePulse is structured as a modular full-stack healthcare SaaS platform:

- **Frontend (`frontend/`):** Vite + React + TypeScript + Tailwind CSS + shadcn/ui-pattern components + React Router + Lucide icons.
- **Backend (`backend/`):** Node.js + Express.js REST API + Mongoose schemas for MongoDB Atlas (with automatic structured demo fallback when `MONGODB_URI` is unset).
- **Documentation (`docs/`):** System architecture and [evacuation-repository-analysis.md](./evacuation-repository-analysis.md).

## Role-Based Route Architecture

- `/` — Public Landing Page
- `/login` — Role-selectable authentication (Patient / Visitor, Medical Staff, Hospital Administrator)
- `/patient/dashboard`, `/patient/settings`, `/patient/modules/:moduleSlug`
- `/staff/dashboard`, `/staff/modules/:moduleSlug`
- `/admin/dashboard`, `/admin/settings`, `/admin/modules/:moduleSlug`

## Planned Future Phases (Not Implemented in Part 1)

1. **Part 2:** Smart Respiratory Distress Alert System (IoT/device ingestion, Socket.IO streaming, trend detection).
2. **Part 3:** AI-Based Crowd Management (Python + OpenCV CCTV density pipeline).
3. **Part 4:** 3D Appointment Booking & Patient Wayfinding (React Three Fiber interactive hospital navigation).
4. **Part 5:** Emergency Fire-Exit Simulation (adapting Nikaas SFPE hydraulic model & 3D engine per [evacuation-repository-analysis.md](./evacuation-repository-analysis.md)).
